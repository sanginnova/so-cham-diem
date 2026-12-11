import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Check,
  Search,
  Users,
  User,
  AlertTriangle,
  AlertCircle,
  Lock,
  PlusCircle,
  Clock,
  Sparkles,
  ShieldAlert,
  CheckCircle2,
  Calendar,
  Layers,
  ChevronRight,
  ClipboardPaste,
  FileSpreadsheet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BehaviorCategory, Student, BehaviorType } from '../../types';
import { formatVietnameseDate, removeVietnameseAccents } from '../../lib/utils';
import { localDateString } from '../../lib/logValidation';
import { targetDateForMovedWeek, weekQuickDays } from '../../lib/weeklyPeriod';
import { getBehaviorSuggestions } from '../../lib/behaviorSuggestions';
import { sameLogEntry } from '../../lib/scoreBreakdown';
import { matchStudentsFromBulkText } from '../../lib/bulkStudentMatcher';
import {
  MORNING_PERIODS,
  AFTERNOON_PERIODS,
  OTHER_PERIODS,
} from '../../lib/schoolPeriods';

interface DailyLogModalV2Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
  initialStudentId?: string;
  initialWeek?: number;
}

export interface SelectedBehaviorItem {
  id: string; // `${category.id}:::${name}`
  category: Partial<BehaviorCategory> & Pick<BehaviorCategory, 'code' | 'name' | 'type' | 'defaultScore'>;
  name: string;
  score: number;
  count: number;
}

export const DailyLogModalV2: React.FC<DailyLogModalV2Props> = ({
  isOpen,
  onClose,
  onSuccessToast,
  initialStudentId,
  initialWeek,
}) => {
  const {
    students,
    disciplineLogs,
    behaviorCategories,
    classConfig,
    activeAccount,
    userRole,
    isPeriodLocked,
    addDisciplineLog,
    addBulkDisciplineLogs,
    getWeeklySummary,
  } = useApp();

  const isMonitor = activeAccount?.role === 'monitor' || userRole === 'monitor';
  const canAddViolations = isMonitor ? (activeAccount?.permissions?.canAddViolations ?? true) : true;
  const canAddBonuses = isMonitor ? (activeAccount?.permissions?.canAddBonuses ?? true) : true;

  // Mode: Single vs Bulk (Mặc định chọn chế độ Nhiều Học Sinh / Bulk)
  const [logMode, setLogMode] = useState<'single' | 'bulk'>(() => (initialStudentId ? 'single' : 'bulk'));

  // Form State
  const [eventDate, setEventDate] = useState<string>(
    () => {
      const today = localDateString();
      const week = classConfig.weeks.find(item => item.weekNumber === initialWeek);
      return week && (today < week.startDate || today > week.endDate) ? week.startDate : today;
    }
  );
  const [selectedWeek, setSelectedWeek] = useState<number>(() => {
    if (initialWeek !== undefined) return initialWeek;
    const today = localDateString();
    const matched = classConfig.weeks.find((w) => w.startDate <= today && today <= w.endDate);
    return matched?.weekNumber ?? 1;
  });
  const [lessonPeriod, setLessonPeriod] = useState<string>('Tiết 1');
  const [reporter, setReporter] = useState<string>(() => {
    if (activeAccount?.role === 'monitor') {
      return `Lớp trưởng ${activeAccount.displayName}`;
    }
    return classConfig.homeroomTeacher || 'GVCN';
  });
  const [note, setNote] = useState<string>('');
  const [keepContextOpen, setKeepContextOpen] = useState<boolean>(true);

  // Student selection
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [selectedSingleStudent, setSelectedSingleStudent] = useState<Student | null>(() => students.find(student => student.id === initialStudentId) || null);
  const [selectedBulkStudentIds, setSelectedBulkStudentIds] = useState<string[]>([]);

  // Bulk paste from Excel / Clipboard states
  const [showPastePanel, setShowPastePanel] = useState<boolean>(false);
  const [pasteBoxText, setPasteBoxText] = useState<string>('');
  const [bulkPasteNotice, setBulkPasteNotice] = useState<{
    type: 'success' | 'partial' | 'warning';
    message: string;
    unmatched: string[];
  } | null>(null);

  // Category & Multi-behavior selection
  const [categoryType, setCategoryType] = useState<BehaviorType>(() => {
    if (isMonitor && !canAddViolations && canAddBonuses) return 'bonus';
    return 'deduct';
  });
  const [categoryGroupFilter, setCategoryGroupFilter] = useState<string>('all');
  const [behaviorSearch, setBehaviorSearch] = useState('');
  
  // Selected behaviors list (hỗ trợ chọn nhiều lỗi / nhiều việc tốt cùng lúc)
  const [selectedBehaviors, setSelectedBehaviors] = useState<SelectedBehaviorItem[]>([]);
  const [customDescription, setCustomDescription] = useState<string>('');
  const [customScore, setCustomScore] = useState<number>(1);
  const [count, setCount] = useState<number>(1);

  // Bulk Confirmation Dialog
  const [showBulkConfirm, setShowBulkConfirm] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialWeek !== undefined) {
      setSelectedWeek(initialWeek);
      const w = classConfig.weeks.find((item) => item.weekNumber === initialWeek);
      if (w) {
        const today = localDateString();
        setEventDate(today >= w.startDate && today <= w.endDate ? today : w.startDate);
      }
    } else {
      const week = classConfig.weeks.find((item) => item.startDate <= eventDate && eventDate <= item.endDate);
      if (week) setSelectedWeek(week.weekNumber);
    }
    if (initialStudentId) {
      setLogMode('single');
      const student = students.find((s) => s.id === initialStudentId);
      if (student) setSelectedSingleStudent(student);
    } else {
      setLogMode('bulk');
    }
  }, [isOpen, initialWeek, initialStudentId, classConfig.weeks, students]);

  // Live catalog updates for selectedBehaviors
  useEffect(() => {
    if (selectedBehaviors.length === 0) return;
    setSelectedBehaviors((prev) =>
      prev.flatMap((item) => {
        if (item.category.id === 'custom' || item.category.id?.startsWith('builtin_')) return [item];
        const latest = behaviorCategories.find((c) => c.id === item.category.id && c.isActive);
        if (!latest) return [];
        return [{ ...item, category: latest }];
      })
    );
  }, [behaviorCategories, selectedBehaviors.length]);

  // Check period lock
  const isLocked = isPeriodLocked('week', selectedWeek);

  const activeWeekObj = useMemo(
    () => classConfig.weeks.find((w) => w.weekNumber === selectedWeek) || null,
    [classConfig.weeks, selectedWeek]
  );

  const quickWeekdays = useMemo(
    () => weekQuickDays(activeWeekObj, eventDate, 5),
    [activeWeekObj, eventDate]
  );

  const todayStr = localDateString();

  // Filter students based on search (chỉ áp dụng học sinh đang học)
  const filteredStudents = useMemo(() => {
    const active = students.filter((s) => s.status === 'active');
    if (!studentSearch.trim()) return active;
    const q = removeVietnameseAccents(studentSearch.toLowerCase());
    return active.filter((s) => {
      const name = removeVietnameseAccents(s.fullName.toLowerCase());
      const code = s.studentCode.toLowerCase();
      return name.includes(q) || code.includes(q);
    });
  }, [students, studentSearch]);

  // Map điểm nề nếp hiện có trong tuần cho từng học sinh để hiển thị cạnh tên
  const studentWeeklyScoresMap = useMemo(() => {
    const map = new Map<string, number>();
    try {
      if (typeof getWeeklySummary === 'function') {
        const summary = getWeeklySummary(selectedWeek);
        summary.forEach((item) => {
          map.set(item.studentId, item.finalScore);
        });
      }
    } catch (err) {
      console.error('Lỗi khi tính điểm tuần trong DailyLogModalV2:', err);
    }
    return map;
  }, [getWeeklySummary, selectedWeek, disciplineLogs]);

  // Categories filtered
  const filteredCategories = useMemo(() => {
    return behaviorCategories.filter((c) => {
      if (!c.isActive) return false;
      if (c.type !== categoryType) return false;
      if (categoryGroupFilter !== 'all' && c.group !== categoryGroupFilter) return false;
      return true;
    });
  }, [behaviorCategories, categoryType, categoryGroupFilter]);
  const behaviorSuggestions = useMemo(() => getBehaviorSuggestions(filteredCategories, behaviorSearch), [filteredCategories, behaviorSearch]);
  const recentSuggestions = useMemo(() => {
    const names = [...disciplineLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter(l => l.type === categoryType).map(l => l.behaviorDescription);
    return [...new Set(names)].flatMap(name => behaviorSuggestions.filter(s => s.name === name)).slice(0, 6);
  }, [disciplineLogs, categoryType, behaviorSuggestions]);
  // Items to save including selectedBehaviors and any unadded customDescription
  const allBehaviorsToSave = useMemo(() => {
    const list = [...selectedBehaviors];
    if (list.length === 0 && customDescription.trim()) {
      list.push({
        id: 'custom_single',
        category: {
          id: 'custom',
          code: categoryType === 'deduct' ? 'KHT' : 'BONUS_CUSTOM',
          name: customDescription.trim(),
          type: categoryType,
          defaultScore: Number(customScore) || 1,
          isActive: true,
        },
        name: customDescription.trim(),
        score: Number(customScore) || 1,
        count: Number(count) || 1,
      });
    }
    return list;
  }, [selectedBehaviors, customDescription, categoryType, customScore, count]);

  const totalSelectedPoints = useMemo(() => {
    const sum = allBehaviorsToSave.reduce((acc, item) => acc + item.score * item.count, 0);
    return Math.round(sum * 100) / 100;
  }, [allBehaviorsToSave]);

  const totalBehaviorsCount = useMemo(() => {
    return allBehaviorsToSave.length;
  }, [allBehaviorsToSave]);

  const duplicateStudents = useMemo(() => {
    if (allBehaviorsToSave.length === 0) return [];
    const targetStudentIds =
      logMode === 'single'
        ? selectedSingleStudent
          ? [selectedSingleStudent.id]
          : []
        : selectedBulkStudentIds;

    if (targetStudentIds.length === 0) return [];

    return disciplineLogs.filter(
      (l) =>
        targetStudentIds.includes(l.studentId) &&
        l.date === eventDate &&
        l.type === categoryType &&
        l.periodOrTime === lessonPeriod &&
        allBehaviorsToSave.some((b) =>
          sameLogEntry(l, {
            studentId: l.studentId,
            date: eventDate,
            behaviorCode: b.category.code,
            behaviorDescription: b.name,
            type: categoryType,
            periodOrTime: lessonPeriod,
          })
        )
    );
  }, [
    allBehaviorsToSave,
    logMode,
    selectedSingleStudent,
    selectedBulkStudentIds,
    disciplineLogs,
    eventDate,
    categoryType,
    lessonPeriod,
  ]);

  // Distinct groups for category tabs
  const categoryGroups = useMemo(() => {
    const set = new Set<string>();
    behaviorCategories
      .filter((c) => c.type === categoryType && c.group)
      .forEach((c) => set.add(c.group!));
    return Array.from(set);
  }, [behaviorCategories, categoryType]);

  // Handle single select student
  const handleSelectSingleStudent = (st: Student) => {
    setSelectedSingleStudent(st);
  };

  // Handle toggle student in bulk
  const handleToggleBulkStudent = (stId: string) => {
    setSelectedBulkStudentIds((prev) =>
      prev.includes(stId) ? prev.filter((id) => id !== stId) : [...prev, stId]
    );
  };

  // Select all filtered students in bulk
  const handleSelectAllFiltered = () => {
    const ids = filteredStudents.map((s) => s.id);
    setSelectedBulkStudentIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  // Clear bulk selection
  const handleClearBulkSelection = () => {
    setSelectedBulkStudentIds([]);
    setBulkPasteNotice(null);
  };

  // Live preview matching for paste panel
  const pastePreviewResult = useMemo(() => {
    if (!pasteBoxText.trim()) return null;
    return matchStudentsFromBulkText(pasteBoxText, students);
  }, [pasteBoxText, students]);

  // Apply students parsed from the paste textarea
  const handleApplyPasteFromBox = (mode: 'merge' | 'replace' = 'merge') => {
    if (!pastePreviewResult || pastePreviewResult.matchedIds.length === 0) return;
    setSelectedBulkStudentIds((prev) => {
      if (mode === 'replace') return pastePreviewResult.matchedIds;
      return Array.from(new Set([...prev, ...pastePreviewResult.matchedIds]));
    });

    const matchedCount = pastePreviewResult.matchedIds.length;
    const unmatchedCount = pastePreviewResult.unmatchedLines.length;

    if (unmatchedCount > 0) {
      setBulkPasteNotice({
        type: 'partial',
        message: `Đã chọn ${matchedCount} học sinh. Có ${unmatchedCount} dòng không khớp trong danh sách lớp.`,
        unmatched: pastePreviewResult.unmatchedLines,
      });
    } else {
      setBulkPasteNotice({
        type: 'success',
        message: `Đã chọn thành công toàn bộ ${matchedCount} học sinh từ dữ liệu Excel vừa dán!`,
        unmatched: [],
      });
    }

    setShowPastePanel(false);
    setPasteBoxText('');
    setStudentSearch('');
  };

  // Intercept direct Ctrl+V on the student search input
  const handleSearchPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (logMode !== 'bulk') return;
    const pastedText = e.clipboardData.getData('text');
    if (!pastedText) return;

    // Detect bulk/multi-line patterns (newlines, tabs, commas, etc.)
    if (
      pastedText.includes('\n') ||
      pastedText.includes('\r') ||
      (pastedText.includes('\t') && pastedText.length > 4) ||
      (pastedText.includes(',') && pastedText.split(',').length > 1) ||
      (pastedText.includes(';') && pastedText.split(';').length > 1)
    ) {
      e.preventDefault();
      const res = matchStudentsFromBulkText(pastedText, students);
      if (res.matchedIds.length === 0) {
        setBulkPasteNotice({
          type: 'warning',
          message: `Không tìm thấy học sinh nào phù hợp trong số ${res.totalParsedLines} dòng đã dán. Vui lòng kiểm tra lại họ tên hoặc mã HS.`,
          unmatched: res.unmatchedLines,
        });
        return;
      }

      setSelectedBulkStudentIds((prev) => Array.from(new Set([...prev, ...res.matchedIds])));
      setStudentSearch('');

      if (res.unmatchedLines.length > 0) {
        setBulkPasteNotice({
          type: 'partial',
          message: `Đã tự động chọn ${res.matchedIds.length} học sinh. Có ${res.unmatchedLines.length} dòng không khớp trong lớp.`,
          unmatched: res.unmatchedLines,
        });
      } else {
        setBulkPasteNotice({
          type: 'success',
          message: `Đã tự động chọn thành công toàn bộ ${res.matchedIds.length} học sinh từ danh sách Excel vừa dán!`,
          unmatched: [],
        });
      }
    }
  };

  // Read clipboard directly into paste box
  const handleReadClipboardToBox = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          setPasteBoxText(text);
          return;
        }
      }
      setErrorMessage('Không thể đọc tự động từ Clipboard. Hãy nhấp chuột vào ô và bấm Ctrl + V.');
    } catch {
      setErrorMessage('Không thể đọc tự động từ Clipboard. Hãy nhấp chuột vào ô và bấm Ctrl + V.');
    }
  };

  // Toggle selection of a behavior card or quick chip
  const handleToggleBehavior = (cat: BehaviorCategory, name: string) => {
    const itemId = `${cat.id}:::${name}`;
    setSelectedBehaviors((prev) => {
      const exists = prev.find((item) => item.id === itemId);
      if (exists) {
        return prev.filter((item) => item.id !== itemId);
      }
      return [
        ...prev,
        {
          id: itemId,
          category: cat,
          name: name,
          score: cat.defaultScore,
          count: 1,
        },
      ];
    });
  };

  const handleRemoveBehavior = (itemId: string) => {
    setSelectedBehaviors((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleUpdateBehaviorCount = (itemId: string, delta: number) => {
    setSelectedBehaviors((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const nextCount = Math.max(1, item.count + delta);
          return { ...item, count: nextCount };
        }
        return item;
      })
    );
  };

  const handleAddCustomBehavior = () => {
    if (!customDescription.trim()) return;
    const customId = `custom:::${Date.now()}:::${customDescription.trim()}`;
    const fallbackCat: SelectedBehaviorItem['category'] = {
      id: 'custom',
      code: categoryType === 'deduct' ? 'KHT' : 'BONUS_CUSTOM',
      name: customDescription.trim(),
      type: categoryType,
      defaultScore: Number(customScore) || 1,
      isActive: true,
    };
    setSelectedBehaviors((prev) => [
      ...prev,
      {
        id: customId,
        category: fallbackCat,
        name: customDescription.trim(),
        score: Number(customScore) || 1,
        count: Number(count) || 1,
      },
    ]);
    setCustomDescription('');
    setCount(1);
  };

  // Submit Single Log (hỗ trợ lưu cùng lúc nhiều lỗi / nhiều việc tốt cho 1 học sinh)
  const handleSubmitSingle = async () => {
    setErrorMessage(null);
    if (isLocked) {
      setErrorMessage(`Tuần ${selectedWeek} đã được Ban Giám Hiệu khóa thi đua. Không thể lưu dữ liệu.`);
      return;
    }
    if (!selectedSingleStudent) {
      setErrorMessage('Vui lòng chọn học sinh được chấm điểm.');
      return;
    }

    const itemsToSave: SelectedBehaviorItem[] = [...selectedBehaviors];
    if (itemsToSave.length === 0 && customDescription.trim()) {
      itemsToSave.push({
        id: 'custom_single',
        category: {
          id: 'custom',
          code: categoryType === 'deduct' ? 'KHT' : 'BONUS_CUSTOM',
          name: customDescription.trim(),
          type: categoryType,
          defaultScore: Number(customScore) || 1,
          isActive: true,
        },
        name: customDescription.trim(),
        score: Number(customScore) || 1,
        count: Number(count) || 1,
      });
    }

    if (itemsToSave.length === 0) {
      setErrorMessage('Vui lòng chọn ít nhất một hành vi hoặc nhập nội dung cụ thể.');
      return;
    }

    try {
      setIsSubmitting(true);
      const month = Number(eventDate.split('-')[1]) || (new Date(eventDate).getMonth() + 1);

      for (const item of itemsToSave) {
        await addDisciplineLog({
          date: eventDate,
          month,
          weekNumber: selectedWeek,
          studentId: selectedSingleStudent.id,
          studentCode: selectedSingleStudent.studentCode,
          studentName: selectedSingleStudent.fullName,
          behaviorCode: item.category.code,
          behaviorDescription: item.name,
          type: categoryType,
          scorePerUnit: Number(item.score),
          count: Number(item.count),
          periodOrTime: lessonPeriod,
          reporter: reporter || 'GVCN',
          basisOrRegulation: item.category.basisOrRegulation || '',
          note: note.trim(),
        });
      }

      const totalPts = itemsToSave.reduce((sum, b) => sum + b.score * b.count, 0);
      const summaryNames = itemsToSave.map((b) => b.name).join(', ');
      const successNotice = `Đã lưu ${selectedSingleStudent.fullName}: ${itemsToSave.length} hành vi (${summaryNames}) • ${
        categoryType === 'deduct' ? '−' : '+'
      }${totalPts}đ • Tuần ${selectedWeek} • ${formatVietnameseDate(eventDate)}.`;

      setToastMessage(successNotice);
      if (onSuccessToast) onSuccessToast(successNotice);

      if (keepContextOpen) {
        setSelectedSingleStudent(null);
        setSelectedBehaviors([]);
        setCustomDescription('');
        setNote('');
      } else {
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Lỗi khi lưu bản ghi chấm điểm.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Bulk Log (hỗ trợ áp dụng cùng lúc nhiều lỗi cho nhiều học sinh)
  const handleSubmitBulk = async () => {
    setErrorMessage(null);
    if (isLocked) {
      setErrorMessage(`Tuần ${selectedWeek} đã được khóa thi đua. Không thể ghi nhận hàng loạt.`);
      return;
    }
    if (selectedBulkStudentIds.length === 0) {
      setErrorMessage('Vui lòng chọn ít nhất 1 học sinh để áp dụng.');
      return;
    }

    const itemsToSave: SelectedBehaviorItem[] = [...selectedBehaviors];
    if (itemsToSave.length === 0 && customDescription.trim()) {
      itemsToSave.push({
        id: 'custom_single',
        category: {
          id: 'custom',
          code: categoryType === 'deduct' ? 'KHT' : 'BONUS_CUSTOM',
          name: customDescription.trim(),
          type: categoryType,
          defaultScore: Number(customScore) || 1,
          isActive: true,
        },
        name: customDescription.trim(),
        score: Number(customScore) || 1,
        count: Number(count) || 1,
      });
    }

    if (itemsToSave.length === 0) {
      setErrorMessage('Vui lòng chọn ít nhất một hành vi hoặc nhập nội dung cụ thể.');
      return;
    }

    try {
      setIsSubmitting(true);
      const month = Number(eventDate.split('-')[1]) || (new Date(eventDate).getMonth() + 1);

      const bulkPayloads: any[] = [];
      for (const stId of selectedBulkStudentIds) {
        const studentObj = students.find((s) => s.id === stId);
        for (const item of itemsToSave) {
          bulkPayloads.push({
            date: eventDate,
            month,
            weekNumber: selectedWeek,
            studentId: stId,
            studentCode: studentObj?.studentCode || '',
            studentName: studentObj?.fullName || '',
            behaviorCode: item.category.code,
            behaviorDescription: item.name,
            type: categoryType,
            scorePerUnit: Number(item.score),
            count: Number(item.count),
            periodOrTime: lessonPeriod,
            reporter: reporter || 'GVCN',
            basisOrRegulation: item.category.basisOrRegulation || '',
            note: note.trim(),
          });
        }
      }

      await addBulkDisciplineLogs(bulkPayloads);

      setShowBulkConfirm(false);
      const notice = `Đã ghi nhận thành công ${itemsToSave.length} hành vi cho ${selectedBulkStudentIds.length} học sinh (${bulkPayloads.length} bản ghi)!`;
      setToastMessage(notice);
      if (onSuccessToast) onSuccessToast(notice);

      if (keepContextOpen) {
        setSelectedBulkStudentIds([]);
        setSelectedBehaviors([]);
        setCustomDescription('');
        setNote('');
      } else {
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Lỗi khi ghi nhận hàng loạt.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="p-1.5 sm:p-2 rounded-xl bg-blue-600 text-white shadow-md shadow-blue-500/20 shrink-0">
                <Calendar className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    Sổ Chấm Điểm Hàng Ngày
                  </h2>
                  <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 shrink-0">
                    Lớp {classConfig.className}
                  </span>
                </div>
                <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
                  Ghi nhận vi phạm & thành tích rèn luyện tức thì theo thời gian thực
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Desktop Mode Switcher */}
              <div className="hidden sm:flex bg-slate-200 dark:bg-slate-800 p-0.5 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setLogMode('single')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    logMode === 'single'
                      ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  <span>1 Học Sinh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLogMode('bulk')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    logMode === 'bulk'
                      ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Nhiều Học Sinh (Bulk)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Đóng cửa sổ"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Mobile Mode Switcher Bar (50/50) */}
          <div className="sm:hidden grid grid-cols-2 bg-slate-200 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold mt-2.5 gap-1">
            <button
              type="button"
              onClick={() => setLogMode('single')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition cursor-pointer ${
                logMode === 'single'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-sm font-bold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>1 Học Sinh</span>
            </button>
            <button
              type="button"
              onClick={() => setLogMode('bulk')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition cursor-pointer ${
                logMode === 'bulk'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-sm font-bold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Nhiều Học Sinh (Bulk)</span>
            </button>
          </div>
        </div>

        {/* Period Lock Warning */}
        {isLocked && (
          <div className="px-3.5 sm:px-5 py-2.5 bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-rose-500 shrink-0" />
              <span>
                <strong>Cảnh báo khóa sổ:</strong> Tuần {selectedWeek} đã được Ban Giám Hiệu khóa thi đua. Bạn chỉ có thể xem, không thể ghi nhận điểm mới.
              </span>
            </div>
            <span className="font-bold text-[10px] px-2 py-0.5 bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200 rounded">
              ĐÃ KHÓA
            </span>
          </div>
        )}

        {/* Monitor Role Banner */}
        {isMonitor && (
          <div className="px-3.5 sm:px-5 py-2.5 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900/40 text-blue-900 dark:text-blue-200 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold shrink-0">
                LỚP TRƯỞNG
              </span>
              <span className="truncate">
                Chấm điểm nề nếp cho Lớp <strong>{classConfig.className}</strong>. Người ghi nhận: <strong>Lớp trưởng {activeAccount?.displayName}</strong>.
              </span>
            </div>
          </div>
        )}

        {/* Success Toast inside modal */}
        {toastMessage && (
          <div className="px-3.5 sm:px-5 py-2 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              {toastMessage}
            </span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-emerald-600 hover:text-emerald-800 text-[11px]"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 sm:space-y-5">
          {/* Row 1: Session & Period Configuration */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 bg-slate-50 dark:bg-slate-850/60 p-2.5 sm:p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-xs">
            <div>
              <label className="block text-slate-500 font-semibold mb-1 text-[11px] sm:text-xs">Ngày ghi nhận</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => {
                  const newDate = e.target.value;
                  setEventDate(newDate);
                  if (newDate) {
                    const week = classConfig.weeks.find((item) => item.startDate <= newDate && newDate <= item.endDate);
                    if (week) setSelectedWeek(week.weekNumber);
                  }
                }}
                className="w-full px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs"
              />
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1 text-[11px] sm:text-xs">Tuần học</label>
              <select
                value={selectedWeek}
                onChange={(e) => {
                  const newWeek = Number(e.target.value);
                  setSelectedWeek(newWeek);
                  const targetWeek = classConfig.weeks.find((w) => w.weekNumber === newWeek);
                  if (targetWeek) {
                    const today = localDateString();
                    if (today >= targetWeek.startDate && today <= targetWeek.endDate) {
                      setEventDate(today);
                    } else {
                      setEventDate(targetDateForMovedWeek(eventDate, targetWeek));
                    }
                  }
                }}
                className="w-full px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs truncate"
              >
                {classConfig.weeks.map((w) => (
                  <option key={w.weekNumber} value={w.weekNumber}>
                    Tuần {w.weekNumber} ({w.startDate.slice(5)} ~ {w.endDate.slice(5)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1 text-[11px] sm:text-xs">Tiết / Thời điểm</label>
              <select
                value={lessonPeriod}
                onChange={(e) => setLessonPeriod(e.target.value)}
                className="w-full px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs truncate"
              >
                <optgroup label="☀️ Buổi Sáng (5 tiết)">
                  {MORNING_PERIODS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="🌤️ Buổi Chiều (5 tiết)">
                  {AFTERNOON_PERIODS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="📌 Thời điểm khác / Nội vụ">
                  {OTHER_PERIODS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1 text-[11px] sm:text-xs">Người ghi nhận</label>
              <input
                type="text"
                value={reporter}
                onChange={(e) => setReporter(e.target.value)}
                placeholder="GVCN / Lớp trưởng"
                className="w-full px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs truncate"
              />
            </div>
          </div>

          {/* Quick Weekday & Period Selector Chips */}
          <div className="p-2 bg-slate-100/70 dark:bg-slate-800/50 rounded-xl text-[11px] space-y-1.5">
            {/* Quick Weekday Selector: Th2 .. Th6 */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-200/70 dark:border-slate-700/60">
              <div className="flex items-center gap-1 overflow-x-auto">
                <span className="font-bold text-blue-600 dark:text-blue-400 shrink-0 mr-1 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  Thứ:
                </span>
                {quickWeekdays.map((d) => {
                  const isSelected = eventDate === d.date;
                  const isToday = d.date === todayStr;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => {
                        setEventDate(d.date);
                        const matchingWeek = classConfig.weeks.find(
                          (item) => item.startDate <= d.date && d.date <= item.endDate
                        );
                        if (matchingWeek) setSelectedWeek(matchingWeek.weekNumber);
                      }}
                      className={`px-2 py-0.5 rounded-md font-semibold transition flex items-center gap-1 shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-xs'
                          : isToday
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100'
                          : 'bg-white dark:bg-slate-700 hover:bg-blue-100 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-300'
                      }`}
                      title={`${d.label} (${formatVietnameseDate(d.date)})${isToday ? ' — Hôm nay' : ''}`}
                    >
                      <span>{d.shortLabel}</span>
                      <span className={`text-[10px] ${isSelected ? 'text-blue-100' : 'text-slate-400 dark:text-slate-400'}`}>
                        {d.dateShort}
                      </span>
                    </button>
                  );
                })}
              </div>

              {eventDate !== todayStr && (
                <button
                  type="button"
                  onClick={() => {
                    const today = localDateString();
                    setEventDate(today);
                    const w = classConfig.weeks.find((item) => item.startDate <= today && today <= item.endDate);
                    if (w) setSelectedWeek(w.weekNumber);
                  }}
                  className="px-2 py-0.5 rounded-md font-bold bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] transition shrink-0 cursor-pointer"
                  title="Chuyển nhanh về ngày hôm nay"
                >
                  Hôm nay
                </button>
              )}
            </div>

            {/* Quick Period Selector Chips (Sáng: T1-T5 • Chiều: T6-T10) */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 overflow-x-auto">
                <span className="font-bold text-amber-600 dark:text-amber-400 shrink-0 mr-1 flex items-center gap-0.5">
                  ☀️ Sáng:
                </span>
                {MORNING_PERIODS.slice(0, 5).map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setLessonPeriod(p.value)}
                    className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                      lessonPeriod === p.value
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-700 hover:bg-amber-100 dark:hover:bg-amber-950/50 text-slate-700 dark:text-slate-300'
                    }`}
                    title={p.label}
                  >
                    {p.shortLabel}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto">
                <span className="font-bold text-sky-600 dark:text-sky-400 shrink-0 mr-1 flex items-center gap-0.5">
                  🌤️ Chiều:
                </span>
                {AFTERNOON_PERIODS.slice(0, 5).map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setLessonPeriod(p.value)}
                    className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                      lessonPeriod === p.value
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-700 hover:bg-sky-100 dark:hover:bg-sky-950/50 text-slate-700 dark:text-slate-300'
                    }`}
                    title={p.label}
                  >
                    {p.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Search & Student Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-blue-600" />
                {logMode === 'single'
                  ? 'Bước 1: Tìm & Chọn Học Sinh'
                  : `Bước 1: Chọn Các Học Sinh (${selectedBulkStudentIds.length} đã chọn)`}
              </span>
              {logMode === 'bulk' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPastePanel((prev) => !prev)}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition flex items-center gap-1.5 cursor-pointer shadow-xs ${
                      showPastePanel
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                    }`}
                    title="Dán danh sách học sinh từ Excel (mỗi em một dòng)"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>Dán từ Excel</span>
                  </button>

                  <span className="text-slate-300 dark:text-slate-700">|</span>

                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="text-[11px] text-blue-600 hover:underline font-semibold cursor-pointer"
                  >
                    Chọn tất cả
                  </button>
                  <span className="text-slate-300 dark:text-slate-700">|</span>
                  <button
                    type="button"
                    onClick={handleClearBulkSelection}
                    className="text-[11px] text-rose-600 hover:underline font-semibold cursor-pointer"
                  >
                    Bỏ chọn hết
                  </button>
                </div>
              )}
            </div>

            {/* Expandable Excel Paste Box Panel */}
            {logMode === 'bulk' && showPastePanel && (
              <div className="p-3 rounded-2xl border-2 border-emerald-400/80 dark:border-emerald-600/60 bg-emerald-50/70 dark:bg-slate-850 shadow-md space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Dán danh sách học sinh từ Excel (Mỗi em 1 dòng)
                      </h4>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Bôi đen cột họ tên hoặc mã HS trong Excel &gt; <b>Ctrl + C</b> &gt; Bấm vào ô bên dưới và ấn <b>Ctrl + V</b>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPastePanel(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <textarea
                  rows={4}
                  value={pasteBoxText}
                  onChange={(e) => setPasteBoxText(e.target.value)}
                  placeholder={`Ví dụ sao chép từ cột Excel:\nTrần Duy Anh\nPhạm Quốc Bảo\nĐặng Việt Dũng\nLê Trung Dũng\n...`}
                  className="w-full p-2.5 rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 outline-none resize-none leading-relaxed"
                />

                {/* Preview Matching Badge Bar */}
                {pastePreviewResult && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs pt-1 border-t border-emerald-200/60 dark:border-slate-700/60">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-emerald-800 dark:text-emerald-300 text-[11px] flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Đã khớp: <b>{pastePreviewResult.matchedIds.length}</b> học sinh
                      </span>
                      {pastePreviewResult.unmatchedLines.length > 0 && (
                        <span
                          className="font-semibold text-rose-600 dark:text-rose-400 text-[11px] flex items-center gap-1"
                          title={pastePreviewResult.unmatchedLines.join(', ')}
                        >
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                          Không tìm thấy: <b>{pastePreviewResult.unmatchedLines.length}</b> dòng
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleApplyPasteFromBox('merge')}
                        disabled={pastePreviewResult.matchedIds.length === 0}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1 shadow-sm cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Áp dụng chọn ({pastePreviewResult.matchedIds.length} HS)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPasteBoxText('')}
                        className="px-2 py-1.5 rounded-xl text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs cursor-pointer"
                      >
                        Xóa trắng
                      </button>
                    </div>
                  </div>
                )}

                {!pastePreviewResult && (
                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={handleReadClipboardToBox}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-300 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5 text-blue-600" />
                      Dán từ Clipboard máy tính
                    </button>
                    <span className="text-[11px] text-slate-400">
                      Mẹo: Có thể ấn phím Ctrl + V trực tiếp vào ô tìm kiếm bên dưới
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Paste Notice Banner */}
            {logMode === 'bulk' && bulkPasteNotice && (
              <div
                className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 text-xs animate-in fade-in ${
                  bulkPasteNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : bulkPasteNotice.type === 'partial'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  {bulkPasteNotice.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : bulkPasteNotice.type === 'partial' ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold">{bulkPasteNotice.message}</div>
                    {bulkPasteNotice.unmatched.length > 0 && (
                      <div className="text-[11px] mt-1 opacity-90">
                        Chi tiết không tìm thấy:{' '}
                        <span className="font-mono font-medium">
                          {bulkPasteNotice.unmatched.join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBulkPasteNotice(null)}
                  className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                onPaste={handleSearchPaste}
                placeholder={
                  logMode === 'bulk'
                    ? 'Tìm tên, mã HS hoặc dán danh sách Excel (Ctrl + V)...'
                    : 'Tìm tên hoặc mã HS (vd: 419, Lan, Sang...)'
                }
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {/* Students List Grid */}
            <div className="max-h-40 sm:max-h-36 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 sm:gap-2 p-1 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
              {filteredStudents.map((st) => {
                const isSelected =
                  logMode === 'single'
                    ? selectedSingleStudent?.id === st.id
                    : selectedBulkStudentIds.includes(st.id);
                const currentScore = studentWeeklyScoresMap.get(st.id) ?? classConfig?.baseScore ?? 10;

                return (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() =>
                      logMode === 'single'
                        ? handleSelectSingleStudent(st)
                        : handleToggleBulkStudent(st.id)
                    }
                    className={`p-2 rounded-xl text-left border transition flex items-center justify-between gap-1 text-xs cursor-pointer ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 font-bold shadow-sm'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="truncate min-w-0 flex-1">
                      <div className="font-mono text-[10px] text-slate-400 truncate">{st.studentCode}</div>
                      <div className="truncate font-semibold flex items-center gap-1.5 mt-0.5">
                        <span className="truncate">{st.fullName}</span>
                        <span
                          className={`font-mono text-[10.5px] font-bold px-1.5 py-0.2 rounded-md shrink-0 shadow-2xs ${
                            currentScore >= 10
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                              : currentScore >= 8
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300'
                              : currentScore >= 6.5
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                          }`}
                          title={`Điểm hiện có Tuần ${selectedWeek}: ${currentScore}đ`}
                        >
                          {currentScore}đ
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 ml-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Behavior Category & Points */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-blue-600" />
                Bước 2: Chọn Hành Vi Vi Phạm / Khen Thưởng
              </span>

              {/* Type Switcher */}
              <div className="grid grid-cols-2 gap-1 bg-slate-200 dark:bg-slate-800 p-0.5 rounded-lg text-xs w-full sm:w-auto">
                <button
                  type="button"
                  disabled={!canAddViolations}
                  onClick={() => {
                    setCategoryType('deduct');
                    setSelectedBehaviors([]);
                    setCustomDescription('');
                    setCategoryGroupFilter('all');
                  }}
                  className={`px-3 py-1.5 rounded-md transition font-bold text-center ${
                    categoryType === 'deduct'
                      ? 'bg-rose-600 text-white shadow'
                      : !canAddViolations
                      ? 'opacity-40 cursor-not-allowed text-slate-400'
                      : 'text-slate-600 dark:text-slate-400 cursor-pointer'
                  }`}
                  title={!canAddViolations ? 'GVCN chưa cấp quyền chấm điểm trừ cho Lớp trưởng' : ''}
                >
                  Trừ Điểm Vi Phạm
                </button>
                <button
                  type="button"
                  disabled={!canAddBonuses}
                  onClick={() => {
                    setCategoryType('bonus');
                    setSelectedBehaviors([]);
                    setCustomDescription('');
                    setCategoryGroupFilter('all');
                  }}
                  className={`px-3 py-1.5 rounded-md transition font-bold text-center ${
                    categoryType === 'bonus'
                      ? 'bg-emerald-600 text-white shadow'
                      : !canAddBonuses
                      ? 'opacity-40 cursor-not-allowed text-slate-400'
                      : 'text-slate-600 dark:text-slate-400 cursor-pointer'
                  }`}
                  title={!canAddBonuses ? 'GVCN chưa cấp quyền chấm điểm thưởng cho Lớp trưởng' : ''}
                >
                  Cộng Điểm Thưởng
                </button>
              </div>
            </div>

            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tìm hành vi cụ thể
              <input
                type="search"
                value={behaviorSearch}
                onChange={(e) => setBehaviorSearch(e.target.value)}
                placeholder="Gõ nghỉ học, đi muộn, điện thoại, phát biểu..."
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </label>
            {/* Category Groups Pills with smooth horizontal scrolling */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
              <button
                type="button"
                onClick={() => setCategoryGroupFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition shrink-0 cursor-pointer ${
                  categoryGroupFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                Tất cả nhóm
              </button>
              {categoryGroups.map((grp) => (
                <button
                  type="button"
                  key={grp}
                  onClick={() => setCategoryGroupFilter(grp)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition shrink-0 cursor-pointer ${
                    categoryGroupFilter === grp
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>

            {/* Quick Suggestions Chips (Multi-select toggle) */}
            {!behaviorSearch && recentSuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-500 text-[11px] font-semibold flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-amber-500" />
                  Dùng gần đây:
                </span>
                {recentSuggestions.map(({ category, name }) => {
                  const itemId = `${category.id}:::${name}`;
                  const isChipSelected = selectedBehaviors.some((item) => item.id === itemId);
                  return (
                    <button
                      type="button"
                      key={itemId}
                      onClick={() => handleToggleBehavior(category, name)}
                      className={`border rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
                        isChipSelected
                          ? categoryType === 'deduct'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'border-blue-200 dark:border-blue-900/50 bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                      }`}
                    >
                      {isChipSelected && <Check className="h-3 w-3" />}
                      <span>{name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Container danh sách các lỗi / việc tốt ĐÃ CHỌN (Học sinh mắc nhiều lỗi) */}
            {selectedBehaviors.length > 0 && (
              <div className={`p-3 rounded-2xl border-2 border-dashed space-y-2 animate-in fade-in duration-150 ${
                categoryType === 'deduct'
                  ? 'border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30'
                  : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30'
              }`}>
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <CheckCircle2 className={`h-4 w-4 ${categoryType === 'deduct' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                    Đã chọn {selectedBehaviors.length} {categoryType === 'deduct' ? 'lỗi vi phạm' : 'mục khen thưởng'} (Tổng: {categoryType === 'deduct' ? '−' : '+'}{totalSelectedPoints}đ):
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedBehaviors([])}
                    className="text-[11px] text-rose-600 hover:text-rose-800 dark:text-rose-400 underline font-semibold cursor-pointer"
                  >
                    Bỏ chọn tất cả
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedBehaviors.map((item) => (
                    <div
                      key={item.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-xs text-xs font-semibold"
                    >
                      <span className="text-slate-800 dark:text-slate-100 max-w-[220px] truncate" title={item.name}>
                        {item.name}
                      </span>
                      <span
                        className={`font-mono font-bold text-[11px] shrink-0 ${
                          categoryType === 'deduct'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {categoryType === 'deduct' ? '−' : '+'}{Math.round(item.score * item.count * 100) / 100}đ
                      </span>

                      {/* Nút tăng giảm số lần vi phạm của từng lỗi */}
                      <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden bg-slate-50 dark:bg-slate-900 ml-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateBehaviorCount(item.id, -1)}
                          className="px-1.5 py-0.5 text-[11px] hover:bg-slate-200 dark:hover:bg-slate-700 font-bold cursor-pointer"
                          title="Giảm số lần"
                        >
                          −
                        </button>
                        <span className="px-1 text-[11px] font-mono font-bold min-w-[16px] text-center">
                          {item.count}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateBehaviorCount(item.id, 1)}
                          className="px-1.5 py-0.5 text-[11px] hover:bg-slate-200 dark:hover:bg-slate-700 font-bold cursor-pointer"
                          title="Tăng số lần"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveBehavior(item.id)}
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-0.5 cursor-pointer ml-0.5"
                        title="Bỏ chọn lỗi này"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {duplicateStudents.length > 0 && (
              <p role="alert" className="text-xs text-rose-600 font-semibold flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Đã có bản ghi trùng ngày, tiết và hành vi của {duplicateStudents.map((l) => l.studentName).join(', ')}. Hãy kiểm tra lại hoặc điều chỉnh.
                </span>
              </p>
            )}

            {/* Categories Grid (Hỗ trợ chọn nhiều ô cùng lúc) */}
            <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {behaviorSuggestions.map(({ category: cat, name }) => {
                const itemId = `${cat.id}:::${name}`;
                const isCatSelected = selectedBehaviors.some((item) => item.id === itemId);
                const selectedItem = selectedBehaviors.find((item) => item.id === itemId);

                return (
                  <button
                    type="button"
                    key={itemId}
                    onClick={() => handleToggleBehavior(cat, name)}
                    className={`p-2.5 rounded-xl border text-left transition flex items-start justify-between gap-2 text-xs cursor-pointer ${
                      isCatSelected
                        ? categoryType === 'deduct'
                          ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200 font-bold ring-2 ring-rose-500 shadow-xs'
                          : 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 font-bold ring-2 ring-emerald-500 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold leading-snug line-clamp-2">{name}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 font-mono">{cat.code}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`font-mono font-bold text-xs px-2 py-0.5 rounded-full ${
                          cat.type === 'deduct'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-200'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200'
                        }`}
                      >
                        {cat.type === 'deduct' ? `-${cat.defaultScore}đ` : `+${cat.defaultScore}đ`}
                      </span>
                      {isCatSelected && (
                        <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900 px-1.5 py-0.2 rounded-md border border-blue-200 dark:border-blue-800">
                          ✓ Đã chọn (x{selectedItem?.count || 1})
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
              {behaviorSuggestions.length === 0 && (
                <p className="col-span-full text-xs text-slate-500 p-3">
                  Không tìm thấy hành vi phù hợp. Thử từ khóa khác hoặc chọn Tất cả nhóm.
                </p>
              )}
            </div>
          </div>

          {/* Row 4: Custom Description, Score, Count & Note */}
          <div className="bg-slate-50 dark:bg-slate-850/60 p-2.5 sm:p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700 dark:text-slate-300 text-[11px] sm:text-xs">
                Tự nhập thêm hành vi ngoài danh mục (Tùy chọn)
              </span>
              {customDescription.trim() && (
                <button
                  type="button"
                  onClick={handleAddCustomBehavior}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>+ Thêm vào danh sách đã chọn</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  placeholder="Nhập tên lỗi hoặc lý do cụ thể..."
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs"
                />
              </div>
              <div>
                <input
                  type="number"
                  step="0.5"
                  min="0.1"
                  max="100"
                  value={customScore}
                  onChange={(e) => setCustomScore(Number(e.target.value))}
                  placeholder={`Điểm ${categoryType === 'deduct' ? 'trừ' : 'cộng'}`}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-xs"
                />
              </div>
              <div>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  placeholder="Số lần"
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-500 font-semibold mb-1 text-[11px]">
                Ghi chú cụ thể (Tùy chọn)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nguyên nhân / Chi tiết xử lý..."
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs"
              />
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        {(errorMessage || toastMessage) && (
          <div
            role={errorMessage ? 'alert' : 'status'}
            aria-live="polite"
            className={`shrink-0 px-4 sm:px-5 py-2 text-xs font-semibold border-t ${
              errorMessage
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {errorMessage || toastMessage}
          </div>
        )}
        <div className="px-3.5 sm:px-5 py-3 sm:py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={keepContextOpen}
              onChange={(e) => setKeepContextOpen(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span className="truncate">Tiếp tục chấm học sinh khác (giữ ngày & tiết)</span>
          </label>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 sm:py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold rounded-xl transition cursor-pointer"
            >
              Đóng
            </button>

            {logMode === 'single' ? (
              <button
                type="button"
                disabled={
                  isLocked ||
                  isSubmitting ||
                  !selectedSingleStudent ||
                  totalBehaviorsCount === 0 ||
                  duplicateStudents.length > 0
                }
                onClick={handleSubmitSingle}
                className="flex-1 sm:flex-none px-5 py-2.5 sm:py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>
                  {isSubmitting
                    ? 'Đang lưu...'
                    : totalBehaviorsCount > 1
                    ? `Lưu ${totalBehaviorsCount} ${categoryType === 'deduct' ? 'Lỗi' : 'Mục'} (${categoryType === 'deduct' ? '−' : '+'}${totalSelectedPoints}đ)`
                    : totalBehaviorsCount === 1
                    ? `Lưu Ghi Nhận (${categoryType === 'deduct' ? '−' : '+'}${totalSelectedPoints}đ)`
                    : 'Lưu Ghi Nhận'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  isLocked ||
                  isSubmitting ||
                  selectedBulkStudentIds.length === 0 ||
                  totalBehaviorsCount === 0 ||
                  duplicateStudents.length > 0
                }
                onClick={() => setShowBulkConfirm(true)}
                className="flex-1 sm:flex-none px-5 py-2.5 sm:py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Users className="h-4 w-4" />
                <span>
                  Áp Dụng Cho {selectedBulkStudentIds.length} HS
                  {totalBehaviorsCount > 1 ? ` (${totalBehaviorsCount} lỗi)` : ''}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Dialog for Bulk Action */}
      {showBulkConfirm && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl max-w-md w-full space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-2xl">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Xác Nhận Ghi Nhận Hàng Loạt
                </h3>
                <p className="text-xs text-slate-500">
                  Thao tác sẽ tạo đồng thời các bản ghi nề nếp
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Số lượng học sinh:</span>
                <span className="font-bold font-mono text-blue-600 dark:text-blue-400">
                  {selectedBulkStudentIds.length} học sinh
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số hành vi áp dụng:</span>
                <span className="font-bold text-slate-900 dark:text-white text-right">
                  {allBehaviorsToSave.length} {categoryType === 'deduct' ? 'lỗi vi phạm' : 'mục khen thưởng'}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                {allBehaviorsToSave.map((b) => (
                  <div key={b.id} className="flex justify-between">
                    <span className="truncate mr-2">• {b.name} (x{b.count})</span>
                    <span className="font-mono font-bold shrink-0">
                      {categoryType === 'deduct' ? '−' : '+'}{b.score * b.count}đ
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Tổng điểm mỗi HS:</span>
                <span
                  className={`font-bold font-mono ${
                    categoryType === 'deduct' ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {categoryType === 'deduct' ? `-${totalSelectedPoints} điểm` : `+${totalSelectedPoints} điểm`} / HS
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tổng bản ghi sẽ tạo:</span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                  {selectedBulkStudentIds.length * allBehaviorsToSave.length} bản ghi
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Thời điểm:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lessonPeriod} • Ngày {formatVietnameseDate(eventDate)} (Tuần {selectedWeek})
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowBulkConfirm(false)}
                className="flex-1 py-2.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmitBulk}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? 'Đang thực hiện...' : 'Xác Nhận Áp Dụng'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
