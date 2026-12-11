import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ClassConfig, DisciplineLog, Student } from '../src/types';
import { computeDailySummary } from '../src/lib/conductSummaries';
import { resolveConductPeriodHeader } from '../src/lib/conductReportExport';

const STUDENTS: Student[] = [
  {
    id: 's1',
    studentCode: '12B4-01',
    fullName: 'Nguyễn Minh Trí',
    lastName: 'Nguyễn Minh',
    firstName: 'Trí',
    gender: 'Nam',
    parentName: 'PH 1',
    parentPhone: '0901',
    status: 'active',
  },
  {
    id: 's2',
    studentCode: '12B4-08',
    fullName: 'Lê Trung Dũng',
    lastName: 'Lê Trung',
    firstName: 'Dũng',
    gender: 'Nam',
    parentName: 'PH 2',
    parentPhone: '0902',
    status: 'active',
  },
];

const CONFIG: ClassConfig = {
  id: '12B4',
  className: '12B4',
  schoolYear: '2026-2027',
  homeroomTeacher: 'Sang',
  baseScore: 10,
  minScore: 0,
  maxScore: 20,
  months: [9, 10, 11, 12],
  semester1Months: [9, 10, 11, 12],
  semester2Months: [1, 2, 3, 4, 5],
  weeks: [{ weekNumber: 14, startDate: '2026-12-07', endDate: '2026-12-13', semester: 1, month: 12, title: 'Tuần 14' }],
  rankThresholds: { excellent: 12, good: 10, fair: 8, medium: 5 },
  achievementBonusRules: [],
  periodLocks: [],
};

const LOGS: DisciplineLog[] = [
  {
    id: 'l1',
    date: '2026-12-11',
    month: 12,
    weekNumber: 14,
    studentId: 's1',
    studentCode: '12B4-01',
    studentName: 'Nguyễn Minh Trí',
    behaviorCode: 'B01',
    behaviorDescription: 'Phát biểu tích cực',
    type: 'bonus',
    scorePerUnit: 2,
    count: 1,
    totalScore: 2,
    periodOrTime: 'Tiết 1',
    reporter: 'Sang',
    basisOrRegulation: '',
    createdAt: '2026-12-11T01:00:00Z',
  },
  {
    id: 'l2',
    date: '2026-12-11',
    month: 12,
    weekNumber: 14,
    studentId: 's2',
    studentCode: '12B4-08',
    studentName: 'Lê Trung Dũng',
    behaviorCode: 'L03',
    behaviorDescription: 'Nghỉ học không phép',
    type: 'deduct',
    scorePerUnit: 3,
    count: 1,
    totalScore: 3,
    periodOrTime: 'Tiết 1',
    reporter: 'Sang',
    basisOrRegulation: '',
    createdAt: '2026-12-11T01:05:00Z',
  },
  {
    id: 'l3',
    date: '2026-12-10',
    month: 12,
    weekNumber: 14,
    studentId: 's2',
    studentCode: '12B4-08',
    studentName: 'Lê Trung Dũng',
    behaviorCode: 'L01',
    behaviorDescription: 'Đi học muộn',
    type: 'deduct',
    scorePerUnit: 1,
    count: 1,
    totalScore: 1,
    periodOrTime: 'Tiết 1',
    reporter: 'Sang',
    basisOrRegulation: '',
    createdAt: '2026-12-10T01:00:00Z',
  },
];

test('computeDailySummary aggregates only logs from the target date', () => {
  const summary = computeDailySummary(STUDENTS, LOGS, CONFIG, '2026-12-11');
  assert.equal(summary.length, 2);
  const s1 = summary.find((s) => s.studentId === 's1')!;
  const s2 = summary.find((s) => s.studentId === 's2')!;
  assert.equal(s1.finalScore, 12);
  assert.equal(s1.bonusCount, 1);
  assert.equal(s2.finalScore, 7);
  assert.equal(s2.violationCount, 1);
  assert.equal(s2.unexcusedAbsenceCount, 1);
});

test('resolveConductPeriodHeader formats daily header cleanly', () => {
  assert.deepEqual(resolveConductPeriodHeader('Ngày 11/12/2026'), {
    displayPeriod: 'Ngày 11/12/2026',
    cleanSheetName: 'Ngay_11-12-2026',
  });
});
