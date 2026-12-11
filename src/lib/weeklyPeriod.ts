import { localDateString } from './logValidation';

export interface ReportPeriodSelection {
  period: 'week' | 'month' | 'semester';
  weekNumber?: number;
  month?: number;
  semester?: 1 | 2;
}

// Week numbers are unique within a class/year. A week can cross a month boundary.
export function logsForWeek<T extends { weekNumber: number }>(logs: T[], weekNumber: number): T[] {
  return logs.filter(log => log.weekNumber === weekNumber);
}

export function currentSchoolWeek<T extends { startDate: string; endDate: string }>(weeks: T[], date = localDateString()): T | undefined {
  return weeks.find(week => week.startDate <= date && date <= week.endDate) || weeks[0];
}

export function targetDateForMovedWeek(
  currentDate: string,
  targetWeek: { startDate: string; endDate: string }
): string {
  if (currentDate >= targetWeek.startDate && currentDate <= targetWeek.endDate) {
    return currentDate;
  }
  const parts = currentDate.split('-').map(Number);
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    const origDate = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    const origDay = origDate.getUTCDay();
    const startParts = targetWeek.startDate.split('-').map(Number);
    if (startParts.length === 3 && !isNaN(startParts[0]) && !isNaN(startParts[1]) && !isNaN(startParts[2])) {
      const startD = new Date(Date.UTC(startParts[0], startParts[1] - 1, startParts[2]));
      const startDay = startD.getUTCDay();
      const dayOffset = (origDay - startDay + 7) % 7;
      startD.setUTCDate(startD.getUTCDate() + dayOffset);
      const computedStr = startD.toISOString().slice(0, 10);
      if (computedStr >= targetWeek.startDate && computedStr <= targetWeek.endDate) {
        return computedStr;
      }
    }
  }
  return targetWeek.startDate;
}

export interface WeekQuickDay {
  date: string;       // YYYY-MM-DD
  shortLabel: string; // 'Th2' .. 'Th6'
  label: string;      // 'Thứ 2' .. 'Thứ 6'
  dateShort: string;  // 'DD/MM'
  dayOfWeek: number;  // 1..6 (Mon..Sat)
}

const WEEKDAY_LABELS: Record<number, { shortLabel: string; label: string }> = {
  1: { shortLabel: 'Th2', label: 'Thứ 2' },
  2: { shortLabel: 'Th3', label: 'Thứ 3' },
  3: { shortLabel: 'Th4', label: 'Thứ 4' },
  4: { shortLabel: 'Th5', label: 'Thứ 5' },
  5: { shortLabel: 'Th6', label: 'Thứ 6' },
  6: { shortLabel: 'Th7', label: 'Thứ 7' },
};

export function weekQuickDays(
  week?: { startDate: string; endDate: string } | null,
  fallbackDate = localDateString(),
  maxDayOfWeek = 5
): WeekQuickDay[] {
  let mondayStr = '';
  let maxDateStr = '';

  if (week?.startDate && /^\d{4}-\d{2}-\d{2}$/.test(week.startDate)) {
    const startD = new Date(`${week.startDate}T12:00:00`);
    if (Number.isFinite(startD.getTime())) {
      mondayStr = week.startDate;
      maxDateStr = week.endDate || '';
    }
  }

  if (!mondayStr) {
    const ref = /^\d{4}-\d{2}-\d{2}$/.test(fallbackDate)
      ? new Date(`${fallbackDate}T12:00:00`)
      : new Date();
    const day = ref.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    ref.setDate(ref.getDate() + diffToMonday);
    mondayStr = localDateString(ref);
  }

  const start = new Date(`${mondayStr}T12:00:00`);
  const result: WeekQuickDay[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = localDateString(d);
    if (maxDateStr && iso > maxDateStr) break;
    const dow = d.getDay();
    if (dow >= 1 && dow <= maxDayOfWeek) {
      const meta = WEEKDAY_LABELS[dow];
      if (meta) {
        const [, mm, dd] = iso.split('-');
        result.push({
          date: iso,
          shortLabel: meta.shortLabel,
          label: meta.label,
          dateShort: `${dd}/${mm}`,
          dayOfWeek: dow,
        });
      }
    }
  }
  return result;
}
