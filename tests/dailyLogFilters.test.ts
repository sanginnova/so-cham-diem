import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { DisciplineLog } from '../src/types';
import {
  DEFAULT_DAILY_LOG_FILTERS,
  countActiveDailyLogFilters,
  filterDisciplineLogs,
  makeBehaviorFilterKey,
} from '../src/lib/dailyLogFilters';

const makeLog = (overrides: Partial<DisciplineLog>): DisciplineLog => ({
  id: 'id-1',
  date: '2026-12-11',
  month: 12,
  weekNumber: 14,
  studentId: 's1',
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
  basisOrRegulation: 'Nội quy',
  createdAt: '2026-12-11T01:00:00.000Z',
  ...overrides,
});

const SAMPLE_LOGS: DisciplineLog[] = [
  makeLog({ id: '1', date: '2026-12-11', studentId: 's1', studentName: 'Lê Trung Dũng', behaviorCode: 'L03', behaviorDescription: 'Nghỉ học không phép', periodOrTime: 'Tiết 1' }),
  makeLog({ id: '2', date: '2026-12-11', studentId: 's2', studentCode: '12B4-29', studentName: 'Bùi Lý Minh Nhật', behaviorCode: 'L17', behaviorDescription: 'Không học bài', periodOrTime: 'Tiết 2' }),
  makeLog({ id: '3', date: '2026-12-10', studentId: 's1', studentName: 'Lê Trung Dũng', behaviorCode: 'L01', behaviorDescription: 'Đi học muộn', periodOrTime: 'Tiết 6' }),
  makeLog({ id: '4', date: '2026-12-10', studentId: 's3', studentCode: '12B4-01', studentName: 'Nguyễn Minh Trí', behaviorCode: 'B01', behaviorDescription: 'Phát biểu tích cực', type: 'bonus', scorePerUnit: 2, totalScore: 2, periodOrTime: 'Tiết 3', reporter: 'Lớp trưởng An' }),
];

test('filterDisciplineLogs combines month, week, date, multiple students, multiple behaviors, and session', () => {
  const byMultiStudents = filterDisciplineLogs(SAMPLE_LOGS, {
    ...DEFAULT_DAILY_LOG_FILTERS,
    week: 14,
    date: '2026-12-11',
    studentIds: ['s1', 's2'],
  });
  assert.deepEqual(byMultiStudents.map(l => l.id), ['1', '2']);

  const byMultiBehaviors = filterDisciplineLogs(SAMPLE_LOGS, {
    ...DEFAULT_DAILY_LOG_FILTERS,
    behaviorKeys: [
      makeBehaviorFilterKey(SAMPLE_LOGS[0]),
      makeBehaviorFilterKey(SAMPLE_LOGS[2]),
    ],
  });
  assert.deepEqual(byMultiBehaviors.map(l => l.id), ['1', '3']);

  const byAfternoonSession = filterDisciplineLogs(SAMPLE_LOGS, {
    ...DEFAULT_DAILY_LOG_FILTERS,
    session: 'afternoon',
  });
  assert.deepEqual(byAfternoonSession.map(l => l.id), ['3']);

  const byWeekdayThursday = filterDisciplineLogs(SAMPLE_LOGS, {
    ...DEFAULT_DAILY_LOG_FILTERS,
    weekday: 4, // 2026-12-10 is Thursday
    type: 'bonus',
  });
  assert.deepEqual(byWeekdayThursday.map(l => l.id), ['4']);
});

test('countActiveDailyLogFilters counts all active filter criteria accurately', () => {
  assert.equal(countActiveDailyLogFilters(DEFAULT_DAILY_LOG_FILTERS), 0);
  assert.equal(
    countActiveDailyLogFilters({
      ...DEFAULT_DAILY_LOG_FILTERS,
      month: 12,
      date: '2026-12-11',
      studentIds: ['s1'],
      behaviorKeys: ['L03:::Nghỉ học không phép'],
    }),
    4
  );
});
