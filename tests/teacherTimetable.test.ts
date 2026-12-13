import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeSlotKey,
  loadTeacherTimetable,
  saveTeacherTimetable,
  getTodayTeachingSlots,
  parseTimetableCell,
  parseTimetableFromText,
  SAMPLE_TIMETABLE_RAW_TSV,
  exportTimetableToTsv,
  getWeekDates,
  getMondayOfCurrentWeek,
  SAMPLE_TIMETABLE_SLOTS,
  TeacherTimetable,
  getTimetableSlotsForWeek,
  setTimetableSlotsForWeek,
  copyTimetableFromWeekToWeek,
  copyTimetableWeekToRange,
} from '../src/lib/teacherTimetable';

test('makeSlotKey creates correct keys', () => {
  assert.equal(makeSlotKey(2, 1), '2_p1');
  assert.equal(makeSlotKey(7, 5), '7_p5');
  assert.equal(makeSlotKey(3, 8), '3_p8');
});

test('parseTimetableCell correctly splits className and subject', () => {
  const c1 = parseTimetableCell('10A8-HĐTN-HN');
  assert.equal(c1.className, '10A8');
  assert.equal(c1.subjectName, 'HĐTN-HN');

  const c2 = parseTimetableCell('12B6-Toán');
  assert.equal(c2.className, '12B6');
  assert.equal(c2.subjectName, 'Toán');

  const c3 = parseTimetableCell('10A8-Ôn Toán');
  assert.equal(c3.className, '10A8');
  assert.equal(c3.subjectName, 'Ôn Toán');

  const c4 = parseTimetableCell('10A17-Toán (P.201)');
  assert.equal(c4.className, '10A17');
  assert.equal(c4.subjectName, 'Toán');
  assert.equal(c4.room, 'P.201');

  const empty = parseTimetableCell('—');
  assert.equal(empty.className, '');
});

test('parseTimetableFromText parses TSV matrix and skips headers', () => {
  const sampleTsv = `Buổi\tTiết\tThời gian\tThứ 2\tThứ 3\tThứ 4\tThứ 5\tThứ 6\tThứ 7
Sáng\tTiết 1\t7h15-8h00\t10A8-HĐTN-HN\t\t\t\t\t
Sáng\tTiết 2\t8h05-8h50\t\t12B6-Toán\t\t12B1-Toán\t\t`;

  const slots = parseTimetableFromText(sampleTsv, 'mon-sat');
  assert.ok(slots['2_p1']);
  assert.equal(slots['2_p1'].className, '10A8');
  assert.equal(slots['2_p1'].subjectName, 'HĐTN-HN');

  assert.ok(slots['3_p2']);
  assert.equal(slots['3_p2'].className, '12B6');
  assert.equal(slots['3_p2'].subjectName, 'Toán');

  assert.ok(slots['5_p2']);
  assert.equal(slots['5_p2'].className, '12B1');
  assert.equal(slots['5_p2'].subjectName, 'Toán');
});

test('getWeekDates calculates accurate dates from Monday', () => {
  const datesSat = getWeekDates('2026-10-19', 'mon-sat');
  assert.equal(datesSat.length, 6);
  assert.equal(datesSat[0].displayDate, '19/10');
  assert.equal(datesSat[5].displayDate, '24/10');

  const datesFri = getWeekDates('2026-10-19', 'mon-fri');
  assert.equal(datesFri.length, 5);
  assert.equal(datesFri[4].displayDate, '23/10');
});

test('SAMPLE_TIMETABLE_SLOTS contains correct entries matching latest TKB', () => {
  assert.equal(SAMPLE_TIMETABLE_SLOTS['2_p1']?.className, '12B4');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['2_p1']?.subjectName, 'HĐTN-HN');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['3_p1']?.className, '12B4');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['3_p1']?.subjectName, 'Toán');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['5_p1']?.subjectName, 'HĐTN-HN');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['6_p1']?.className, '12B1');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['2_p2']?.className, '12B1');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['5_p2'], undefined);
  assert.equal(SAMPLE_TIMETABLE_SLOTS['5_p3']?.className, '12B6');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['4_p4']?.className, '12B4');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['6_p4']?.subjectName, 'HĐTN-HN');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['2_p6']?.className, '12B6');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['2_p6']?.subjectName, 'Ôn Toán');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['4_p7']?.className, '12B4');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['5_p6']?.className, '10D17');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['6_p8']?.className, '10D17');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['3_p8']?.className, '12B1');
  assert.equal(SAMPLE_TIMETABLE_SLOTS['3_p9']?.subjectName, 'Ôn Toán');
  assert.equal(Object.keys(SAMPLE_TIMETABLE_SLOTS).length, 21);
});

test('SAMPLE_TIMETABLE_RAW_TSV parses back to the same slots', () => {
  const parsed = parseTimetableFromText(SAMPLE_TIMETABLE_RAW_TSV, 'mon-fri');
  assert.equal(Object.keys(parsed).length, 21);
  for (const [key, slot] of Object.entries(SAMPLE_TIMETABLE_SLOTS)) {
    assert.equal(parsed[key]?.className, slot.className, key);
    assert.equal(parsed[key]?.subjectName, slot.subjectName, key);
  }
});

test('loadTeacherTimetable returns default when empty and persists updates', () => {
  const mockStorage: Record<string, string> = {};
  const storage = {
    getItem: (key: string) => mockStorage[key] || null,
    setItem: (key: string, val: string) => { mockStorage[key] = val; },
  };

  const initial = loadTeacherTimetable(storage, 'teacher1', 'Nguyễn Văn Sang', '2026-2027', 1);
  assert.equal(initial.teacherName, 'Nguyễn Văn Sang');
  assert.equal(initial.semester, 1);
  assert.equal(initial.mode, 'mon-fri'); // Mặc định Thứ 2 - Thứ 6 theo yêu cầu GV
  assert.equal(initial.slots['2_p1']?.className, '12B4');

  // Lưu một tiết dạy
  const updated: TeacherTimetable = {
    ...initial,
    slots: {
      '2_p1': {
        dayOfWeek: 2,
        period: 1,
        className: '10A17',
        subjectName: 'Toán',
        room: 'P.204',
      },
    },
  };
  saveTeacherTimetable(storage, updated);

  const reloaded = loadTeacherTimetable(storage, 'teacher1', 'Nguyễn Văn Sang', '2026-2027', 1);
  assert.equal(reloaded.slots['2_p1']?.className, '10A17');
  assert.equal(reloaded.slots['2_p1']?.room, 'P.204');
});

test('getTodayTeachingSlots returns slots scheduled for today', () => {
  // Mock date: 2026-10-19 is a Monday (Thứ 2 => dayOfWeek = 2)
  const monday = new Date(2026, 9, 19);

  const timetable: TeacherTimetable = {
    teacherId: 'teacher1',
    teacherName: 'Nguyễn Văn Sang',
    schoolYear: '2026-2027',
    semester: 1,
    slots: {
      '2_p1': { dayOfWeek: 2, period: 1, className: '10A17', subjectName: 'Toán' },
      '2_p2': { dayOfWeek: 2, period: 2, className: '10A17', subjectName: 'Toán' },
      '3_p1': { dayOfWeek: 3, period: 1, className: '10A8', subjectName: 'Toán' },
    },
    updatedAt: '',
  };

  const todaySlots = getTodayTeachingSlots(timetable, monday);
  assert.equal(todaySlots.length, 2);
  assert.equal(todaySlots[0].className, '10A17');
  assert.equal(todaySlots[1].className, '10A17');
});

test('exportTimetableToTsv generates tab delimited table string', () => {
  const timetable: TeacherTimetable = {
    teacherId: 'teacher1',
    teacherName: 'Nguyễn Văn Sang',
    schoolYear: '2026-2027',
    semester: 1,
    slots: {
      '2_p1': { dayOfWeek: 2, period: 1, className: '10A8', subjectName: 'HĐTN-HN' },
    },
    updatedAt: '',
  };

  const tsv = exportTimetableToTsv(timetable, 'mon-sat');
  assert.ok(tsv.includes('Buổi\tTiết\tThời gian'));
  assert.ok(tsv.includes('10A8-HĐTN-HN'));
});

test('week-by-week timetable copy and inheritance works correctly', () => {
  let table: TeacherTimetable = {
    teacherId: 't1',
    teacherName: 'Nguyễn Văn Sang',
    schoolYear: '2026-2027',
    semester: 1,
    slots: {
      '2_p1': { dayOfWeek: 2, period: 1, className: '10A8', subjectName: 'HĐTN-HN' },
    },
    weekSlots: {},
    updatedAt: '',
  };

  // Tuần 3 chưa sửa thì thừa kế slots mặc định (10A8)
  const w3Initial = getTimetableSlotsForWeek(table, 3);
  assert.equal(w3Initial['2_p1']?.className, '10A8');

  // Chỉnh sửa Tuần 3: thêm tiết 2 là 12B6-Toán
  table = setTimetableSlotsForWeek(table, 3, {
    '2_p1': { dayOfWeek: 2, period: 1, className: '10A8', subjectName: 'HĐTN-HN' },
    '3_p2': { dayOfWeek: 3, period: 2, className: '12B6', subjectName: 'Toán' },
  });

  // Sao chép Tuần 3 sang Tuần 4 (như user yêu cầu: tuần 3 giống tuần 4)
  table = copyTimetableFromWeekToWeek(table, 3, 4);

  const w4Slots = getTimetableSlotsForWeek(table, 4);
  assert.equal(w4Slots['2_p1']?.className, '10A8');
  assert.equal(w4Slots['3_p2']?.className, '12B6');

  // Sao chép sang dải tuần (Tuần 5, 6, 7)
  table = copyTimetableWeekToRange(table, 3, [5, 6, 7]);
  const w6Slots = getTimetableSlotsForWeek(table, 6);
  assert.equal(w6Slots['3_p2']?.className, '12B6');
});

test('parseTimetableFromText accurately parses merged Excel timetable from Image 3 without column shifting', () => {
  // Bảng Excel sao chép thực tế từ ảnh của Thầy (Image 3)
  const excelCopiedText = [
    'Sáng\t\t\tThứ 2\tThứ 3\tThứ 4\tThứ 5\tThứ 6',
    '\t1\t7h15-8h00\t10A8-HĐTN-HN\t\t\t10A8-HĐTN-HN\t',
    '\t2\t8h05-8h50\t\t\t\t\t',
    '\t3\t9h00-9h45\t12B1-Toán\t10A8-Toán\t12B1-Toán\t12B6-Toán\t10A8-Toán',
    '\t4\t9h50-10h35\t12B1-Toán\t10A8-Toán\t12B6-Toán\t12B6-Toán\t10A8-HĐTN-HN',
    '\t5\t10h40-11h25\t\t\t\t\t',
    'Chiều\t\t13h30-14h15\tThứ 2\tThứ 3\tThứ 4\tThứ 5\tThứ 6',
    '\t1\t14h20-15h05\t\t10A17-Toán\t\t\t10A15-Toán',
    '\t2\t15h15-16h00\t10A11-Toán\t10A17-Toán\t\t\t10A15-Toán',
    '\t3\t16h05-16h50\t\t\t10A11-Toán\t\t10A17-Toán',
    '\t4\t16h55-17h40\t\t10A15-Toán\t10A11-Toán\t\t',
  ].join('\n');

  const slots = parseTimetableFromText(excelCopiedText, 'mon-fri');

  // Kiểm tra không có tiết nào bị nhận nhầm số "1", "2" hay giờ "7h15-8h00", "14h20-15h05" làm tên lớp
  for (const slot of Object.values(slots)) {
    assert.notEqual(slot.className, '1');
    assert.notEqual(slot.className, '2');
    assert.notEqual(slot.className, '3');
    assert.notEqual(slot.className, '4');
    assert.ok(!slot.className.includes('h'), `Class name ${slot.className} should not contain time`);
  }

  // Sáng:
  // Tiết 1: Thứ 2 (10A8), Thứ 5 (10A8)
  assert.equal(slots['2_p1']?.className, '10A8');
  assert.equal(slots['2_p1']?.subjectName, 'HĐTN-HN');
  assert.equal(slots['5_p1']?.className, '10A8');

  // Tiết 3: Thứ 2 (12B1), Thứ 3 (10A8), Thứ 4 (12B1), Thứ 5 (12B6), Thứ 6 (10A8)
  assert.equal(slots['2_p3']?.className, '12B1');
  assert.equal(slots['3_p3']?.className, '10A8');
  assert.equal(slots['4_p3']?.className, '12B1');
  assert.equal(slots['5_p3']?.className, '12B6');
  assert.equal(slots['6_p3']?.className, '10A8');

  // Tiết 4: Thứ 2 (12B1), Thứ 3 (10A8), Thứ 4 (12B6), Thứ 5 (12B6), Thứ 6 (10A8)
  assert.equal(slots['2_p4']?.className, '12B1');
  assert.equal(slots['3_p4']?.className, '10A8');
  assert.equal(slots['4_p4']?.className, '12B6');
  assert.equal(slots['5_p4']?.className, '12B6');
  assert.equal(slots['6_p4']?.className, '10A8');
  assert.equal(slots['6_p4']?.subjectName, 'HĐTN-HN');

  // Chiều:
  // Tiết 7 (14h20-15h05): Thứ 3 (10A17), Thứ 6 (10A15)
  assert.equal(slots['3_p7']?.className, '10A17');
  assert.equal(slots['6_p7']?.className, '10A15');

  // Tiết 8 (15h15-16h00): Thứ 2 (10A11), Thứ 3 (10A17), Thứ 6 (10A15)
  assert.equal(slots['2_p8']?.className, '10A11');
  assert.equal(slots['3_p8']?.className, '10A17');
  assert.equal(slots['6_p8']?.className, '10A15');

  // Tiết 9 (16h05-16h50): Thứ 4 (10A11), Thứ 6 (10A17)
  assert.equal(slots['4_p9']?.className, '10A11');
  assert.equal(slots['6_p9']?.className, '10A17');

  // Tiết 10 (16h55-17h40): Thứ 3 (10A15), Thứ 4 (10A11)
  assert.equal(slots['3_p10']?.className, '10A15');
  assert.equal(slots['4_p10']?.className, '10A11');

  // Tổng số tiết nhận diện phải chính xác là 21 tiết
  assert.equal(Object.keys(slots).length, 21);
});

