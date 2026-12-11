import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logsForWeek, currentSchoolWeek, targetDateForMovedWeek, weekQuickDays } from '../src/lib/weeklyPeriod';

test('a weekly total includes both months when the week crosses a month boundary', () => {
  const logs = [{weekNumber:4,month:9,totalScore:10}, {weekNumber:4,month:10,totalScore:1}, {weekNumber:5,month:10,totalScore:2}];
  assert.deepEqual(logsForWeek(logs,4),logs.slice(0,2));
});
test('the initial filter uses the current school week and its configured month', () => {
  const weeks=[{weekNumber:1,month:9,startDate:'2026-09-01',endDate:'2026-09-07'}, {weekNumber:5,month:9,startDate:'2026-09-29',endDate:'2026-10-05'}];
  assert.equal(currentSchoolWeek(weeks,'2026-10-02')?.weekNumber,5);
  assert.equal(currentSchoolWeek(weeks,'2026-10-02')?.month,9);
});
test('targetDateForMovedWeek preserves day of week when inside target week', () => {
  // 2026-09-08 is Tuesday
  const targetWeek = { startDate: '2026-09-14', endDate: '2026-09-20' }; // Monday to Sunday
  assert.equal(targetDateForMovedWeek('2026-09-08', targetWeek), '2026-09-15'); // Tuesday of target week
});
test('targetDateForMovedWeek returns current date if already in target week', () => {
  const targetWeek = { startDate: '2026-09-14', endDate: '2026-09-20' };
  assert.equal(targetDateForMovedWeek('2026-09-16', targetWeek), '2026-09-16');
});
test('weekQuickDays returns Th2..Th6 for configured school week', () => {
  const week14 = { startDate: '2026-12-07', endDate: '2026-12-13' };
  const days = weekQuickDays(week14);
  assert.equal(days.length, 5);
  assert.deepEqual(
    days.map(d => ({ shortLabel: d.shortLabel, date: d.date, dateShort: d.dateShort })),
    [
      { shortLabel: 'Th2', date: '2026-12-07', dateShort: '07/12' },
      { shortLabel: 'Th3', date: '2026-12-08', dateShort: '08/12' },
      { shortLabel: 'Th4', date: '2026-12-09', dateShort: '09/12' },
      { shortLabel: 'Th5', date: '2026-12-10', dateShort: '10/12' },
      { shortLabel: 'Th6', date: '2026-12-11', dateShort: '11/12' },
    ]
  );
});
test('weekQuickDays computes Mon..Fri from fallbackDate when week is null', () => {
  const days = weekQuickDays(null, '2026-12-11'); // Friday
  assert.equal(days.length, 5);
  assert.equal(days[0].date, '2026-12-07');
  assert.equal(days[4].date, '2026-12-11');
});
