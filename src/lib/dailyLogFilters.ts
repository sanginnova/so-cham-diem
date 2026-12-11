import type { BehaviorType, DisciplineLog } from '../types';
import { getPeriodSession } from './schoolPeriods';
import { removeVietnameseAccents } from './utils';

export interface DailyLogFilterCriteria {
  searchTerm: string;
  month: number | 'all';
  week: number | 'all';
  date: string; // '' or YYYY-MM-DD
  weekday: number | 'all'; // 0..6 or 'all' (1=Th2 .. 6=Th7, 0=CN)
  session: 'all' | 'morning' | 'afternoon';
  type: 'all' | BehaviorType;
  studentIds: string[];
  behaviorKeys: string[]; // `${behaviorCode}:::${behaviorDescription}`
  reporter: string; // 'all' or exact reporter display string
}

export const DEFAULT_DAILY_LOG_FILTERS: DailyLogFilterCriteria = {
  searchTerm: '',
  month: 'all',
  week: 'all',
  date: '',
  weekday: 'all',
  session: 'all',
  type: 'all',
  studentIds: [],
  behaviorKeys: [],
  reporter: 'all',
};

export function makeBehaviorFilterKey(
  log: Pick<DisciplineLog, 'behaviorCode' | 'behaviorDescription'>
): string {
  return `${(log.behaviorCode || '').trim()}:::${(log.behaviorDescription || '').trim()}`;
}

export function getIsoWeekday(dateStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const d = new Date(`${dateStr}T12:00:00`);
  return Number.isFinite(d.getTime()) ? d.getDay() : null;
}

export function filterDisciplineLogs(
  logs: DisciplineLog[],
  criteria: DailyLogFilterCriteria,
  defaultTeacherName = ''
): DisciplineLog[] {
  const q = criteria.searchTerm ? removeVietnameseAccents(criteria.searchTerm.trim()) : '';
  const studentSet = criteria.studentIds.length > 0 ? new Set(criteria.studentIds) : null;
  const behaviorSet = criteria.behaviorKeys.length > 0 ? new Set(criteria.behaviorKeys) : null;

  return logs.filter((log) => {
    if (criteria.month !== 'all' && log.month !== criteria.month) return false;
    if (criteria.week !== 'all' && log.weekNumber !== criteria.week) return false;
    if (criteria.date && log.date !== criteria.date) return false;

    if (criteria.weekday !== 'all') {
      const dow = getIsoWeekday(log.date);
      if (dow !== criteria.weekday) return false;
    }

    if (criteria.type !== 'all' && log.type !== criteria.type) return false;
    if (studentSet && !studentSet.has(log.studentId)) return false;
    if (behaviorSet && !behaviorSet.has(makeBehaviorFilterKey(log))) return false;

    if (criteria.session !== 'all') {
      if (getPeriodSession(log.periodOrTime) !== criteria.session) return false;
    }

    if (criteria.reporter !== 'all') {
      const rep = (log.reporter || defaultTeacherName || '').trim();
      if (rep !== criteria.reporter) return false;
    }

    if (q) {
      const matchName = removeVietnameseAccents(log.studentName).includes(q);
      const matchCode = log.studentCode.toLowerCase().includes(q);
      const matchBehavior = removeVietnameseAccents(log.behaviorDescription).includes(q);
      const matchCatCode = log.behaviorCode.toLowerCase().includes(q);
      const matchReporter = log.reporter ? removeVietnameseAccents(log.reporter).includes(q) : false;
      const matchNote = log.note ? removeVietnameseAccents(log.note).includes(q) : false;
      if (!matchName && !matchCode && !matchBehavior && !matchCatCode && !matchReporter && !matchNote) {
        return false;
      }
    }

    return true;
  });
}

export function countActiveDailyLogFilters(criteria: DailyLogFilterCriteria): number {
  let count = 0;
  if (criteria.searchTerm.trim()) count++;
  if (criteria.month !== 'all') count++;
  if (criteria.week !== 'all') count++;
  if (criteria.date) count++;
  if (criteria.weekday !== 'all') count++;
  if (criteria.session !== 'all') count++;
  if (criteria.type !== 'all') count++;
  if (criteria.studentIds.length > 0) count++;
  if (criteria.behaviorKeys.length > 0) count++;
  if (criteria.reporter !== 'all') count++;
  return count;
}
