import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  FileSpreadsheet,
  Search,
  Share2,
  Edit3,
  Award,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TabType } from '../types/navigation';
import { computeDailySummary } from '../lib/conductSummaries';
import { localDateString } from '../lib/logValidation';
import { currentSchoolYear } from '../lib/classScope';
import { weekQuickDays } from '../lib/weeklyPeriod';
import { getStudentConductDetail } from '../lib/conductReportHelper';
import { exportConductSheetToExcel } from '../lib/conductReportExport';
import { isMonthlyBonus } from '../lib/scoreBreakdown';
import {
  compareStudentCodes,
  compareVietnameseNames,
  exportToExcel,
  formatVietnameseDate,
  formatVietnameseNumber,
  removeVietnameseAccents,
} from '../lib/utils';
import { SummaryPeriodTabs } from './SummaryPeriodTabs';
import { ConductSheetTable, type ConductSheetRow } from './ConductSheetTable';
import { SummaryZaloExportModal } from './SummaryZaloExportModal';
import { StudentPointEditor } from './StudentPointEditor';
import { BatchBonusModal, type BatchBonusSubmitPayload } from './BatchBonusModal';

const WEEKDAY_NAMES_VI = [
  'Chủ nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

function getWeekdayLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  return Number.isFinite(d.getTime()) ? WEEKDAY_NAMES_VI[d.getDay()] : '';
}

function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const next = new Date(y, (m || 1) - 1, (d || 1) + deltaDays, 12);
  return localDateString(next);
}

interface DailySummaryViewProps {
  onNavigateTab: (tab: TabType) => void;
  onSelectStudentForReport?: (studentId: string) => void;
}

export const DailySummaryView: React.FC<DailySummaryViewProps> = ({
  onNavigateTab,
}) => {
  const {
    classConfig,
    students,
    disciplineLogs,
    behaviorCategories,
    activeAccount,
    isPeriodLocked,
    addBulkDisciplineLogs,
  } = useApp();

  const todayStr = localDateString();
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [activityFilter, setActivityFilter] = useState<
    'all' | 'changed' | 'violations' | 'bonuses' | 'absent'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<'score' | 'name' | 'code'>('score');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'management' | 'conduct-sheet'>('management');
  const [isZaloModalOpen, setIsZaloModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [tableSelectedStudentIds, setTableSelectedStudentIds] = useState<Set<string>>(new Set());
  const [isBatchBonusModalOpen, setIsBatchBonusModalOpen] = useState(false);
  const [bonusToast, setBonusToast] = useState<string | null>(null);

  const matchedWeek = useMemo(
    () => classConfig.weeks.find((w) => w.startDate <= selectedDate && selectedDate <= w.endDate) || null,
    [classConfig.weeks, selectedDate]
  );

  const quickDays = useMemo(
    () => weekQuickDays(matchedWeek, selectedDate, 5),
    [matchedWeek, selectedDate]
  );

  const dayLogs = useMemo(
    () => disciplineLogs.filter((l) => l.date === selectedDate && !isMonthlyBonus(l)),
    [disciplineLogs, selectedDate]
  );

  const dailyData = useMemo(
    () => computeDailySummary(students, disciplineLogs, classConfig, selectedDate),
    [students, disciplineLogs, classConfig, selectedDate]
  );

  const dayStats = useMemo(() => {
    const totalStudents = dailyData.length;
    let totalViolations = 0;
    let totalBonuses = 0;
    let totalDeduct = 0;
    let totalBonus = 0;
    let changedStudents = 0;
    let violationStudents = 0;
    let bonusStudents = 0;
    let absentStudents = 0;
    let unexcusedCount = 0;
    let excusedCount = 0;
    let truantCount = 0;
    let scoreSum = 0;
    const ranks: Record<string, number> = {
      'Xuất sắc': 0,
      'Tốt': 0,
      'Khá': 0,
      'Đạt': 0,
      'Không đạt': 0,
      'Trung bình': 0,
      'Yếu': 0,
    };

    dailyData.forEach((s) => {
      scoreSum += s.finalScore;
      ranks[s.rank] = (ranks[s.rank] || 0) + 1;
      totalViolations += s.violationCount;
      totalBonuses += s.bonusCount;
      totalDeduct += s.totalDeduct;
      totalBonus += s.totalBonus;
      unexcusedCount += s.unexcusedAbsenceCount || 0;
      excusedCount += s.excusedAbsenceCount || 0;
      truantCount += s.truancyCount || 0;
      if (s.violationCount > 0 || s.bonusCount > 0) changedStudents++;
      if (s.violationCount > 0) violationStudents++;
      if (s.bonusCount > 0) bonusStudents++;
      if ((s.unexcusedAbsenceCount || 0) + (s.excusedAbsenceCount || 0) + (s.truancyCount || 0) > 0) {
        absentStudents++;
      }
    });

    const avgScore = totalStudents > 0 ? Math.round((scoreSum / totalStudents) * 100) / 100 : classConfig.baseScore;

    return {
      totalStudents,
      avgScore,
      totalViolations,
      totalBonuses,
      totalDeduct: Math.round(totalDeduct * 100) / 100,
      totalBonus: Math.round(totalBonus * 100) / 100,
      changedStudents,
      violationStudents,
      bonusStudents,
      absentStudents,
      unexcusedCount,
      excusedCount,
      truantCount,
      ranks,
    };
  }, [dailyData, classConfig.baseScore]);

  const handleSortChange = (field: 'score' | 'name' | 'code') => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'score' ? 'asc' : 'asc');
    }
  };

  const filteredData = useMemo(() => {
    let list = dailyData;

    if (activityFilter === 'changed') {
      list = list.filter((s) => s.violationCount > 0 || s.bonusCount > 0);
    } else if (activityFilter === 'violations') {
      list = list.filter((s) => s.violationCount > 0);
    } else if (activityFilter === 'bonuses') {
      list = list.filter((s) => s.bonusCount > 0);
    } else if (activityFilter === 'absent') {
      list = list.filter(
        (s) =>
          (s.unexcusedAbsenceCount || 0) > 0 ||
          (s.excusedAbsenceCount || 0) > 0 ||
          (s.truancyCount || 0) > 0
      );
    }

    if (searchQuery.trim()) {
      const q = removeVietnameseAccents(searchQuery.trim());
      list = list.filter(
        (s) =>
          removeVietnameseAccents(s.fullName).includes(q) ||
          s.studentCode.toLowerCase().includes(q)
      );
    }

    return [...list].sort((a, b) => {
      if (sortField === 'name') {
        return compareVietnameseNames(a, b, sortDirection);
      }
      if (sortField === 'code') {
        return compareStudentCodes(a.studentCode, b.studentCode, sortDirection);
      }
      const diff = a.finalScore - b.finalScore;
      if (diff !== 0) return sortDirection === 'asc' ? diff : -diff;
      return compareVietnameseNames(a, b, 'asc');
    });
  }, [dailyData, activityFilter, searchQuery, sortField, sortDirection]);

  const conductRows: ConductSheetRow[] = useMemo(() => {
    return filteredData.map((s, idx) => {
      const detail = getStudentConductDetail(s.studentId, dayLogs);
      return {
        stt: idx + 1,
        studentId: s.studentId,
        studentCode: s.studentCode,
        fullName: s.fullName,
        finalScore: s.finalScore,
        violationsLines: detail.violationsLines,
        bonusesList: detail.bonusesList,
      };
    });
  }, [filteredData, dayLogs]);

  const formattedDate = formatVietnameseDate(selectedDate);
  const weekdayName = getWeekdayLabel(selectedDate);
  const periodDisplayLabel = `Ngày ${formattedDate}`;

  const activeBonusCategories = useMemo(
    () => behaviorCategories.filter((c) => c.isActive && c.type === 'bonus'),
    [behaviorCategories]
  );

  const dailyScoreMap = useMemo(
    () => new Map(dailyData.map((d) => [d.studentId, d.finalScore])),
    [dailyData]
  );

  const handleConfirmDailyBatchBonus = async (payload: BatchBonusSubmitPayload) => {
    const targetMonth = Number(selectedDate.split('-')[1]) || (new Date(`${selectedDate}T12:00:00`).getMonth() + 1);
    const weekNumber =
      matchedWeek?.weekNumber ||
      classConfig.weeks.find((w) => w.month === targetMonth)?.weekNumber ||
      1;
    if (isPeriodLocked('week', weekNumber) || isPeriodLocked('month', targetMonth)) {
      throw new Error(`Tuần ${weekNumber} hoặc Tháng ${targetMonth} đã bị khóa thi đua.`);
    }

    const cat = payload.behaviorCategory;
    const desc =
      payload.customNote ||
      cat?.name ||
      `Cộng điểm tích cực ngày ${formattedDate}`;
    const reporter =
      activeAccount?.role === 'monitor'
        ? `Lớp trưởng ${activeAccount.displayName}`
        : classConfig.homeroomTeacher || 'GVCN';

    const logsPayload = payload.studentIds.map((stId) => {
      const st = students.find((s) => s.id === stId);
      return {
        date: selectedDate,
        month: targetMonth,
        weekNumber,
        studentId: stId,
        studentCode: st?.studentCode || '',
        studentName: st?.fullName || '',
        behaviorCode: cat?.code || 'BONUS_DAY',
        behaviorDescription: desc,
        type: 'bonus' as const,
        scorePerUnit: payload.customScore,
        count: 1,
        periodOrTime: 'Trong ngày',
        reporter,
        basisOrRegulation: cat?.basisOrRegulation || 'Cộng điểm rèn luyện trong ngày',
        note: payload.customNote || '',
      };
    });

    await addBulkDisciplineLogs(logsPayload);
    setTableSelectedStudentIds(new Set());
    setBonusToast(
      `Đã cộng +${formatVietnameseNumber(payload.customScore)}đ (${desc}) cho ${logsPayload.length} học sinh ngày ${formattedDate}!`
    );
    setTimeout(() => setBonusToast(null), 5000);
  };

  const handleExportExcel = () => {
    const data = filteredData.map((s, idx) => {
      const detail = getStudentConductDetail(s.studentId, dayLogs);
      return {
        STT: idx + 1,
        'Mã HS': s.studentCode,
        'Họ và tên': s.fullName,
        'Số lỗi vi phạm': s.violationCount,
        'Điểm trừ': s.totalDeduct ? -s.totalDeduct : 0,
        'Điểm cộng': s.totalBonus,
        'Điểm ngày': s.finalScore,
        'Xếp loại': s.rank,
        'Chi tiết vi phạm': detail.violationsLines.join('; '),
        'Chi tiết điểm cộng': detail.bonusesList.join('; '),
      };
    });
    exportToExcel(data, `Tong_ket_ngay_${classConfig.className}_${selectedDate}`, 'TongKetNgay');
  };

  const handleExportConduct5Col = () => {
    exportConductSheetToExcel({
      className: classConfig.className,
      schoolYear: classConfig.schoolYear,
      periodLabel: periodDisplayLabel,
      homeroomTeacher: classConfig.homeroomTeacher || 'Nguyễn Văn Sang',
      rows: conductRows,
      stats: {
        totalStudents: dayStats.totalStudents,
        avgScore: dayStats.avgScore,
        excellentCount: dayStats.ranks['Xuất sắc'] || 0,
        goodCount: dayStats.ranks['Tốt'] || 0,
        fairCount: dayStats.ranks['Khá'] || 0,
        mediumCount: dayStats.ranks['Đạt'] || 0,
        weakCount: dayStats.ranks['Không đạt'] || 0,
        totalViolations: dayStats.totalViolations,
        totalBonuses: dayStats.totalBonuses,
      },
    });
  };

  const handleCopyDailyZaloText = async () => {
    const violators = dailyData.filter((s) => s.violationCount > 0);
    const bonusers = dailyData.filter((s) => s.bonusCount > 0);
    const lines = [
      `📋 BÁO CÁO NỀ NẾP NGÀY ${formattedDate} (${weekdayName.toUpperCase()}) - LỚP ${classConfig.className}`,
      matchedWeek ? `🗓️ Tuần ${matchedWeek.weekNumber} (Tháng ${matchedWeek.month})` : '',
      `• Sĩ số: ${dayStats.totalStudents} HS | Điểm TB ngày: ${formatVietnameseNumber(dayStats.avgScore)}đ`,
      `• Vi phạm: ${dayStats.totalViolations} lượt (-${formatVietnameseNumber(dayStats.totalDeduct)}đ) | Điểm cộng: ${dayStats.totalBonuses} lượt (+${formatVietnameseNumber(dayStats.totalBonus)}đ)`,
      `• Chuyên cần: Vắng KP ${dayStats.unexcusedCount} • Có phép ${dayStats.excusedCount} • Trốn tiết ${dayStats.truantCount}`,
    ].filter(Boolean);

    if (violators.length > 0) {
      lines.push(`\n⚠️ HỌC SINH VI PHẠM (${violators.length} HS):`);
      violators.forEach((s) => {
        const detail = getStudentConductDetail(s.studentId, dayLogs);
        lines.push(`  - ${s.fullName}: -${formatVietnameseNumber(s.totalDeduct)}đ (${detail.violationsLines.join('; ')})`);
      });
    } else {
      lines.push(`\n✅ Lớp không có học sinh vi phạm trong ngày!`);
    }

    if (bonusers.length > 0) {
      lines.push(`\n🌟 HỌC SINH ĐƯỢC CỘNG ĐIỂM (${bonusers.length} HS):`);
      bonusers.forEach((s) => {
        const detail = getStudentConductDetail(s.studentId, dayLogs);
        lines.push(`  + ${s.fullName}: +${formatVietnameseNumber(s.totalBonus)}đ (${detail.bonusesList.join('; ')})`);
      });
    }

    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 3000);
  };

  const editingStudent = editingStudentId
    ? students.find((s) => s.id === editingStudentId) || null
    : null;

  return (
    <div className="space-y-4">
      <SummaryPeriodTabs active="daily" onNavigateTab={onNavigateTab} />

      {/* Header & Date Selector Card */}
      <div className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="h-5 w-5 text-blue-600" />
                <span>
                  Tổng kết ngày {formattedDate} {weekdayName ? `(${weekdayName})` : ''}
                </span>
              </h2>
              {selectedDate === todayStr && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Hôm nay
                </span>
              )}
              {matchedWeek && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  Tuần {matchedWeek.weekNumber} • Tháng {matchedWeek.month}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Lớp <strong>{classConfig.className}</strong> • Năm học{' '}
              <strong>{classConfig.schoolYear || currentSchoolYear()}</strong> • Hiển thị biến động điểm nề nếp phát sinh trong ngày
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsBatchBonusModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition cursor-pointer"
              title="Cộng điểm cho 1 hoặc nhiều học sinh trong ngày này"
            >
              <Award className="h-3.5 w-3.5" />
              <span>+ Cộng điểm ngày (Nhiều HS)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyDailyZaloText}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                copiedSummary
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-750 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
              }`}
            >
              {copiedSummary ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5 text-blue-600" />}
              <span>{copiedSummary ? 'Đã sao chép!' : 'Copy báo cáo ngày'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsZaloModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Gửi ảnh Zalo / Mẫu 5 cột</span>
            </button>

            <button
              type="button"
              onClick={handleExportConduct5Col}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition cursor-pointer"
              title="Xuất Excel Sổ điểm rèn luyện (Mẫu 5 cột) cho ngày này"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Mẫu 5 cột (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất Excel</span>
            </button>
          </div>
        </div>

        {/* Date Picker + Quick Weekday Chips (Th2..Th6) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-700/70">
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-750 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftIsoDate(selectedDate, -1))}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
              title="Ngày trước"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="bg-transparent border-0 text-xs font-bold px-1 text-slate-800 dark:text-slate-100 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSelectedDate(shiftIsoDate(selectedDate, 1))}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
              title="Ngày tiếp theo"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer"
            >
              Hôm nay
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] font-bold text-slate-500 mr-1">Chọn nhanh thứ:</span>
            {quickDays.map((d) => {
              const active = d.date === selectedDate;
              const isToday = d.date === todayStr;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setSelectedDate(d.date)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isToday
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100'
                      : 'bg-slate-100 dark:bg-slate-750 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <span>{d.shortLabel}</span>
                  <span className={`text-[10px] ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                    {d.dateShort}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {bonusToast && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex items-center justify-between">
          <span>✓ {bonusToast}</span>
          <button type="button" onClick={() => setBonusToast(null)} className="underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-xs font-semibold text-slate-500">Có biến động trong ngày</span>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {dayStats.changedStudents}{' '}
            <span className="text-sm font-medium text-slate-400">/ {dayStats.totalStudents} HS</span>
          </div>
          <span className="text-[11px] text-slate-500">
            Điểm TB ngày: <strong>{formatVietnameseNumber(dayStats.avgScore)}đ</strong>
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-rose-200 dark:border-rose-900/50 shadow-xs">
          <span className="text-xs font-semibold text-rose-600">Vi phạm trong ngày</span>
          <div className="text-2xl font-black text-rose-600 mt-1">
            {dayStats.totalViolations} <span className="text-sm font-medium">lượt</span>
          </div>
          <span className="text-[11px] text-slate-500">
            {dayStats.violationStudents} HS • Tổng trừ: <strong>-{formatVietnameseNumber(dayStats.totalDeduct)}đ</strong>
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 shadow-xs">
          <span className="text-xs font-semibold text-emerald-600">Điểm cộng trong ngày</span>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {dayStats.totalBonuses} <span className="text-sm font-medium">lượt</span>
          </div>
          <span className="text-[11px] text-slate-500">
            {dayStats.bonusStudents} HS • Tổng cộng: <strong>+{formatVietnameseNumber(dayStats.totalBonus)}đ</strong>
          </span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-amber-200 dark:border-amber-900/50 shadow-xs">
          <span className="text-xs font-semibold text-amber-600">Chuyên cần trong ngày</span>
          <div className="text-2xl font-black text-amber-600 mt-1">
            {dayStats.unexcusedCount + dayStats.excusedCount + dayStats.truantCount}{' '}
            <span className="text-sm font-medium">lượt vắng</span>
          </div>
          <span className="text-[11px] text-slate-500">
            {dayStats.unexcusedCount} K.phép • {dayStats.excusedCount} C.phép • {dayStats.truantCount} Trốn tiết
          </span>
        </div>
      </div>

      {/* Filters + Mode Switcher */}
      <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Quick filter pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            {(
              [
                { id: 'all', label: `Tất cả (${dayStats.totalStudents})` },
                { id: 'changed', label: `Có biến động (${dayStats.changedStudents})` },
                { id: 'violations', label: `Vi phạm (${dayStats.violationStudents})` },
                { id: 'bonuses', label: `Điểm cộng (${dayStats.bonusStudents})` },
                { id: 'absent', label: `Vắng (${dayStats.absentStudents})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActivityFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${
                  activityFilter === f.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-750 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* View Mode */}
          <div className="inline-flex bg-slate-100 dark:bg-slate-750 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold gap-1">
            <button
              type="button"
              onClick={() => setViewMode('management')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                viewMode === 'management'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Bảng tổng kết ngày
            </button>
            <button
              type="button"
              onClick={() => setViewMode('conduct-sheet')}
              className={`px-3 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer ${
                viewMode === 'conduct-sheet'
                  ? 'bg-white dark:bg-slate-800 text-rose-600 font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Mẫu Sổ Rèn Luyện (5 cột)</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/70">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Tìm theo họ tên hoặc mã học sinh..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400 font-semibold">Xếp theo:</span>
            <button
              type="button"
              onClick={() => handleSortChange('score')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                sortField === 'score'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              Điểm ngày {sortField === 'score' ? (sortDirection === 'asc' ? '↑' : '↓') : ''}
            </button>
            <button
              type="button"
              onClick={() => handleSortChange('name')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                sortField === 'name'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              Họ và tên {sortField === 'name' ? (sortDirection === 'asc' ? 'A→Z' : 'Z→A') : ''}
            </button>
            <button
              type="button"
              onClick={() => handleSortChange('code')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                sortField === 'code'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              Mã HS
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'conduct-sheet' ? (
        <ConductSheetTable
          className={classConfig.className}
          schoolYear={classConfig.schoolYear}
          homeroomTeacher={classConfig.homeroomTeacher || 'Nguyễn Văn Sang'}
          periodLabel={periodDisplayLabel}
          rows={conductRows}
          sortField={sortField === 'name' ? 'name' : sortField === 'score' ? 'score' : 'stt'}
          sortDirection={sortDirection}
          onSortChange={(field) => {
            if (field === 'name') handleSortChange('name');
            else if (field === 'score') handleSortChange('score');
            else handleSortChange('code');
          }}
          onExportExcel={handleExportConduct5Col}
        />
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-750 text-slate-700 dark:text-slate-300 uppercase tracking-wider font-bold sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-3 px-2.5 w-9 text-center">
                    <input
                      type="checkbox"
                      checked={
                        filteredData.length > 0 &&
                        filteredData.every((s) => tableSelectedStudentIds.has(s.studentId))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setTableSelectedStudentIds(new Set(filteredData.map((s) => s.studentId)));
                        } else {
                          setTableSelectedStudentIds(new Set());
                        }
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      title="Chọn tất cả học sinh đang hiển thị"
                    />
                  </th>
                  <th className="py-3 px-3 w-12 text-center">STT</th>
                  <th className="py-3 px-3 w-24">Mã HS</th>
                  <th className="py-3 px-3 min-w-[170px]">Họ và tên</th>
                  <th className="py-3 px-3 text-center">Vi phạm (-)</th>
                  <th className="py-3 px-3 text-center">Điểm cộng (+)</th>
                  <th className="py-3 px-3 text-center">Điểm ngày</th>
                  <th className="py-3 px-3 text-center">Xếp loại</th>
                  <th className="py-3 px-3 min-w-[260px]">Chi tiết phát sinh trong ngày</th>
                  <th className="py-3 px-3 text-center w-20">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-400">
                      Không có học sinh nào phù hợp với bộ lọc trong ngày {formattedDate}.
                    </td>
                  </tr>
                ) : (
                  filteredData.map((s, idx) => {
                    const detail = getStudentConductDetail(s.studentId, dayLogs);
                    const hasChanges = s.violationCount > 0 || s.bonusCount > 0;
                    const isRowChecked = tableSelectedStudentIds.has(s.studentId);
                    return (
                      <tr
                        key={s.studentId}
                        className={`hover:bg-blue-50/40 dark:hover:bg-slate-750/50 transition ${
                          isRowChecked
                            ? 'bg-blue-50/60 dark:bg-blue-950/30'
                            : s.violationCount > 0
                            ? 'bg-rose-50/30 dark:bg-rose-950/10'
                            : s.bonusCount > 0
                            ? 'bg-emerald-50/30 dark:bg-emerald-950/10'
                            : ''
                        }`}
                      >
                        <td className="py-2.5 px-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isRowChecked}
                            onChange={(e) => {
                              setTableSelectedStudentIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(s.studentId);
                                else next.delete(s.studentId);
                                return next;
                              });
                            }}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">{s.studentCode}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {s.fullName}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-rose-600">
                          {s.totalDeduct > 0 ? `-${formatVietnameseNumber(s.totalDeduct)}đ` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-600">
                          {s.totalBonus > 0 ? `+${formatVietnameseNumber(s.totalBonus)}đ` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-black text-sm">
                          <span
                            className={
                              s.finalScore < classConfig.baseScore
                                ? 'text-rose-600'
                                : s.finalScore > classConfig.baseScore
                                ? 'text-emerald-600'
                                : 'text-slate-800 dark:text-slate-100'
                            }
                          >
                            {formatVietnameseNumber(s.finalScore)}đ
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              s.rank === 'Xuất sắc'
                                ? 'bg-amber-100 text-amber-800'
                                : s.rank === 'Tốt'
                                ? 'bg-emerald-100 text-emerald-800'
                                : s.rank === 'Khá'
                                ? 'bg-blue-100 text-blue-800'
                                : s.rank === 'Đạt' || s.rank === 'Trung bình'
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {s.rank}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {hasChanges ? (
                            <div className="space-y-0.5">
                              {detail.violationsLines.map((line, i) => (
                                <div key={`v-${i}`} className="text-rose-700 dark:text-rose-300 font-medium">
                                  • {line}
                                </div>
                              ))}
                              {detail.bonusesList.map((line, i) => (
                                <div key={`b-${i}`} className="text-emerald-700 dark:text-emerald-300 font-medium">
                                  + {line}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Không phát sinh biến động</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => setEditingStudentId(s.studentId)}
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 dark:hover:bg-slate-700 transition cursor-pointer"
                            title="Xem / Sửa điểm học sinh"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Zalo Image Export Modal (bao gồm Mẫu 5 cột cho ngày) */}
      <SummaryZaloExportModal
        isOpen={isZaloModalOpen}
        onClose={() => setIsZaloModalOpen(false)}
        periodType="weekly"
        periodTitle={`Ngày ${formattedDate}${matchedWeek ? ` (Tuần ${matchedWeek.weekNumber})` : ''}`}
        conductRows={conductRows}
        conductPeriodHeader={periodDisplayLabel}
        periodTimeInfo={`${weekdayName}, ${formattedDate}`}
        className={classConfig.className}
        schoolYear={classConfig.schoolYear}
        homeroomTeacher={classConfig.homeroomTeacher}
        stats={{
          totalStudents: dayStats.totalStudents,
          avgScore: dayStats.avgScore,
          excellentCount: dayStats.ranks['Xuất sắc'] || 0,
          goodCount: dayStats.ranks['Tốt'] || 0,
          fairCount: dayStats.ranks['Khá'] || 0,
          mediumCount: dayStats.ranks['Đạt'] || dayStats.ranks['Trung bình'] || 0,
          weakCount: dayStats.ranks['Không đạt'] || dayStats.ranks['Yếu'] || 0,
          totalViolations: dayStats.totalViolations,
          totalDeduct: dayStats.totalDeduct,
          totalBonus: dayStats.totalBonus,
        }}
        students={filteredData.map((d, idx) => ({
          stt: idx + 1,
          studentCode: d.studentCode,
          fullName: d.fullName,
          dateOfBirth: d.dateOfBirth,
          violationCount: d.violationCount,
          totalDeduct: d.totalDeduct,
          totalBonus: d.totalBonus,
          achievementBonus: d.achievementBonus,
          achievements: d.achievements,
          finalScore: d.finalScore,
          rank: d.rank,
          notes: d.notes,
        }))}
      />

      {editingStudent && (
        <StudentPointEditor
          studentId={editingStudent.id}
          weekNumber={matchedWeek?.weekNumber}
          month={matchedWeek?.month}
          onClose={() => setEditingStudentId(null)}
        />
      )}

      {tableSelectedStudentIds.size > 0 && (
        <div className="sticky bottom-3 z-20 mx-auto max-w-xl bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center justify-between gap-3">
          <span className="text-xs font-semibold">
            Đã chọn <strong>{tableSelectedStudentIds.size}</strong> học sinh
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTableSelectedStudentIds(new Set())}
              className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold cursor-pointer"
            >
              Bỏ chọn
            </button>
            <button
              type="button"
              onClick={() => setIsBatchBonusModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Award className="h-3.5 w-3.5" />
              <span>Cộng Điểm Ngày ({tableSelectedStudentIds.size} HS)</span>
            </button>
          </div>
        </div>
      )}

      <BatchBonusModal
        isOpen={isBatchBonusModalOpen}
        onClose={() => setIsBatchBonusModalOpen(false)}
        periodType="daily"
        periodTitle={`Cộng Điểm Ngày ${formattedDate}`}
        periodDisplayValue={`Ngày ${formattedDate}${matchedWeek ? ` • Tuần ${matchedWeek.weekNumber} (Tháng ${matchedWeek.month})` : ''}`}
        students={students}
        studentScoresMap={dailyScoreMap}
        bonusCategories={activeBonusCategories}
        initialSelectedStudentIds={Array.from(tableSelectedStudentIds)}
        onConfirm={handleConfirmDailyBatchBonus}
      />
    </div>
  );
};
