import type {
  ClassConfig,
  DisciplineLog,
  PeriodLockStatus,
  Student,
  StudentMonthlySummary,
  StudentSemesterSummary,
  StudentWeeklySummary,
} from '../types';
import { calculateAttendanceStats, formatAttendanceBadgeText } from './attendanceStats';
import { localDateString } from './logValidation';
import { isMonthlyBonus, monthBreakdown, weekBreakdown } from './scoreBreakdown';
import { calculateRank } from './utils';
import { logsForWeek } from './weeklyPeriod';

export interface ConductSummaryContext {
  students: Student[];
  disciplineLogs: DisciplineLog[];
  classConfig: ClassConfig;
  scoreLock: (type: 'week' | 'month' | 'semester', value: number) => PeriodLockStatus | undefined;
  isPeriodLocked: (type: 'week' | 'month' | 'semester', value: number) => boolean;
  legacyMonth: (month: number) => boolean;
}

function buildStudentPeriodSummaries(
  students: Student[],
  periodLogs: DisciplineLog[],
  classConfig: ClassConfig,
  lockedScores?: Record<string, number>,
  cleanGoodNote = 'Nề nếp tốt, duy trì trọn vẹn điểm nền'
): StudentWeeklySummary[] {
  const activeStudents = students.filter((s) => s.status === 'active');
  return activeStudents.map((s) => {
    const studentLogs = periodLogs.filter((l) => l.studentId === s.id);
    let violationCount = 0;
    let bonusCount = 0;
    let totalDeduct = 0;
    let totalBonus = 0;

    studentLogs.forEach((log) => {
      if (log.type === 'deduct') {
        violationCount += log.count;
        totalDeduct += log.totalScore;
      } else {
        bonusCount += log.count;
        totalBonus += log.totalScore;
      }
    });

    totalDeduct = Math.round(totalDeduct * 100) / 100;
    totalBonus = Math.round(totalBonus * 100) / 100;

    const achievementLogs = studentLogs.filter(
      (l) =>
        l.type === 'bonus' &&
        (l.behaviorCode.startsWith('TT_') || l.behaviorDescription.includes('[Thành tích'))
    );
    const achievementBonus =
      Math.round(achievementLogs.reduce((acc, curr) => acc + curr.totalScore, 0) * 100) / 100;
    const achievementCount = achievementLogs.length;
    const achievements = achievementLogs.map((l) =>
      l.behaviorDescription.replace('[Thành tích tuần] ', '').replace('[Thành tích tháng] ', '')
    );

    const attStats = calculateAttendanceStats(studentLogs);
    const hasAbsence =
      attStats.excusedAbsenceCount > 0 ||
      attStats.unexcusedAbsenceCount > 0 ||
      attStats.truancyCount > 0;

    const rawScore = classConfig.baseScore - totalDeduct + totalBonus;
    const finalScore = lockedScores?.[s.id] ?? Math.round(rawScore * 100) / 100;
    const rank = calculateRank(finalScore, classConfig.rankThresholds);

    let notes = '';
    if (achievementCount > 0) {
      notes = `🏆 Nhận thưởng ${achievementCount} thành tích (+${achievementBonus}đ)`;
      if (violationCount > 0) notes += `, ${violationCount} lỗi (-${totalDeduct}đ)`;
    } else if (violationCount > 0 && totalBonus > 0) {
      notes = `${violationCount} lỗi (-${totalDeduct}đ), ${bonusCount} việc tốt (+${totalBonus}đ)`;
    } else if (violationCount > 0) {
      notes = `${violationCount} lượt vi phạm (-${totalDeduct}đ)`;
    } else if (bonusCount > 0) {
      notes = `${bonusCount} khen thưởng (+${totalBonus}đ)`;
    } else {
      notes = cleanGoodNote;
    }

    if (hasAbsence) {
      notes = `Vắng (${formatAttendanceBadgeText(attStats)}). ` + notes;
    }

    return {
      studentId: s.id,
      studentCode: s.studentCode,
      fullName: s.fullName,
      dateOfBirth: s.dateOfBirth,
      status: s.status,
      violationCount,
      bonusCount,
      totalDeduct,
      totalBonus,
      excusedAbsenceCount: attStats.excusedAbsenceCount,
      unexcusedAbsenceCount: attStats.unexcusedAbsenceCount,
      truancyCount: attStats.truancyCount,
      achievementBonus,
      achievementCount,
      achievements,
      finalScore,
      rank,
      notes,
    };
  });
}

export function computeDailySummary(
  students: Student[],
  disciplineLogs: DisciplineLog[],
  classConfig: ClassConfig,
  dateStr: string
): StudentWeeklySummary[] {
  const dayLogs = disciplineLogs.filter((l) => l.date === dateStr && !isMonthlyBonus(l));
  return buildStudentPeriodSummaries(
    students,
    dayLogs,
    classConfig,
    undefined,
    'Không phát sinh vi phạm trong ngày'
  );
}

export function computeWeeklySummary(
  ctx: ConductSummaryContext,
  weekNumber: number
): StudentWeeklySummary[] {
  const { students, disciplineLogs, classConfig, scoreLock } = ctx;
  const lock = scoreLock('week', weekNumber);
  const oldLocked = !!lock && lock.scoreVersion !== 2;
  const weekLogs = logsForWeek(disciplineLogs, weekNumber).filter(
    (l) => oldLocked || !isMonthlyBonus(l)
  );
  return buildStudentPeriodSummaries(students, weekLogs, classConfig, lock?.scores);
}

export function computeMonthlySummary(
  ctx: ConductSummaryContext,
  month: number
): StudentMonthlySummary[] {
  const { students, disciplineLogs, classConfig, scoreLock, isPeriodLocked, legacyMonth } = ctx;
  const monthLogs = disciplineLogs.filter((l) => l.month === month);
  const activeStudents = students.filter((s) => s.status === 'active');

  return activeStudents.map((s) => {
    const studentLogs = monthLogs.filter((l) => l.studentId === s.id);
    const weekDeductions: Record<number, number> = {};
    let totalDeduct = 0;
    let totalBonus = 0;
    let violationCount = 0;
    let bonusCount = 0;

    studentLogs.forEach((log) => {
      if (log.type === 'deduct') {
        violationCount += log.count;
        totalDeduct += log.totalScore;
        weekDeductions[log.weekNumber] = (weekDeductions[log.weekNumber] || 0) + log.totalScore;
      } else {
        bonusCount += log.count;
        totalBonus += log.totalScore;
      }
    });

    totalDeduct = Math.round(totalDeduct * 100) / 100;
    totalBonus = Math.round(totalBonus * 100) / 100;

    const achievementLogs = studentLogs.filter(
      (l) =>
        l.type === 'bonus' &&
        (l.behaviorCode.startsWith('TT_') || l.behaviorDescription.includes('[Thành tích'))
    );
    const monthlyAchievements = achievementLogs.filter(isMonthlyBonus);
    const achievementBonus =
      Math.round(monthlyAchievements.reduce((acc, curr) => acc + curr.totalScore, 0) * 100) / 100;
    const achievementCount = monthlyAchievements.length;
    const achievements = monthlyAchievements.map((l) =>
      l.behaviorDescription.replace('[Thành tích tháng] ', '')
    );

    const allStudentLogs = disciplineLogs.filter((l) => l.studentId === s.id);
    const breakdown = monthBreakdown(
      allStudentLogs,
      classConfig,
      month,
      (w) => isPeriodLocked('week', w),
      legacyMonth(month),
      undefined,
      (w) => {
        const lock = scoreLock('week', w);
        return (
          lock?.scores?.[s.id] ??
          (lock && lock.scoreVersion !== 2
            ? weekBreakdown(
                allStudentLogs.filter((l) => l.weekNumber === w),
                classConfig,
                true
              ).score
            : undefined)
        );
      }
    );
    const attStats = calculateAttendanceStats(studentLogs);
    const hasAbsence =
      attStats.excusedAbsenceCount > 0 ||
      attStats.unexcusedAbsenceCount > 0 ||
      attStats.truancyCount > 0;

    const weeks = breakdown.weeks.map((w) => w.score);
    const score = breakdown.score;
    const finalScore =
      scoreLock('month', month)?.scores?.[s.id] ??
      scoreLock('semester', classConfig.semester1Months.includes(month) ? 1 : 2)?.monthlyScores?.[
        month
      ]?.[s.id] ??
      Math.round(score * 100) / 100;
    const rank = calculateRank(finalScore, classConfig.rankThresholds);

    let notes = '';
    const xuatSacThreshold = classConfig.rankThresholds?.xuatSac ?? 12;
    const datThreshold = classConfig.rankThresholds?.dat ?? 5;
    if (achievementCount > 0) {
      notes = `🏆 Nhận thưởng ${achievementCount} thành tích tháng (+${achievementBonus}đ)`;
      if (violationCount > 0) notes += `, ${violationCount} lỗi (-${totalDeduct}đ)`;
    } else if (violationCount === 0 && totalBonus === 0) {
      notes = 'Ý thức nề nếp tháng gương mẫu';
    } else if (violationCount > 2) {
      notes = `Vi phạm lặp lại (${violationCount} lần), cần giáo viên theo dõi sát`;
    } else if (finalScore >= xuatSacThreshold) {
      notes = 'Đạt kết quả thi đua xuất sắc';
    } else if (finalScore < datThreshold) {
      notes = 'Cần liên hệ phụ huynh phối hợp rèn luyện';
    } else {
      notes = 'Đạt yêu cầu rèn luyện nề nếp';
    }

    if (hasAbsence) {
      notes = `Vắng (${formatAttendanceBadgeText(attStats)}). ` + notes;
    }

    return {
      studentId: s.id,
      studentCode: s.studentCode,
      fullName: s.fullName,
      status: s.status,
      weekDeductions,
      monthlyBonus: breakdown.monthlyBonus,
      weeklyBonus: Math.round((totalBonus - breakdown.monthlyBonus) * 100) / 100,
      totalDeduct,
      totalBonus,
      excusedAbsenceCount: attStats.excusedAbsenceCount,
      unexcusedAbsenceCount: attStats.unexcusedAbsenceCount,
      truancyCount: attStats.truancyCount,
      achievementBonus,
      achievementCount,
      achievements,
      finalScore,
      rank,
      violationCount,
      bonusCount,
      notes: `${
        breakdown.legacy
          ? 'Công thức cũ'
          : `TB ${weeks.length} tuần ${
              weeks.length
                ? Math.round((weeks.reduce((n, v) => n + v, 0) / weeks.length) * 100) / 100
                : 'chưa có'
            } + thưởng tháng ${breakdown.monthlyBonus}đ`
      } → ${finalScore}đ. ${notes}`,
    };
  });
}

export function computeSemesterSummary(
  ctx: ConductSummaryContext,
  semester: 1 | 2
): StudentSemesterSummary[] {
  const { students, disciplineLogs, classConfig, scoreLock, isPeriodLocked } = ctx;
  const targetMonths = semester === 1 ? classConfig.semester1Months : classConfig.semester2Months;
  const today = localDateString();

  // Tính trước bảng điểm từng tháng có dữ liệu (1 lần duy nhất thay vì O(N*M))
  const monthlyScoreMapByMonth = new Map<number, Map<string, number>>();
  targetMonths.forEach((m) => {
    const hasLogsInMonth =
      disciplineLogs.some((l) => l.month === m) ||
      isPeriodLocked('month', m) ||
      classConfig.weeks.some(
        (w) => w.month === m && (w.endDate < today || isPeriodLocked('week', w.weekNumber))
      );
    if (hasLogsInMonth) {
      const mSummary = computeMonthlySummary(ctx, m);
      monthlyScoreMapByMonth.set(m, new Map(mSummary.map((row) => [row.studentId, row.finalScore])));
    }
  });

  const activeStudents = students.filter((s) => s.status === 'active');
  return activeStudents.map((s) => {
    const monthlyScores: Record<number, number | null> = {};
    let scoreSum = 0;
    let monthsWithScoreCount = 0;
    let totalViolations = 0;
    let totalDeduct = 0;
    let totalBonus = 0;

    targetMonths.forEach((m) => {
      const monthLogs = disciplineLogs.filter((l) => l.studentId === s.id && l.month === m);
      let mDeduct = 0;
      let mBonus = 0;
      monthLogs.forEach((l) => {
        if (l.type === 'deduct') {
          mDeduct += l.totalScore;
          totalViolations += l.count;
        } else {
          mBonus += l.totalScore;
        }
      });

      totalDeduct += mDeduct;
      totalBonus += mBonus;

      const monthMap = monthlyScoreMapByMonth.get(m);
      if (monthMap) {
        const clamped = monthMap.get(s.id) ?? classConfig.baseScore;
        monthlyScores[m] = clamped;
        scoreSum += clamped;
        monthsWithScoreCount++;
      } else {
        monthlyScores[m] = null;
      }
    });

    const averageScore =
      scoreLock('semester', semester)?.scores?.[s.id] ??
      (monthsWithScoreCount > 0
        ? Math.round((scoreSum / monthsWithScoreCount) * 100) / 100
        : classConfig.baseScore);

    const semesterLogs = disciplineLogs.filter(
      (l) => l.studentId === s.id && targetMonths.includes(l.month)
    );
    const attStats = calculateAttendanceStats(semesterLogs);
    const finalRank = calculateRank(averageScore, classConfig.rankThresholds);

    return {
      studentId: s.id,
      studentCode: s.studentCode,
      fullName: s.fullName,
      status: s.status,
      monthlyScores,
      averageScore,
      finalRank,
      totalViolations,
      totalDeduct: Math.round(totalDeduct * 100) / 100,
      totalBonus: Math.round(totalBonus * 100) / 100,
      excusedAbsenceCount: attStats.excusedAbsenceCount,
      unexcusedAbsenceCount: attStats.unexcusedAbsenceCount,
      truancyCount: attStats.truancyCount,
    };
  });
}
