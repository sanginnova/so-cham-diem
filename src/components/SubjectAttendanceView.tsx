import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Save,
  Search,
  AlertTriangle,
  UserCheck,
  Users,
  ChevronRight,
  BookOpen,
  Calendar,
  Sparkles,
  ChevronLeft,
  CalendarDays,
  Copy,
  Check,
  Zap,
  Filter,
  RotateCcw,
  ArrowDownAZ,
  ArrowUpAZ,
  ArrowDown01,
  ArrowUp10,
  ArrowUpDown,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useSubjectRoster } from '../hooks/useSubjectRoster';
import { sameLogEntry } from '../lib/scoreBreakdown';
import { localDateString } from '../lib/logValidation';
import { removeVietnameseAccents, compareVietnameseNames, compareStudentCodes } from '../lib/utils';
import type { TabType } from '../types/navigation';
import {
  ATTENDANCE_STATUSES,
  type AttendanceStatus,
  type SubjectAttendanceBook,
  type StudentAttendanceEntry,
  makeSessionId,
  readDeviceSubjectAttendance,
  saveDeviceSubjectAttendance,
  calculateStudentAttendanceStats,
  exportSubjectAttendanceToExcel,
} from '../lib/subjectAttendance';

// Gợi ý tiết học thông minh theo giờ học thực tế (CĐN01 & THPT)
function getSuggestedPeriod(): number {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes < 7 * 60 + 45) return 1;        // < 07:45 -> Tiết 1
  if (minutes < 8 * 60 + 40) return 2;        // 07:45 - 08:40 -> Tiết 2
  if (minutes < 9 * 60 + 35) return 3;        // 08:40 - 09:35 -> Tiết 3
  if (minutes < 10 * 60 + 25) return 4;       // 09:35 - 10:25 -> Tiết 4
  if (minutes < 11 * 60 + 30) return 5;       // 10:25 - 11:30 -> Tiết 5
  if (minutes < 13 * 60 + 45) return 6;       // 11:30 - 13:45 -> Tiết 6
  if (minutes < 14 * 60 + 35) return 7;       // 13:45 - 14:35 -> Tiết 7
  if (minutes < 15 * 60 + 35) return 8;       // 14:35 - 15:35 -> Tiết 8
  if (minutes < 16 * 60 + 25) return 9;       // 15:35 - 16:25 -> Tiết 9
  return 10;                                  // > 16:25 -> Tiết 10
}

const PERIOD_INFO: Record<number, { label: string; time: string; session: 'morning' | 'afternoon' }> = {
  1: { label: 'Tiết 1', time: '07:00 - 07:45', session: 'morning' },
  2: { label: 'Tiết 2', time: '07:50 - 08:35', session: 'morning' },
  3: { label: 'Tiết 3', time: '08:50 - 09:35', session: 'morning' },
  4: { label: 'Tiết 4', time: '09:40 - 10:25', session: 'morning' },
  5: { label: 'Tiết 5', time: '10:30 - 11:15', session: 'morning' },
  6: { label: 'Tiết 6', time: '13:00 - 13:45', session: 'afternoon' },
  7: { label: 'Tiết 7', time: '13:50 - 14:35', session: 'afternoon' },
  8: { label: 'Tiết 8', time: '14:50 - 15:35', session: 'afternoon' },
  9: { label: 'Tiết 9', time: '15:40 - 16:25', session: 'afternoon' },
  10: { label: 'Tiết 10', time: '16:30 - 17:15', session: 'afternoon' },
};

const NOTE_PRESETS = ['Ốm', 'Có đơn', 'Bận việc gia đình', 'Đi muộn 15p', 'Trễ xe', 'Khám bệnh'];

export function SubjectAttendanceView({
  mode = 'subject',
  onNavigateTab,
}: {
  mode?: 'homeroom' | 'subject';
  onNavigateTab?: (tab: TabType) => void;
} = {}) {
  const {
    classConfig,
    activeAccount,
    workspaceClasses,
    students: ownStudents,
    behaviorCategories,
    disciplineLogs,
    isPeriodLocked,
    addBulkDisciplineLogs,
  } = useApp();

  const isHomeroomMode = mode === 'homeroom';
  const teacherId = activeAccount?.uid || '';
  const teacherName = classConfig.homeroomTeacher || activeAccount?.displayName || 'Nguyễn Văn Sang';
  const subjectName = isHomeroomMode
    ? 'Chủ nhiệm'
    : classConfig.subjectName || classConfig.teachingSubject || 'Bộ môn';
  const [isSyncingConduct, setIsSyncingConduct] = useState(false);

  const { students, ready: rosterReady, error: rosterError } = useSubjectRoster(
    classConfig,
    workspaceClasses,
    ownStudents
  );

  // Chỉ áp dụng điểm danh cho học sinh đang học
  const activeStudents = useMemo(() => students.filter((s) => s.status === 'active'), [students]);

  // Sắp xếp danh sách học sinh: mặc định theo Họ và tên chuẩn tiếng Việt (A → Z)
  const [sortField, setSortField] = useState<'name' | 'code' | 'default'>(() => {
    const saved = localStorage.getItem('attendance_students_sort_field');
    if (saved === 'name' || saved === 'code' || saved === 'default') return saved;
    return 'name';
  });
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(() => {
    const saved = localStorage.getItem('attendance_students_sort_dir');
    return saved === 'desc' ? 'desc' : 'asc';
  });

  const handleSortChange = (field: 'name' | 'code' | 'default', direction?: 'asc' | 'desc') => {
    setSortField(field);
    const nextDir = direction !== undefined ? direction : (sortField === field && sortDirection === 'asc' ? 'desc' : 'asc');
    setSortDirection(nextDir);
    localStorage.setItem('attendance_students_sort_field', field);
    localStorage.setItem('attendance_students_sort_dir', nextDir);
  };

  const handleHeaderSort = (field: 'name' | 'code') => {
    if (sortField !== field) {
      handleSortChange(field, 'asc');
    } else if (sortDirection === 'asc') {
      handleSortChange(field, 'desc');
    } else {
      handleSortChange('default', 'asc');
    }
  };

  const sortedActiveStudents = useMemo(() => {
    if (sortField === 'name') {
      return [...activeStudents].sort((a, b) => compareVietnameseNames(a, b, sortDirection));
    }
    if (sortField === 'code') {
      return [...activeStudents].sort((a, b) => compareStudentCodes(a.studentCode, b.studentCode, sortDirection));
    }
    return activeStudents;
  }, [activeStudents, sortField, sortDirection]);

  const [viewTab, setViewTab] = useState<'session' | 'overview'>('session');
  const [selectedDate, setSelectedDate] = useState(() => localDateString());
  const [selectedPeriod, setSelectedPeriod] = useState<number>(() => getSuggestedPeriod());
  const [lessonTitle, setLessonTitle] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'absent_or_late' | 'present'>('all');
  const [message, setMessage] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [autoSavedTime, setAutoSavedTime] = useState<string | null>(null);

  // Báo vắng nhanh theo số thứ tự (STT)
  const [showQuickAbsentPanel, setShowQuickAbsentPanel] = useState(false);
  const [quickAbsentInput, setQuickAbsentInput] = useState('');
  const [quickAbsentStatus, setQuickAbsentStatus] = useState<AttendanceStatus>('excused');
  const [quickAbsentDefaultPresent, setQuickAbsentDefaultPresent] = useState(true);

  // Attendance Book loaded from device storage
  const [book, setBook] = useState<SubjectAttendanceBook>(() =>
    readDeviceSubjectAttendance(
      localStorage,
      teacherId,
      classConfig.id,
      subjectName,
      classConfig.schoolYear
    )
  );

  // Sync book when class or teacher changes
  useEffect(() => {
    setBook(
      readDeviceSubjectAttendance(
        localStorage,
        teacherId,
        classConfig.id,
        subjectName,
        classConfig.schoolYear
      )
    );
    setHasChanges(false);
    setMessage('');
  }, [classConfig.id, teacherId, subjectName, classConfig.schoolYear]);

  // Current session ID
  const currentSessionId = makeSessionId(selectedDate, selectedPeriod);
  const currentSession = book.sessions[currentSessionId];

  // Sync lesson title when session changes
  useEffect(() => {
    setLessonTitle(currentSession?.lessonTitle || '');
  }, [currentSessionId, currentSession?.lessonTitle]);

  // Tự động lưu ngầm vào thiết bị (Auto-save) sau 500ms không thao tác
  useEffect(() => {
    if (!hasChanges) return;
    const timer = setTimeout(() => {
      saveDeviceSubjectAttendance(localStorage, teacherId, book);
      setHasChanges(false);
      const nowStr = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setAutoSavedTime(nowStr);
    }, 500);
    return () => clearTimeout(timer);
  }, [book, hasChanges, teacherId]);

  // Chuyển ngày tiện lợi (dùng giờ địa phương tránh lệch ngày UTC)
  const handleShiftDate = (days: number) => {
    const [y, m, day] = selectedDate.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1, (day || 1) + days);
    setSelectedDate(localDateString(d));
  };

  const handleSetToday = () => {
    setSelectedDate(localDateString());
    setSelectedPeriod(getSuggestedPeriod());
  };

  // Handle status change for a student
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setBook(prev => {
      const existingSession = prev.sessions[currentSessionId] || {
        id: currentSessionId,
        date: selectedDate,
        periodNumber: selectedPeriod,
        lessonTitle: lessonTitle.trim(),
        records: {},
        updatedAt: new Date().toISOString(),
      };

      const existingRecord = existingSession.records[studentId] || { status: 'present' };

      const updatedRecords: Record<string, StudentAttendanceEntry> = {
        ...existingSession.records,
        [studentId]: {
          ...existingRecord,
          status,
        },
      };

      const updatedSession = {
        ...existingSession,
        lessonTitle: lessonTitle.trim(),
        records: updatedRecords,
        updatedAt: new Date().toISOString(),
      };

      return {
        ...prev,
        sessions: {
          ...prev.sessions,
          [currentSessionId]: updatedSession,
        },
        updatedAt: new Date().toISOString(),
      };
    });
    setHasChanges(true);
    setMessage('');
  };

  // Cycle status on student click
  const handleCycleStatus = (studentId: string) => {
    const cycleOrder: AttendanceStatus[] = ['present', 'excused', 'unexcused', 'late', 'truant'];
    const currentStatus = currentSession?.records[studentId]?.status || 'present';
    const nextIdx = (cycleOrder.indexOf(currentStatus) + 1) % cycleOrder.length;
    handleStatusChange(studentId, cycleOrder[nextIdx]);
  };

  // Handle note change for a student
  const handleNoteChange = (studentId: string, note: string) => {
    setBook(prev => {
      const existingSession = prev.sessions[currentSessionId] || {
        id: currentSessionId,
        date: selectedDate,
        periodNumber: selectedPeriod,
        lessonTitle: lessonTitle.trim(),
        records: {},
        updatedAt: new Date().toISOString(),
      };

      const existingRecord = existingSession.records[studentId] || { status: 'present' };

      const updatedRecords: Record<string, StudentAttendanceEntry> = {
        ...existingSession.records,
        [studentId]: {
          ...existingRecord,
          note,
        },
      };

      return {
        ...prev,
        sessions: {
          ...prev.sessions,
          [currentSessionId]: {
            ...existingSession,
            records: updatedRecords,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
    setHasChanges(true);
  };

  // Quick Action: Mark all students present
  const handleMarkAllPresent = () => {
    setBook(prev => {
      const existingSession = prev.sessions[currentSessionId] || {
        id: currentSessionId,
        date: selectedDate,
        periodNumber: selectedPeriod,
        lessonTitle: lessonTitle.trim(),
        records: {},
        updatedAt: new Date().toISOString(),
      };

      const updatedRecords: Record<string, StudentAttendanceEntry> = {
        ...existingSession.records,
      };

      activeStudents.forEach(s => {
        updatedRecords[s.id] = {
          status: 'present',
          note: updatedRecords[s.id]?.note || '',
        };
      });

      return {
        ...prev,
        sessions: {
          ...prev.sessions,
          [currentSessionId]: {
            ...existingSession,
            lessonTitle: lessonTitle.trim(),
            records: updatedRecords,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
    setHasChanges(true);
    setMessage('✓ Đã đánh dấu tất cả học sinh có mặt.');
  };

  // Quick Action: Báo vắng nhanh theo STT
  const handleApplyQuickAbsent = () => {
    if (!quickAbsentInput.trim()) {
      setMessage('Vui lòng nhập ít nhất 1 số thứ tự (STT).');
      return;
    }

    // Tách chuỗi theo dấu phẩy, khoảng trắng, chấm phẩy
    const rawNumbers = quickAbsentInput
      .split(/[,;\s]+/)
      .map(item => parseInt(item.trim(), 10))
      .filter(num => !isNaN(num) && num >= 1 && num <= sortedActiveStudents.length);

    if (rawNumbers.length === 0) {
      setMessage(`Không tìm thấy STT hợp lệ (STT phải từ 1 đến ${sortedActiveStudents.length}).`);
      return;
    }

    const absentStudentIds = new Set(
      rawNumbers.map(stt => sortedActiveStudents[stt - 1].id)
    );

    setBook(prev => {
      const existingSession = prev.sessions[currentSessionId] || {
        id: currentSessionId,
        date: selectedDate,
        periodNumber: selectedPeriod,
        lessonTitle: lessonTitle.trim(),
        records: {},
        updatedAt: new Date().toISOString(),
      };

      const updatedRecords: Record<string, StudentAttendanceEntry> = {
        ...existingSession.records,
      };

      activeStudents.forEach(s => {
        if (absentStudentIds.has(s.id)) {
          updatedRecords[s.id] = {
            status: quickAbsentStatus,
            note: updatedRecords[s.id]?.note || '',
          };
        } else if (quickAbsentDefaultPresent) {
          // Các bạn khác nếu chưa có bản ghi thì cho có mặt
          if (!updatedRecords[s.id]) {
            updatedRecords[s.id] = {
              status: 'present',
              note: '',
            };
          }
        }
      });

      return {
        ...prev,
        sessions: {
          ...prev.sessions,
          [currentSessionId]: {
            ...existingSession,
            lessonTitle: lessonTitle.trim(),
            records: updatedRecords,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });

    setHasChanges(true);
    setMessage(`✓ Đã đánh dấu vắng [${ATTENDANCE_STATUSES[quickAbsentStatus].label}] cho STT: ${rawNumbers.join(', ')}.`);
    setQuickAbsentInput('');
    setShowQuickAbsentPanel(false);
  };

  // Đồng bộ kết quả điểm danh (Vắng có phép / Không phép / Đi muộn / Bỏ tiết) sang Sổ Nề Nếp GVCN
  const handleSyncToConductLog = async () => {
    const periodLabel = PERIOD_INFO[selectedPeriod]?.label || `Tiết ${selectedPeriod}`;
    const targetWeek =
      classConfig.weeks.find((w) => w.startDate <= selectedDate && selectedDate <= w.endDate) ||
      classConfig.weeks[0];
    const weekNumber = targetWeek?.weekNumber || 1;
    const month = targetWeek?.month || Number(selectedDate.split('-')[1]) || new Date().getMonth() + 1;

    if (isPeriodLocked('week', weekNumber)) {
      setMessage(`⚠️ Tuần ${weekNumber} đã bị khóa thi đua. Không thể đồng bộ sang Sổ Nề Nếp.`);
      return;
    }

    const activeDeductCats = behaviorCategories.filter((c) => c.isActive && c.type === 'deduct');
    const findCategory = (keywords: string[], fallbackCode: string, fallbackName: string, fallbackScore: number) => {
      const matched = activeDeductCats.find((c) => {
        const norm = removeVietnameseAccents(c.name.toLowerCase());
        return keywords.some((kw) => norm.includes(kw));
      });
      return {
        code: matched?.code || fallbackCode,
        name: fallbackName,
        score: matched?.defaultScore ?? fallbackScore,
        basis: matched?.basisOrRegulation || 'Quy định theo dõi chuyên cần',
      };
    };

    const statusConfig: Record<Exclude<AttendanceStatus, 'present'>, { code: string; name: string; score: number; basis: string }> = {
      excused: findCategory(['co phep'], 'L09', 'Nghỉ học có phép', 0.5),
      unexcused: findCategory(['khong phep', 'tu do'], 'L03', 'Nghỉ học không phép', 3),
      late: findCategory(['di hoc muon', 'di muon'], 'L01', 'Đi học muộn', 1),
      truant: findCategory(['tron tiet', 'bo tiet'], 'L03', 'Trốn tiết', 3),
    };

    const payloads: Array<{
      date: string;
      month: number;
      weekNumber: number;
      studentId: string;
      studentCode: string;
      studentName: string;
      behaviorCode: string;
      behaviorDescription: string;
      type: 'deduct';
      scorePerUnit: number;
      count: number;
      periodOrTime: string;
      reporter: string;
      basisOrRegulation: string;
      note: string;
    }> = [];
    let skippedDuplicates = 0;

    activeStudents.forEach((student) => {
      const rec = currentSession?.records[student.id];
      const st = rec?.status || 'present';
      if (st === 'present') return;
      const cfg = statusConfig[st];
      const candidate = {
        studentId: student.id,
        date: selectedDate,
        behaviorCode: cfg.code,
        behaviorDescription: cfg.name,
        type: 'deduct' as const,
        periodOrTime: periodLabel,
      };
      if (disciplineLogs.some((l) => sameLogEntry(l, candidate))) {
        skippedDuplicates++;
        return;
      }
      payloads.push({
        date: selectedDate,
        month,
        weekNumber,
        studentId: student.id,
        studentCode: student.studentCode,
        studentName: student.fullName,
        behaviorCode: cfg.code,
        behaviorDescription: cfg.name,
        type: 'deduct',
        scorePerUnit: cfg.score,
        count: 1,
        periodOrTime: periodLabel,
        reporter: teacherName,
        basisOrRegulation: cfg.basis,
        note: rec?.note?.trim() || 'Đồng bộ từ điểm danh GVCN',
      });
    });

    // Luôn lưu dữ liệu điểm danh trên máy trước
    saveDeviceSubjectAttendance(localStorage, teacherId, book);
    setHasChanges(false);

    if (payloads.length === 0) {
      setMessage(
        skippedDuplicates > 0
          ? `✓ Tất cả ${skippedDuplicates} học sinh vắng/muộn trong ${periodLabel} đã có trong Sổ Nề Nếp (không ghi trùng).`
          : `✓ Đã lưu điểm danh ${periodLabel}. Không có học sinh nào vắng/muộn cần ghi sang Sổ Nề Nếp.`
      );
      return;
    }

    try {
      setIsSyncingConduct(true);
      await addBulkDisciplineLogs(payloads);
      setMessage(
        `✓ Đã lưu điểm danh và ghi ${payloads.length} bản ghi chuyên cần vào Sổ Nề Nếp (Tuần ${weekNumber})${
          skippedDuplicates > 0 ? ` • bỏ qua ${skippedDuplicates} bản ghi đã tồn tại` : ''
        }.`
      );
    } catch (err: any) {
      setMessage(`⚠️ Lỗi khi ghi vào Sổ Nề Nếp: ${err?.message || String(err)}`);
    } finally {
      setIsSyncingConduct(false);
    }
  };

  // Save changes to device storage immediately
  const handleSave = () => {
    saveDeviceSubjectAttendance(localStorage, teacherId, book);
    setHasChanges(false);
    const nowStr = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setAutoSavedTime(nowStr);
    setMessage('✓ Đã lưu dữ liệu điểm danh trên thiết bị này thành công.');
  };

  // Export to Excel
  const handleExportExcel = () => {
    try {
      exportSubjectAttendanceToExcel({
        book,
        students: sortedActiveStudents,
        className: classConfig.className,
        teacherName,
      });
      setMessage('✓ Đã xuất file Excel điểm danh chuyên cần thành công.');
    } catch (err) {
      alert(`Lỗi khi xuất file Excel: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  // Sao chép báo cáo tiết dạy nhanh (dành cho Zalo GVCN / Sổ đầu bài)
  const handleCopySessionReport = () => {
    const absentList: { stt: number; name: string; status: AttendanceStatus; note?: string }[] = [];

    sortedActiveStudents.forEach((student, idx) => {
      const rec = currentSession?.records[student.id];
      const st = rec?.status || 'present';
      if (st !== 'present') {
        absentList.push({
          stt: idx + 1,
          name: student.fullName,
          status: st,
          note: rec?.note,
        });
      }
    });

    const formattedDate = selectedDate.split('-').reverse().join('/');
    const pInfo = PERIOD_INFO[selectedPeriod];

    const lines = [
      `📋 BÁO CÁO ĐIỂM DANH TIẾT HỌC`,
      `• Lớp: ${classConfig.className || '10A8'} | Môn: ${subjectName}`,
      `• Tiết dạy: ${pInfo?.label || `Tiết ${selectedPeriod}`} (${pInfo?.time || ''}) - Ngày ${formattedDate}`,
      `• GV bộ môn: ${teacherName}`,
      `• Sĩ số: ${sessionStats.present}/${sessionStats.total} HS có mặt (Vắng: ${sessionStats.absentTotal}, Muộn: ${sessionStats.late})`,
    ];

    if (absentList.length > 0) {
      lines.push(`\n📝 DANH SÁCH VẮNG / NGHỈ:`);
      absentList.forEach(item => {
        const statusLabel = ATTENDANCE_STATUSES[item.status].label;
        const noteStr = item.note ? ` - Lý do: ${item.note}` : '';
        lines.push(`  + STT ${item.stt}: ${item.name} (${statusLabel})${noteStr}`);
      });
    } else {
      lines.push(`\n✅ 100% Học sinh có mặt đầy đủ, đúng giờ.`);
    }

    if (lessonTitle.trim()) {
      lines.push(`\n📖 Nội dung bài dạy: ${lessonTitle.trim()}`);
    }

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedReport(true);
    setMessage('✓ Đã sao chép báo cáo tiết học vào bộ nhớ tạm! Sẵn sàng dán vào Zalo hoặc Sổ đầu bài.');
    setTimeout(() => setCopiedReport(false), 2500);
  };

  // Current session statistics
  const sessionStats = useMemo(() => {
    let present = 0;
    let excused = 0;
    let unexcused = 0;
    let late = 0;
    let truant = 0;

    activeStudents.forEach(s => {
      const rec = currentSession?.records[s.id];
      const status: AttendanceStatus = rec?.status || 'present';
      if (status === 'present') present++;
      else if (status === 'excused') excused++;
      else if (status === 'unexcused') unexcused++;
      else if (status === 'late') late++;
      else if (status === 'truant') truant++;
    });

    return {
      total: activeStudents.length,
      present,
      excused,
      unexcused,
      late,
      truant,
      absentTotal: excused + unexcused + truant,
    };
  }, [activeStudents, currentSession]);

  // Filter students by query and status filter (preserving sort order)
  const filteredStudents = useMemo(() => {
    let result = sortedActiveStudents;

    // Filter by query (hỗ trợ tìm không dấu tiếng Việt)
    const q = removeVietnameseAccents(searchQuery.trim());
    if (q) {
      result = result.filter(
        s =>
          removeVietnameseAccents(s.fullName).includes(q) ||
          s.studentCode.toLowerCase().includes(q)
      );
    }

    // Filter by status tab
    if (statusFilter === 'absent_or_late') {
      result = result.filter(s => {
        const st = currentSession?.records[s.id]?.status || 'present';
        return st !== 'present';
      });
    } else if (statusFilter === 'present') {
      result = result.filter(s => {
        const st = currentSession?.records[s.id]?.status || 'present';
        return st === 'present';
      });
    }

    return result;
  }, [sortedActiveStudents, searchQuery, statusFilter, currentSession]);

  if (rosterError) {
    return <div role="alert" className="p-6 text-rose-700 bg-rose-50 rounded-xl">{rosterError}</div>;
  }

  if (!rosterReady) {
    return (
      <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
        <Clock className="h-6 w-6 animate-spin text-purple-600" />
        <p className="font-semibold text-sm">Đang tải danh sách học sinh lớp {classConfig.className}...</p>
      </div>
    );
  }

  const totalSessionsCount = Object.keys(book.sessions).length;
  const currentPeriodInfo = PERIOD_INFO[selectedPeriod];

  return (
    <section className="space-y-4">
      {/* Thanh chuyển tab con GVCN: Điểm danh ↔ Báo cáo chuyên cần */}
      {isHomeroomMode && onNavigateTab && (
        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold gap-1">
          <button
            type="button"
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            <span>Điểm danh hàng ngày</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('attendance-report')}
            className="px-3.5 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Báo cáo chuyên cần & nghỉ học</span>
          </button>
        </div>
      )}

      {/* ── Page Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/25">
            <CalendarCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                {isHomeroomMode ? 'Điểm danh lớp chủ nhiệm' : `Điểm danh bộ môn ${subjectName}`}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                Lớp {classConfig.className}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>Năm học {classConfig.schoolYear}</span>
              <span>·</span>
              <span>GV: <strong>{teacherName}</strong></span>
              <span>·</span>
              <span>Đã lưu <strong>{totalSessionsCount}</strong> tiết học</span>
              {autoSavedTime && (
                <>
                  <span>·</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Đã tự động lưu ({autoSavedTime})
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Action Buttons Top */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Nút đồng bộ sang Sổ Nề Nếp (chế độ GVCN) */}
          {isHomeroomMode && (
            <button
              type="button"
              disabled={isSyncingConduct}
              onClick={handleSyncToConductLog}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-sm transition active:scale-95 cursor-pointer"
              title="Lưu điểm danh và tự động ghi học sinh vắng/muộn/trốn tiết vào Sổ Nề Nếp (trừ điểm chuyên cần)"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isSyncingConduct ? 'Đang ghi...' : 'Ghi vào Sổ Nề Nếp'}</span>
            </button>
          )}

          {/* Nút sao chép báo cáo tiết học */}
          <button
            type="button"
            onClick={handleCopySessionReport}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer shadow-sm ${
              copiedReport
                ? 'bg-emerald-700 text-white ring-2 ring-emerald-400'
                : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
            }`}
            title="Sao chép báo cáo sĩ số & học sinh vắng để dán vào Zalo hoặc Sổ đầu bài"
          >
            {copiedReport ? <Check className="h-4 w-4 text-white" /> : <Copy className="h-4 w-4 text-emerald-600" />}
            <span>{copiedReport ? 'Đã sao chép!' : 'Sao chép báo cáo'}</span>
          </button>

          {/* Nút Xuất Excel */}
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition active:scale-95 cursor-pointer"
            title="Xuất bảng điểm danh chuyên cần ra file Excel"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span className="hidden sm:inline">Xuất Excel</span>
          </button>

          {/* Nút Lưu thủ công */}
          <button
            type="button"
            onClick={handleSave}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-md transition active:scale-95 cursor-pointer ${
              hasChanges
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-500/25 animate-pulse'
                : 'bg-slate-700 hover:bg-slate-800'
            }`}
          >
            <Save className="h-4 w-4" />
            <span>{hasChanges ? 'Lưu điểm danh' : 'Đã lưu'}</span>
          </button>
        </div>
      </div>

      {message && (
        <div role="status" className="p-3 text-sm rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 flex items-center justify-between animate-in fade-in">
          <span className="font-medium">{message}</span>
          <button type="button" onClick={() => setMessage('')} className="text-xs font-bold underline text-emerald-700 cursor-pointer">Đóng</button>
        </div>
      )}

      {/* ── Mode Switcher: Theo Tiết vs Bảng Cả Kỳ ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setViewTab('session')}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition flex items-center gap-2 cursor-pointer ${
            viewTab === 'session'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Calendar className="h-4 w-4" />
          <span>Điểm danh theo tiết dạy</span>
        </button>

        <button
          type="button"
          onClick={() => setViewTab('overview')}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition flex items-center gap-2 cursor-pointer ${
            viewTab === 'overview'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Sổ theo dõi cả kỳ & Cảnh báo cấm thi</span>
        </button>
      </div>

      {/* ── VIEW 1: ĐIỂM DANH THEO TIẾT DẠY (TỐI ƯU CỰC KỲ THUẬN TIỆN) ── */}
      {viewTab === 'session' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
            {/* Hàng 1: Bộ chọn Ngày thông minh + Tiết học + Nội dung bài dạy */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Ngày dạy với nút Lùi/Tiến/Hôm nay */}
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => handleShiftDate(-1)}
                  className="p-1 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                  title="Ngày trước"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <input
                  id="attendance-date"
                  type="date"
                  value={selectedDate}
                  onChange={e => setSelectedDate(e.target.value)}
                  className="bg-transparent border-0 text-xs font-bold px-1 text-slate-800 dark:text-slate-100 focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => handleShiftDate(1)}
                  className="p-1 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                  title="Ngày sau"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleSetToday}
                  className="px-2 py-0.5 rounded-lg text-3xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer"
                  title="Trở về ngày hôm nay"
                >
                  Hôm nay
                </button>
              </div>

              {/* Ô nhập nội dung bài dạy */}
              <div className="flex-1 min-w-[220px]">
                <input
                  type="text"
                  placeholder="Nội dung bài dạy (VD: Bài 4: Phương trình bậc hai)..."
                  value={lessonTitle}
                  onChange={e => {
                    setLessonTitle(e.target.value);
                    setHasChanges(true);
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs sm:text-sm font-medium"
                />
              </div>

              {/* Các nút hành động nhanh */}
              <div className="flex items-center gap-2">
                {/* Nút Tất cả có mặt */}
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  title="Đánh dấu tất cả học sinh trong lớp là có mặt"
                >
                  <UserCheck className="h-4 w-4" />
                  <span>Tất cả có mặt</span>
                </button>

                {/* Nút Báo vắng nhanh theo STT */}
                <button
                  type="button"
                  onClick={() => setShowQuickAbsentPanel(!showQuickAbsentPanel)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer flex items-center gap-1.5 whitespace-nowrap border ${
                    showQuickAbsentPanel
                      ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                      : 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                  }`}
                  title="Gõ nhanh số thứ tự các học sinh vắng (tiết kiệm thời gian)"
                >
                  <Zap className="h-3.5 w-3.5 fill-current" />
                  <span>Báo vắng theo STT</span>
                </button>
              </div>
            </div>

            {/* Hàng 2: THANH CHỌN TIẾT HỌC NHANH 1 CHẠM (1 - 10) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 border-t border-slate-100 dark:border-slate-800/80">
              <span className="text-3xs font-extrabold uppercase text-slate-400 shrink-0">
                Tiết học:
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-3xs font-bold text-slate-500 mr-1 hidden sm:inline">Sáng:</span>
                {[1, 2, 3, 4, 5].map(p => {
                  const isSelected = selectedPeriod === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setSelectedPeriod(p)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer shrink-0 ${
                        isSelected
                          ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                      title={`${PERIOD_INFO[p].label} (${PERIOD_INFO[p].time})`}
                    >
                      T{p}
                    </button>
                  );
                })}
              </div>

              <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 shrink-0 mx-1" />

              <div className="flex items-center gap-1 shrink-0">
                <span className="text-3xs font-bold text-slate-500 mr-1 hidden sm:inline">Chiều:</span>
                {[6, 7, 8, 9, 10].map(p => {
                  const isSelected = selectedPeriod === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setSelectedPeriod(p)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer shrink-0 ${
                        isSelected
                          ? 'bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-300'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                      title={`${PERIOD_INFO[p].label} (${PERIOD_INFO[p].time})`}
                    >
                      T{p}
                    </button>
                  );
                })}
              </div>

              <span className="text-3xs text-slate-400 ml-2 hidden lg:inline">
                Đang chọn: <strong>{currentPeriodInfo?.label}</strong> ({currentPeriodInfo?.time})
              </span>
            </div>

            {/* BẢNG BÁO VẮNG NHANH THEO STT (DRAWER KHI MỞ) */}
            {showQuickAbsentPanel && (
              <div className="p-3 bg-amber-50/90 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800 text-xs space-y-2 animate-in fade-in duration-150">
                <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-200">
                  <div className="flex items-center gap-1.5">
                    <Zap className="h-4 w-4 text-amber-600" />
                    <span>⚡ Báo vắng nhanh theo số thứ tự (Tiết kiệm 90% thời gian điểm danh)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQuickAbsentPanel(false)}
                    className="text-amber-700 hover:underline cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[200px]">
                    <input
                      type="text"
                      placeholder="Nhập STT học sinh vắng, cách nhau bởi dấu phẩy (VD: 3, 12, 25)..."
                      value={quickAbsentInput}
                      onChange={e => setQuickAbsentInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleApplyQuickAbsent();
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white"
                      autoFocus
                    />
                  </div>

                  {/* Trạng thái áp dụng */}
                  <div className="flex items-center gap-1">
                    {(['excused', 'unexcused', 'late', 'truant'] as AttendanceStatus[]).map(st => {
                      const isSel = quickAbsentStatus === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setQuickAbsentStatus(st)}
                          className={`px-2.5 py-1 rounded-lg text-3xs font-extrabold transition cursor-pointer ${
                            isSel
                              ? ATTENDANCE_STATUSES[st].buttonClass + ' shadow-xs ring-1 ring-white'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {ATTENDANCE_STATUSES[st].short} - {ATTENDANCE_STATUSES[st].label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleApplyQuickAbsent}
                    className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                  >
                    Áp dụng
                  </button>
                </div>

                <p className="text-3xs text-amber-700/80 dark:text-amber-400">
                  Mẹo: Khi lớp trưởng báo danh (VD: "Vắng số 5, số 18"), thầy cô chỉ cần gõ <strong>5, 18</strong> rồi nhấn <strong>Áp dụng</strong>. Toàn bộ các học sinh còn lại sẽ tự động được giữ là Có mặt!
                </p>
              </div>
            )}

            {/* Session Summary Badges & Quick View Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs font-bold">
              {/* Badges tổng số */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-500">Sĩ số: <strong>{sessionStats.total}</strong> HS</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  Có mặt: {sessionStats.present}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  Phép (P): {sessionStats.excused}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                  Không phép (KP): {sessionStats.unexcused}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                  Muộn (M): {sessionStats.late}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-red-200 text-red-900 dark:bg-red-950/90 dark:text-red-300 border border-red-400 dark:border-red-800">
                  Bỏ tiết (BT): {sessionStats.truant}
                </span>
              </div>

              {/* Lọc nhanh danh sách */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 text-3xs">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    statusFilter === 'all'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Tất cả ({activeStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('absent_or_late')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    statusFilter === 'absent_or_late'
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50'
                  }`}
                  title="Chỉ hiển thị các em học sinh vắng hoặc đi muộn để rà soát"
                >
                  Vắng/Muộn ({sessionStats.absentTotal + sessionStats.late})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('present')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    statusFilter === 'present'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50'
                  }`}
                >
                  Có mặt ({sessionStats.present})
                </button>
              </div>
            </div>
          </div>

          {/* Search Box & Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm theo tên học sinh hoặc mã HS..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm shadow-2xs font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-0.5 inline-flex items-center gap-1">
                <ArrowUpDown className="h-3.5 w-3.5" />
                Xếp danh sách:
              </span>
              <button
                type="button"
                onClick={() => {
                  if (sortField === 'name') {
                    handleSortChange('name', sortDirection === 'asc' ? 'desc' : 'asc');
                  } else {
                    handleSortChange('name', 'asc');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition active:scale-95 cursor-pointer ${
                  sortField === 'name'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-300 shadow-2xs ring-1 ring-emerald-300 dark:ring-emerald-700'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                title="Xếp theo Họ và Tên chuẩn bảng chữ cái tiếng Việt (ưu tiên Tên chính)"
              >
                {sortField === 'name' && sortDirection === 'desc' ? (
                  <ArrowUpAZ className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownAZ className="h-3.5 w-3.5" />
                )}
                <span>
                  Họ và tên {sortField === 'name' ? (sortDirection === 'asc' ? '(A → Z)' : '(Z → A)') : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (sortField === 'code') {
                    handleSortChange('code', sortDirection === 'asc' ? 'desc' : 'asc');
                  } else {
                    handleSortChange('code', 'asc');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition active:scale-95 cursor-pointer ${
                  sortField === 'code'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-300 shadow-2xs ring-1 ring-emerald-300 dark:ring-emerald-700'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                title="Xếp theo Mã học sinh"
              >
                {sortField === 'code' && sortDirection === 'desc' ? (
                  <ArrowUp10 className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDown01 className="h-3.5 w-3.5" />
                )}
                <span>
                  Mã HS {sortField === 'code' ? (sortDirection === 'asc' ? '(Tăng)' : '(Giảm)') : ''}
                </span>
              </button>

              {sortField !== 'default' && (
                <button
                  type="button"
                  onClick={() => handleSortChange('default', 'asc')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition cursor-pointer"
                  title="Trở về thứ tự gốc ban đầu"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Mặc định</span>
                </button>
              )}
            </div>
          </div>

          {/* Student Attendance Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-10 font-bold">
                <tr>
                  <th className="p-3 w-12 text-center">STT</th>
                  <th
                    className="p-3 w-28 cursor-pointer select-none hover:text-emerald-700 dark:hover:text-emerald-400 transition"
                    onClick={() => handleHeaderSort('code')}
                    title="Bấm để xếp theo Mã HS"
                  >
                    <span className="inline-flex items-center gap-1">
                      Mã HS
                      {sortField === 'code' ? (
                        sortDirection === 'asc' ? <ArrowDown01 className="h-3.5 w-3.5 text-emerald-600" /> : <ArrowUp10 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      )}
                    </span>
                  </th>
                  <th
                    className="p-3 min-w-[180px] cursor-pointer select-none hover:text-emerald-700 dark:hover:text-emerald-400 transition"
                    onClick={() => handleHeaderSort('name')}
                    title="Bấm để xếp theo Họ và tên (A → Z)"
                  >
                    <span className="inline-flex items-center gap-1">
                      Họ và tên
                      {sortField === 'name' ? (
                        sortDirection === 'asc' ? <ArrowDownAZ className="h-3.5 w-3.5 text-emerald-600" /> : <ArrowUpAZ className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      )}
                    </span>
                  </th>
                  <th className="p-3 text-center min-w-[340px]">
                    Trạng thái ({currentPeriodInfo?.label || `Tiết ${selectedPeriod}`})
                  </th>
                  <th className="p-3 min-w-[200px]">Ghi chú / Lý do vắng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400 text-xs">
                      Không tìm thấy học sinh nào phù hợp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student) => {
                    // STT chuẩn theo danh sách đã sắp xếp của lớp
                    const originalIndex = sortedActiveStudents.findIndex(s => s.id === student.id) + 1;
                    const rec = currentSession?.records[student.id];
                    const currentStatus: AttendanceStatus = rec?.status || 'present';

                    return (
                      <tr
                        key={student.id}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition ${
                          currentStatus === 'unexcused' || currentStatus === 'truant'
                            ? 'bg-rose-50/50 dark:bg-rose-950/20'
                            : currentStatus === 'excused'
                            ? 'bg-amber-50/50 dark:bg-amber-950/20'
                            : currentStatus === 'late'
                            ? 'bg-purple-50/50 dark:bg-purple-950/20'
                            : ''
                        }`}
                      >
                        {/* STT */}
                        <td className="p-3 text-center text-slate-500 font-mono text-xs font-bold">
                          {originalIndex}
                        </td>

                        {/* Mã HS */}
                        <td className="p-3 font-mono text-xs font-bold text-slate-600 dark:text-slate-400">
                          {student.studentCode || '—'}
                        </td>

                        {/* Tên HS */}
                        <td className="p-3 font-semibold text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-1.5">
                            <span>{student.fullName}</span>
                            {currentStatus !== 'present' && (
                              <span
                                className={`text-3xs px-1.5 py-0.2 rounded-md font-extrabold uppercase ${
                                  ATTENDANCE_STATUSES[currentStatus].badgeClass
                                }`}
                              >
                                {ATTENDANCE_STATUSES[currentStatus].short}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Bảng nút trạng thái 1 chạm */}
                        <td className="p-3">
                          <div className="flex items-center justify-center gap-1 flex-wrap">
                            {(Object.keys(ATTENDANCE_STATUSES) as AttendanceStatus[]).map(st => {
                              const info = ATTENDANCE_STATUSES[st];
                              const isSelected = currentStatus === st;

                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, st)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                    isSelected
                                      ? `${info.buttonClass} shadow-xs scale-105 ring-1 ring-black/20 dark:ring-white/30`
                                      : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                  title={`${info.label} (${info.short})`}
                                >
                                  {info.short} - {info.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>

                        {/* Ô ghi chú kèm gợi ý nhanh */}
                        <td className="p-3 space-y-1">
                          <input
                            type="text"
                            placeholder="Lý do..."
                            value={rec?.note || ''}
                            onChange={e => handleNoteChange(student.id, e.target.value)}
                            className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 font-medium"
                          />
                          {/* Gợi ý lý do 1 chạm khi vắng */}
                          {currentStatus !== 'present' && !rec?.note && (
                            <div className="flex items-center gap-1 flex-wrap">
                              {NOTE_PRESETS.slice(0, 4).map(preset => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => handleNoteChange(student.id, preset)}
                                  className="text-3xs px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                                >
                                  +{preset}
                                </button>
                              ))}
                            </div>
                          )}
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

      {/* ── VIEW 2: TỔNG HỢP CẢ KỲ & CẢNH BÁO CẤM THI ── */}
      {viewTab === 'overview' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs sm:text-sm flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div>
              <p className="font-bold">Quy chuẩn chuyên cần bộ môn:</p>
              <p className="mt-0.5">
                Học sinh nghỉ quá <strong>20% tổng số tiết</strong> của môn học sẽ bị đưa vào danh sách cảnh báo và có thể bị cấm thi theo quy chế đào tạo hiện hành.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                <tr>
                  <th className="p-3 w-12 text-center">STT</th>
                  <th
                    className="p-3 w-28 cursor-pointer select-none hover:text-emerald-700 dark:hover:text-emerald-400 transition"
                    onClick={() => handleHeaderSort('code')}
                    title="Bấm để xếp theo Mã HS"
                  >
                    <span className="inline-flex items-center gap-1">
                      Mã HS
                      {sortField === 'code' ? (
                        sortDirection === 'asc' ? <ArrowDown01 className="h-3.5 w-3.5 text-emerald-600" /> : <ArrowUp10 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      )}
                    </span>
                  </th>
                  <th
                    className="p-3 min-w-[180px] cursor-pointer select-none hover:text-emerald-700 dark:hover:text-emerald-400 transition"
                    onClick={() => handleHeaderSort('name')}
                    title="Bấm để xếp theo Họ và tên (A → Z)"
                  >
                    <span className="inline-flex items-center gap-1">
                      Họ và tên
                      {sortField === 'name' ? (
                        sortDirection === 'asc' ? <ArrowDownAZ className="h-3.5 w-3.5 text-emerald-600" /> : <ArrowUpAZ className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-400" />
                      )}
                    </span>
                  </th>
                  <th className="p-3 text-center">Tổng tiết</th>
                  <th className="p-3 text-center text-emerald-700">Có mặt</th>
                  <th className="p-3 text-center text-amber-700">Nghỉ phép</th>
                  <th className="p-3 text-center text-rose-700">Không phép</th>
                  <th className="p-3 text-center text-purple-700">Đi muộn</th>
                  <th className="p-3 text-center text-red-700">Bỏ tiết</th>
                  <th className="p-3 text-center font-bold">Tổng vắng</th>
                  <th className="p-3 text-center font-bold">Tỉ lệ vắng</th>
                  <th className="p-3 text-center">Tình trạng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedActiveStudents.map((student, idx) => {
                  const stats = calculateStudentAttendanceStats(book, student.id);

                  return (
                    <tr
                      key={student.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition ${
                        stats.isBannedWarning ? 'bg-red-50/60 dark:bg-red-950/20' : ''
                      }`}
                    >
                      <td className="p-3 text-center text-slate-500 font-mono text-xs font-bold">{idx + 1}</td>
                      <td className="p-3 font-mono text-xs font-bold text-slate-600 dark:text-slate-400">
                        {student.studentCode || '—'}
                      </td>
                      <td className="p-3 font-semibold text-slate-900 dark:text-slate-100">
                        {student.fullName}
                      </td>
                      <td className="p-3 text-center font-mono font-medium">{stats.totalSessionsHeld}</td>
                      <td className="p-3 text-center font-mono font-bold text-emerald-600">{stats.presentCount}</td>
                      <td className="p-3 text-center font-mono text-amber-600">{stats.excusedCount || '—'}</td>
                      <td className="p-3 text-center font-mono text-rose-600">{stats.unexcusedCount || '—'}</td>
                      <td className="p-3 text-center font-mono text-purple-600">{stats.lateCount || '—'}</td>
                      <td className="p-3 text-center font-mono text-red-600">{stats.truantCount || '—'}</td>
                      <td className="p-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                        {stats.totalAbsencePeriods || '—'}
                      </td>
                      <td className="p-3 text-center font-mono font-bold">
                        <span className={stats.absencePercent >= 20 ? 'text-red-600' : 'text-slate-600 dark:text-slate-300'}>
                          {stats.absencePercent}%
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        {stats.isBannedWarning ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-black bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300 border border-red-300 dark:border-red-800 inline-flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            <span>CẤM THI</span>
                          </span>
                        ) : (
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                            Bình thường
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
