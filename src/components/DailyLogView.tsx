import React, { useState, useMemo, useRef, useEffect } from 'react';
import { FamilyManagement } from './FamilyManagement';
import {
  Search,
  Filter,
  Download,
  PlusCircle,
  Edit2,
  Trash2,
  History,
  AlertCircle,
  FileSpreadsheet,
  X,
  Check,
  Calendar,
  AlertTriangle,
  Lightbulb,
  Upload,
  Lock,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DisciplineLog, BehaviorCategory, Student, BehaviorType } from '../types';
import { targetDateForMovedWeek } from '../lib/weeklyPeriod';
import {
  DEFAULT_DAILY_LOG_FILTERS,
  countActiveDailyLogFilters,
  filterDisciplineLogs,
  makeBehaviorFilterKey,
} from '../lib/dailyLogFilters';
import { ImportDisciplineLogsModal } from './ImportDisciplineLogsModal';
import { DailyLogModalV2 } from './v2/DailyLogModalV2';
import { ClearWeekLogsModal } from './ClearWeekLogsModal';
import {
  formatVietnameseDate,
  formatVietnameseNumber,
  removeVietnameseAccents,
  exportToExcel,
  exportToCsv,
  compareVietnameseNames,
  compareStudentCodes,
} from '../lib/utils';
import {
  MORNING_PERIODS,
  AFTERNOON_PERIODS,
  ALL_SCHOOL_PERIODS,
  getPeriodSession,
  getPeriodBadgeInfo,
} from '../lib/schoolPeriods';

interface FilterDropdownOption {
  value: string;
  label: string;
  subLabel?: string;
  badge?: string;
}

const MultiSelectFilterDropdown: React.FC<{
  label: string;
  placeholder: string;
  options: FilterDropdownOption[];
  selectedValues: string[];
  onChange: (next: string[]) => void;
}> = ({ label, placeholder, options, selectedValues, onChange }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open]);

  const filteredOptions = useMemo(() => {
    if (!query.trim()) return options;
    const q = removeVietnameseAccents(query.trim());
    return options.filter(
      (opt) =>
        removeVietnameseAccents(opt.label).includes(q) ||
        (opt.subLabel && removeVietnameseAccents(opt.subLabel).includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q))
    );
  }, [options, query]);

  const toggleValue = (val: string) => {
    if (selectedValues.includes(val)) {
      onChange(selectedValues.filter((v) => v !== val));
    } else {
      onChange([...selectedValues, val]);
    }
  };

  const buttonSummary =
    selectedValues.length === 0
      ? placeholder
      : selectedValues.length === 1
      ? options.find((o) => o.value === selectedValues[0])?.label || 'Đã chọn 1'
      : `Đã chọn ${selectedValues.length} mục`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium transition cursor-pointer ${
          selectedValues.length > 0
            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
            : 'bg-slate-50 dark:bg-slate-750 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100'
        }`}
        title={label}
      >
        <span className="truncate">{buttonSummary}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 w-72 sm:w-80 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 z-30 p-2 space-y-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Tìm ${label.toLowerCase()}...`}
              autoFocus
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-between px-1 text-[11px] font-semibold">
            <span className="text-slate-400">
              {selectedValues.length > 0 ? `Đang chọn ${selectedValues.length}` : `${options.length} lựa chọn`}
            </span>
            <div className="flex items-center gap-2">
              {selectedValues.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-rose-600 hover:underline cursor-pointer"
                >
                  Bỏ chọn
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-blue-600 hover:underline cursor-pointer"
              >
                Xong
              </button>
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60">
            {filteredOptions.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">Không tìm thấy kết quả.</div>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selectedValues.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2 px-2 py-1.5 hover:bg-blue-50/70 dark:hover:bg-slate-700/60 rounded-lg cursor-pointer text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleValue(opt.value)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {opt.badge && (
                          <span className="px-1.5 py-0.2 rounded font-mono font-bold text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 shrink-0">
                            {opt.badge}
                          </span>
                        )}
                        <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                          {opt.label}
                        </span>
                      </div>
                      {opt.subLabel && (
                        <span className="text-[10px] text-slate-400 block truncate">{opt.subLabel}</span>
                      )}
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface DailyLogViewProps {
  isModalOpen: boolean;
  onCloseModal: () => void;
  onOpenModal: () => void;
}

export const DailyLogView: React.FC<DailyLogViewProps> = ({
  isModalOpen,
  onCloseModal,
  onOpenModal,
}) => {
  const {
    students,
    behaviorCategories,
    disciplineLogs,
    classConfig,
    userRole,
    isPeriodLocked,
    addDisciplineLog,
    updateDisciplineLog,
    deleteDisciplineLog,
  } = useApp();

  // Search & Multi-Criteria Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMonth, setFilterMonth] = useState<number | 'all'>('all');
  const [filterWeek, setFilterWeek] = useState<number | 'all'>('all');
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterWeekday, setFilterWeekday] = useState<number | 'all'>('all');
  const [filterSession, setFilterSession] = useState<'all' | 'morning' | 'afternoon'>('all');
  const [filterType, setFilterType] = useState<'all' | BehaviorType>('all');
  const [filterStudentIds, setFilterStudentIds] = useState<string[]>([]);
  const [filterBehaviorKeys, setFilterBehaviorKeys] = useState<string[]>([]);
  const [filterReporter, setFilterReporter] = useState<string>('all');

  // Sorting
  const [sortField, setSortField] = useState<'date' | 'studentName' | 'behaviorCode' | 'totalScore'>('date');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  // Modals state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isClearWeekModalOpen, setIsClearWeekModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<DisciplineLog | null>(null);
  const [historyLog, setHistoryLog] = useState<DisciplineLog | null>(null);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // Distinct dropdown options for multi-criteria filtering
  const studentFilterOptions = useMemo<FilterDropdownOption[]>(() => {
    const map = new Map<string, { fullName: string; studentCode: string; count: number }>();
    students.forEach((s) => {
      map.set(s.id, { fullName: s.fullName, studentCode: s.studentCode, count: 0 });
    });
    disciplineLogs.forEach((l) => {
      const existing = map.get(l.studentId);
      if (existing) {
        existing.count++;
      } else {
        map.set(l.studentId, { fullName: l.studentName, studentCode: l.studentCode, count: 1 });
      }
    });
    return Array.from(map.entries())
      .sort(([, a], [, b]) => compareVietnameseNames(a, b, 'asc'))
      .map(([id, info]) => ({
        value: id,
        label: info.fullName,
        subLabel: `${info.studentCode} • ${info.count} bản ghi`,
      }));
  }, [students, disciplineLogs]);

  const behaviorFilterOptions = useMemo<FilterDropdownOption[]>(() => {
    const map = new Map<string, { code: string; desc: string; type: BehaviorType; count: number }>();
    disciplineLogs.forEach((l) => {
      const key = makeBehaviorFilterKey(l);
      const existing = map.get(key);
      if (existing) {
        existing.count++;
      } else {
        map.set(key, {
          code: l.behaviorCode,
          desc: l.behaviorDescription,
          type: l.type,
          count: 1,
        });
      }
    });
    return Array.from(map.entries())
      .sort(([, a], [, b]) => b.count - a.count || a.code.localeCompare(b.code))
      .map(([key, info]) => ({
        value: key,
        badge: info.code,
        label: info.desc,
        subLabel: `${info.type === 'deduct' ? 'Điểm trừ' : 'Điểm cộng'} • ${info.count} lượt`,
      }));
  }, [disciplineLogs]);

  const reporterOptions = useMemo(() => {
    const set = new Set<string>();
    disciplineLogs.forEach((l) => {
      const rep = (l.reporter || classConfig.homeroomTeacher || '').trim();
      if (rep) set.add(rep);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [disciplineLogs, classConfig.homeroomTeacher]);

  const activeFilterCriteria = useMemo(
    () => ({
      searchTerm,
      month: filterMonth,
      week: filterWeek,
      date: filterDate,
      weekday: filterWeekday,
      session: filterSession,
      type: filterType,
      studentIds: filterStudentIds,
      behaviorKeys: filterBehaviorKeys,
      reporter: filterReporter,
    }),
    [
      searchTerm,
      filterMonth,
      filterWeek,
      filterDate,
      filterWeekday,
      filterSession,
      filterType,
      filterStudentIds,
      filterBehaviorKeys,
      filterReporter,
    ]
  );

  const activeFiltersCount = useMemo(
    () => countActiveDailyLogFilters(activeFilterCriteria),
    [activeFilterCriteria]
  );

  const handleResetAllFilters = () => {
    setSearchTerm(DEFAULT_DAILY_LOG_FILTERS.searchTerm);
    setFilterMonth(DEFAULT_DAILY_LOG_FILTERS.month);
    setFilterWeek(DEFAULT_DAILY_LOG_FILTERS.week);
    setFilterDate(DEFAULT_DAILY_LOG_FILTERS.date);
    setFilterWeekday(DEFAULT_DAILY_LOG_FILTERS.weekday);
    setFilterSession(DEFAULT_DAILY_LOG_FILTERS.session);
    setFilterType(DEFAULT_DAILY_LOG_FILTERS.type);
    setFilterStudentIds([]);
    setFilterBehaviorKeys([]);
    setFilterReporter('all');
  };

  // Filtered & Sorted logs for the main table
  const filteredLogs = useMemo(() => {
    return filterDisciplineLogs(disciplineLogs, activeFilterCriteria, classConfig.homeroomTeacher).sort((a, b) => {
      if (sortField === 'date') {
        const diff = b.date.localeCompare(a.date);
        return sortAsc ? -diff : diff;
      }
      if (sortField === 'studentName') {
        return compareVietnameseNames(
          { fullName: a.studentName },
          { fullName: b.studentName },
          sortAsc ? 'asc' : 'desc'
        );
      }
      if (sortField === 'behaviorCode') {
        const cmp = a.behaviorCode.localeCompare(b.behaviorCode) || a.behaviorDescription.localeCompare(b.behaviorDescription, 'vi');
        return sortAsc ? cmp : -cmp;
      }
      if (sortField === 'totalScore') {
        return sortAsc ? a.totalScore - b.totalScore : b.totalScore - a.totalScore;
      }
      return 0;
    });
  }, [disciplineLogs, activeFilterCriteria, classConfig.homeroomTeacher, sortField, sortAsc]);

  // Export to Excel
  const handleExportExcel = () => {
    const exportData = filteredLogs.map((l, idx) => ({
      STT: idx + 1,
      'Ngày ghi nhận': formatVietnameseDate(l.date),
      Tuần: l.weekNumber,
      Tháng: l.month,
      'Mã học sinh': l.studentCode,
      'Họ và tên': l.studentName,
      'Mã hành vi': l.behaviorCode,
      'Mô tả hành vi': l.behaviorDescription,
      Loại: l.type === 'deduct' ? 'Trừ điểm' : 'Điểm cộng',
      'Điểm mỗi lần': formatVietnameseNumber(l.scorePerUnit),
      'Số lần': l.count,
      'Tổng điểm': (l.type === 'deduct' ? '-' : '+') + formatVietnameseNumber(l.totalScore),
      'Tiết / Thời gian': l.periodOrTime || '',
      'Người ghi nhận': l.reporter || '',
      'Căn cứ quy định': l.basisOrRegulation || '',
      'Ghi chú': l.note || '',
    }));
    const classNameStr = classConfig.className || '12B4';
    exportToExcel(exportData, `Nhat_ky_ne_nep_${classNameStr}_${new Date().toISOString().slice(0, 10)}`, 'NhatKy');
  };

  // Export to CSV
  const handleExportCsv = () => {
    const classNameStr = classConfig.className || '12B4';
    const exportData = filteredLogs.map((l, idx) => ({
      STT: idx + 1,
      'Ngày ghi nhận': formatVietnameseDate(l.date),
      Tuần: l.weekNumber,
      Tháng: l.month,
      'Mã học sinh': l.studentCode,
      'Họ và tên': l.studentName,
      'Mã hành vi': l.behaviorCode,
      'Mô tả hành vi': l.behaviorDescription,
      Loại: l.type === 'deduct' ? 'Trừ điểm' : 'Điểm cộng',
      'Điểm mỗi lần': formatVietnameseNumber(l.scorePerUnit),
      'Số lần': l.count,
      'Tổng điểm': (l.type === 'deduct' ? '-' : '+') + formatVietnameseNumber(l.totalScore),
      'Tiết / Thời gian': l.periodOrTime || '',
      'Người ghi nhận': l.reporter || '',
      'Căn cứ quy định': l.basisOrRegulation || '',
      'Ghi chú': l.note || '',
    }));
    exportToCsv(exportData, `Nhat_ky_ne_nep_${classNameStr}_${new Date().toISOString().slice(0, 10)}`);
  };

  return (
    <div className="space-y-3">
      {/* Header Bar + Filter Bar gộp gọn để tăng diện tích bảng dữ liệu */}
      <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-blue-600" />
              <span>Nhật Ký Chấm Điểm Hằng Ngày</span>
            </h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
              {filteredLogs.length}/{disciplineLogs.length} bản ghi
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {userRole !== 'monitor' && (
              <>
                <button
                  type="button"
                  onClick={() => setIsClearWeekModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold rounded-xl transition active:scale-95 cursor-pointer"
                  title="Xóa toàn bộ dữ liệu đã nhập trong một tuần (vẫn có thể khôi phục trong Thùng rác)"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {filterWeek !== 'all' ? `Xóa dữ liệu Tuần ${filterWeek}` : 'Xóa dữ liệu tuần...'}
                  </span>
                </button>
                <button
                  onClick={() => setIsImportModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
                  title="Tải lên nhật ký vi phạm/lỗi nề nếp từ file Excel hoặc CSV"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Tải lên Excel</span>
                </button>
              </>
            )}

            <button
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer"
              title="Xuất bảng hiện tại sang Microsoft Excel"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất Excel</span>
            </button>

            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-xl transition cursor-pointer"
              title="Xuất CSV"
            >
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Row 1: Tìm kiếm + Thời gian (Tháng, Tuần, Thứ, Ngày cụ thể) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-700/70">
          {/* Search Input */}
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Tìm tên HS, mã HS, lỗi vi phạm, người ghi..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Month Filter */}
          <div>
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Lọc theo Tháng"
            >
              <option value="all">Tất cả các tháng</option>
              {classConfig.months.map((m) => (
                <option key={m} value={m}>
                  Tháng {m}
                </option>
              ))}
            </select>
          </div>

          {/* Week Filter */}
          <div>
            <select
              value={filterWeek}
              onChange={(e) => setFilterWeek(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Lọc theo Tuần"
            >
              <option value="all">Tất cả các tuần</option>
              {classConfig.weeks.map((w) => (
                <option key={w.weekNumber} value={w.weekNumber}>
                  Tuần {w.weekNumber} (T{w.month})
                </option>
              ))}
            </select>
          </div>

          {/* Weekday Filter */}
          <div>
            <select
              value={filterWeekday}
              onChange={(e) => setFilterWeekday(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Lọc theo Thứ trong tuần"
            >
              <option value="all">Tất cả các thứ</option>
              <option value={1}>Thứ 2</option>
              <option value={2}>Thứ 3</option>
              <option value={3}>Thứ 4</option>
              <option value={4}>Thứ 5</option>
              <option value={5}>Thứ 6</option>
              <option value={6}>Thứ 7</option>
            </select>
          </div>

          {/* Specific Date Filter */}
          <div className="relative">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className={`w-full px-2.5 py-2 border rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                filterDate
                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                  : 'bg-slate-50 dark:bg-slate-750 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
              title="Lọc theo ngày cụ thể"
            />
          </div>
        </div>

        {/* Row 2: Học sinh (chọn nhiều), Mã & Hành vi (chọn nhiều), Buổi, Loại, Người ghi nhận */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-center">
          <div>
            <MultiSelectFilterDropdown
              label="Học sinh"
              placeholder="Tất cả học sinh"
              options={studentFilterOptions}
              selectedValues={filterStudentIds}
              onChange={setFilterStudentIds}
            />
          </div>

          <div className="lg:col-span-2">
            <MultiSelectFilterDropdown
              label="Mã & Hành vi"
              placeholder="Tất cả mã & hành vi"
              options={behaviorFilterOptions}
              selectedValues={filterBehaviorKeys}
              onChange={setFilterBehaviorKeys}
            />
          </div>

          {/* Session Filter (Sáng 5 tiết • Chiều 5 tiết) */}
          <div>
            <select
              value={filterSession}
              onChange={(e) => setFilterSession(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Lọc theo Buổi học"
            >
              <option value="all">Cả 2 buổi (Sáng & Chiều)</option>
              <option value="morning">☀️ Buổi Sáng (5 tiết)</option>
              <option value="afternoon">🌤️ Buổi Chiều (5 tiết)</option>
            </select>
          </div>

          {/* Type Filter */}
          <div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Lọc theo Loại điểm"
            >
              <option value="all">Tất cả loại hành vi</option>
              <option value="deduct">Chỉ vi phạm (Điểm trừ)</option>
              <option value="bonus">Chỉ khen thưởng (Điểm cộng)</option>
            </select>
          </div>

          {/* Reporter Filter + Reset */}
          <div className="flex items-center gap-1.5">
            <select
              value={filterReporter}
              onChange={(e) => setFilterReporter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Lọc theo Người ghi nhận"
            >
              <option value="all">Tất cả người ghi</option>
              {reporterOptions.map((rep) => (
                <option key={rep} value={rep}>
                  {rep}
                </option>
              ))}
            </select>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="shrink-0 p-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition cursor-pointer"
                title={`Xóa tất cả ${activeFiltersCount} bộ lọc đang bật`}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Active Filter Summary Chips */}
        {activeFiltersCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
            <span className="font-semibold text-slate-500 inline-flex items-center gap-1 mr-1">
              <Filter className="h-3 w-3 text-blue-600" />
              Đang lọc ({activeFiltersCount}):
            </span>
            {filterMonth !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterMonth('all')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold hover:bg-blue-100 cursor-pointer"
              >
                Tháng {filterMonth} <X className="h-3 w-3" />
              </button>
            )}
            {filterWeek !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterWeek('all')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold hover:bg-blue-100 cursor-pointer"
              >
                Tuần {filterWeek} <X className="h-3 w-3" />
              </button>
            )}
            {filterWeekday !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterWeekday('all')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold hover:bg-blue-100 cursor-pointer"
              >
                Thứ {filterWeekday + 1} <X className="h-3 w-3" />
              </button>
            )}
            {filterDate && (
              <button
                type="button"
                onClick={() => setFilterDate('')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold hover:bg-blue-100 cursor-pointer"
              >
                Ngày {formatVietnameseDate(filterDate)} <X className="h-3 w-3" />
              </button>
            )}
            {filterStudentIds.map((stId) => {
              const name = studentFilterOptions.find((o) => o.value === stId)?.label || stId;
              return (
                <button
                  key={stId}
                  type="button"
                  onClick={() => setFilterStudentIds((prev) => prev.filter((id) => id !== stId))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold hover:bg-indigo-100 cursor-pointer"
                >
                  HS: {name} <X className="h-3 w-3" />
                </button>
              );
            })}
            {filterBehaviorKeys.map((bKey) => {
              const opt = behaviorFilterOptions.find((o) => o.value === bKey);
              const label = opt ? `${opt.badge} ${opt.label}` : bKey;
              return (
                <button
                  key={bKey}
                  type="button"
                  onClick={() => setFilterBehaviorKeys((prev) => prev.filter((k) => k !== bKey))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold hover:bg-amber-100 cursor-pointer"
                >
                  {label} <X className="h-3 w-3" />
                </button>
              );
            })}
            {filterSession !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterSession('all')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold hover:bg-emerald-100 cursor-pointer"
              >
                {filterSession === 'morning' ? 'Buổi Sáng' : 'Buổi Chiều'} <X className="h-3 w-3" />
              </button>
            )}
            {filterType !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold hover:bg-rose-100 cursor-pointer"
              >
                {filterType === 'deduct' ? 'Chỉ vi phạm' : 'Chỉ khen thưởng'} <X className="h-3 w-3" />
              </button>
            )}
            {filterReporter !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterReporter('all')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 font-semibold hover:bg-slate-200 cursor-pointer"
              >
                Người ghi: {filterReporter} <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="text-rose-600 hover:underline font-bold ml-1 cursor-pointer"
            >
              Xóa tất cả
            </button>
          </div>
        )}
      </div>

      {/* Main Logs Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="mobile-table-scroll overflow-x-auto max-h-[68vh] scrollbar-thin">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 dark:bg-slate-750 text-slate-700 dark:text-slate-300 uppercase tracking-wider font-semibold sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-3 px-3 w-12 text-center">STT</th>
                <th
                  className="py-3 px-3 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                  onClick={() => {
                    setSortField('date');
                    setSortAsc(!sortAsc);
                  }}
                >
                  Ngày & Tuần
                </th>
                <th
                  className="py-3 px-3 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                  onClick={() => {
                    setSortField('studentName');
                    setSortAsc(!sortAsc);
                  }}
                >
                  Học sinh
                </th>
                <th
                  className="py-3 px-3 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                  onClick={() => {
                    if (sortField === 'behaviorCode') setSortAsc(!sortAsc);
                    else {
                      setSortField('behaviorCode');
                      setSortAsc(true);
                    }
                  }}
                >
                  Mã & Hành vi
                </th>
                <th className="py-3 px-3 text-center">Loại</th>
                <th className="py-3 px-3 text-right">Điểm x Lần</th>
                <th
                  className="py-3 px-3 text-right cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                  onClick={() => {
                    setSortField('totalScore');
                    setSortAsc(!sortAsc);
                  }}
                >
                  Tổng điểm
                </th>
                <th className="py-3 px-3">Tiết / Thời gian</th>
                <th className="py-3 px-3">Người ghi & Căn cứ</th>
                <th className="py-3 px-3">Ghi chú</th>
                <th className="py-3 px-3 text-center w-20">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <FileSpreadsheet className="h-8 w-8 text-slate-300 dark:text-slate-650" />
                      <p className="text-xs sm:text-sm font-medium">Không có bản ghi nào phù hợp với bộ lọc hiện tại.</p>
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          onClick={onOpenModal}
                          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300 rounded-lg text-xs font-semibold transition"
                        >
                          + Thêm ghi nhận thủ công
                        </button>
                        <button
                          onClick={() => setIsImportModalOpen(true)}
                          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300 rounded-lg text-xs font-semibold transition"
                        >
                          Tải lên nhật ký từ Excel
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log, idx) => {
                  const isDeduct = log.type === 'deduct';
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-blue-50/40 dark:hover:bg-slate-750/50 transition-colors"
                    >
                      <td className="py-3 px-3 text-center text-slate-400 font-mono">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-bold text-slate-900 dark:text-white block">
                          {formatVietnameseDate(log.date)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Tuần {log.weekNumber} (T{log.month})
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-bold text-slate-900 dark:text-white block">
                          {log.studentName}
                        </span>
                        <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                          {log.studentCode}
                        </span>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <span className="inline-block px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 mr-1.5">
                          {log.behaviorCode}
                        </span>
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {log.behaviorDescription}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isDeduct
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                          }`}
                        >
                          {isDeduct ? 'Điểm trừ' : 'Điểm cộng'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                        {formatVietnameseNumber(log.scorePerUnit)}đ × {log.count}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span
                          className={`font-bold font-mono text-sm ${
                            isDeduct ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isDeduct ? '-' : '+'}
                          {formatVietnameseNumber(log.totalScore)}đ
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {(() => {
                          const badge = getPeriodBadgeInfo(log.periodOrTime);
                          if (!log.periodOrTime) return <span className="text-slate-400">—</span>;
                          return (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium text-[11px] ${badge.badgeClass}`}>
                              {badge.sessionText === 'Sáng' && <span className="text-[10px]">☀️</span>}
                              {badge.sessionText === 'Chiều' && <span className="text-[10px]">🌤️</span>}
                              <span>{badge.label}</span>
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 max-w-[180px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {log.reporter || classConfig.homeroomTeacher}
                          </span>
                          {log.reporter && log.reporter.toLowerCase().includes('lớp trưởng') && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 shrink-0">
                              ⭐ Lớp trưởng
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 block truncate" title={log.basisOrRegulation}>
                          {log.basisOrRegulation || 'Nội quy lớp'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-500 max-w-[150px] truncate" title={log.note}>
                        {log.note || '—'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          {/* Sửa bản ghi: GVCN được sửa tất cả; Lớp trưởng chỉ được sửa lượt chấm do chính mình tạo */}
                          {(userRole !== 'monitor' || (log.reporter && log.reporter.toLowerCase().includes('lớp trưởng'))) && (
                            <button
                              onClick={() => setEditingLog(log)}
                              className="p-1 hover:bg-blue-50 text-blue-600 dark:hover:bg-slate-700 rounded transition cursor-pointer"
                              title="Chỉnh sửa bản ghi"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {log.history && log.history.length > 0 && (
                            <button
                              onClick={() => setHistoryLog(log)}
                              className="p-1 hover:bg-slate-100 text-slate-500 dark:hover:bg-slate-700 rounded transition cursor-pointer"
                              title="Xem lịch sử thay đổi"
                            >
                              <History className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {/* Xóa bản ghi: Chỉ Thầy/Cô được quyền xóa, Lớp trưởng không được xóa */}
                          {userRole !== 'monitor' && (
                            <button
                              onClick={() => setDeletingLogId(log.id)}
                              className="p-1 hover:bg-rose-50 text-rose-600 dark:hover:bg-slate-700 rounded transition cursor-pointer"
                              title="Xóa bản ghi"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* V2 MODAL: SỔ CHẤM ĐIỂM HÔM NAY (Single & Bulk Logging, Search-First, Period Lock Guard) */}
      <DailyLogModalV2
        isOpen={isModalOpen}
        onClose={onCloseModal}
      />

      {/* MODAL: Chỉnh sửa bản ghi */}
      {editingLog && (() => {
        const targetWeek = classConfig.weeks.find((w) => w.startDate <= editingLog.date && editingLog.date <= w.endDate);
        const targetWeekNumber = targetWeek?.weekNumber ?? editingLog.weekNumber;
        const isEditLocked = isPeriodLocked('week', editingLog.weekNumber) || isPeriodLocked('week', targetWeekNumber);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="mobile-dialog-panel bg-white dark:bg-slate-800 rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
                <Edit2 className="h-5 w-5 text-blue-600" />
                <span>Chỉnh Sửa Ghi Nhận Nhật Ký</span>
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Học sinh: <strong className="text-slate-800 dark:text-slate-200">{editingLog.studentName}</strong> (
                {editingLog.studentCode}) • Ngày: {formatVietnameseDate(editingLog.date)} (Tuần {targetWeekNumber})
              </p>

              {isEditLocked && (
                <div className="p-3 mb-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
                  <span>Tuần {targetWeekNumber} đã được Ban Giám Hiệu khóa thi đua. Không thể chỉnh sửa bản ghi này.</span>
                </div>
              )}

              {/* Chuyển đổi loại: Trừ Điểm Vi Phạm vs Cộng Điểm Thưởng */}
              <div className="flex rounded-xl p-1 bg-slate-100 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 mb-3">
                <button
                  type="button"
                  disabled={isEditLocked}
                  onClick={() => setEditingLog({ ...editingLog, type: 'deduct' })}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    editingLog.type === 'deduct'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <span>⛔ Trừ Điểm Vi Phạm</span>
                </button>
                <button
                  type="button"
                  disabled={isEditLocked}
                  onClick={() => setEditingLog({ ...editingLog, type: 'bonus' })}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    editingLog.type === 'bonus'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <span>⭐ Cộng Điểm Thưởng</span>
                </button>
              </div>

              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">
                      {editingLog.type === 'deduct' ? 'Ngày vi phạm' : 'Ngày ghi nhận'}
                    </label>
                    <input
                      type="date"
                      disabled={isEditLocked}
                      value={editingLog.date}
                      onChange={(e) => setEditingLog({ ...editingLog, date: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      Tuần áp dụng (Chuyển tuần)
                    </label>
                    <select
                      disabled={isEditLocked}
                      value={targetWeekNumber}
                      onChange={(e) => {
                        const newW = Number(e.target.value);
                        const targetW = classConfig.weeks.find((w) => w.weekNumber === newW);
                        if (targetW) {
                          const newDate = targetDateForMovedWeek(editingLog.date, targetW);
                          setEditingLog({ ...editingLog, date: newDate, weekNumber: newW });
                        }
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-60 font-medium"
                    >
                      {classConfig.weeks.map((w) => (
                        <option key={w.weekNumber} value={w.weekNumber} disabled={isPeriodLocked('week', w.weekNumber)}>
                          Tuần {w.weekNumber} (Tháng {w.month}){isPeriodLocked('week', w.weekNumber) ? ' [Đã khóa]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold">Tiết / Thời điểm</label>
                    <span className="text-[10px] text-slate-400">2 buổi • 5 tiết/buổi</span>
                  </div>
                  <input
                    type="text"
                    list="edit-school-periods-list"
                    disabled={isEditLocked}
                    value={editingLog.periodOrTime || ''}
                    onChange={(e) => setEditingLog({ ...editingLog, periodOrTime: e.target.value })}
                    placeholder="VD: Tiết 1, Tiết 6 (Tiết 1 Chiều)..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-60"
                  />
                  <datalist id="edit-school-periods-list">
                    {ALL_SCHOOL_PERIODS.map((p) => (
                      <option key={p.value} value={p.value} />
                    ))}
                  </datalist>

                  {/* Quick Select Buttons */}
                  <div className="flex flex-wrap items-center gap-1 mt-1.5 text-[10px]">
                    <span className="font-semibold text-amber-600 dark:text-amber-400">☀️ Sáng:</span>
                    {MORNING_PERIODS.slice(0, 5).map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setEditingLog({ ...editingLog, periodOrTime: p.value })}
                        className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${
                          editingLog.periodOrTime === p.value
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    ))}
                    <span className="font-semibold text-sky-600 dark:text-sky-400 ml-1">🌤️ Chiều:</span>
                    {AFTERNOON_PERIODS.slice(0, 5).map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setEditingLog({ ...editingLog, periodOrTime: p.value })}
                        className={`px-1.5 py-0.5 rounded border transition cursor-pointer ${
                          editingLog.periodOrTime === p.value
                            ? 'bg-sky-500 text-white border-sky-500'
                            : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Mô tả hành vi</label>
                  <input
                    type="text"
                    disabled={isEditLocked}
                    value={editingLog.behaviorDescription}
                    onChange={(e) => setEditingLog({ ...editingLog, behaviorDescription: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-60"
                  />
                </div>

                {/* Chỉnh sửa điểm & Nút chọn nhanh */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold">
                      Điểm mỗi lần ({editingLog.type === 'deduct' ? 'Trừ' : 'Cộng'}) & Số lần
                    </label>
                    <span className="text-[11px] text-slate-500 font-medium">Bấm chọn nhanh điểm dưới</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        disabled={isEditLocked}
                        value={editingLog.scorePerUnit}
                        onChange={(e) => setEditingLog({ ...editingLog, scorePerUnit: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-60 font-bold text-slate-800 dark:text-slate-100"
                        placeholder="Điểm mỗi lần"
                      />
                      <span className="absolute right-3 top-2 text-xs text-slate-400 pointer-events-none">điểm/lần</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        disabled={isEditLocked}
                        value={editingLog.count}
                        onChange={(e) => setEditingLog({ ...editingLog, count: Math.max(1, Number(e.target.value)) })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-60 font-bold text-slate-800 dark:text-slate-100"
                        placeholder="Số lần"
                      />
                      <span className="absolute right-3 top-2 text-xs text-slate-400 pointer-events-none">lần</span>
                    </div>
                  </div>

                  {/* Quick Select Point Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[11px] font-semibold text-slate-500">Mức điểm nhanh:</span>
                    {[0.5, 1, 2, 3, 5, 10].map((pts) => {
                      const isActive = editingLog.scorePerUnit === pts && editingLog.count === 1;
                      return (
                        <button
                          key={pts}
                          type="button"
                          disabled={isEditLocked}
                          onClick={() => setEditingLog({ ...editingLog, scorePerUnit: pts, count: 1 })}
                          className={`px-2.5 py-1 rounded-lg border font-mono font-bold text-xs transition cursor-pointer ${
                            isActive
                              ? editingLog.type === 'deduct'
                                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                : 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 hover:border-blue-400 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {editingLog.type === 'deduct' ? `-${pts}đ` : `+${pts}đ`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Ghi chú</label>
                  <input
                    type="text"
                    disabled={isEditLocked}
                    value={editingLog.note || ''}
                    onChange={(e) => setEditingLog({ ...editingLog, note: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl disabled:opacity-60"
                  />
                </div>

                {/* Tổng điểm trực quan nổi bật */}
                <div
                  className={`p-3.5 rounded-xl border flex justify-between items-center transition ${
                    editingLog.type === 'deduct'
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60'
                  }`}
                >
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-800 dark:text-slate-100 text-xs">
                      Tổng điểm sau chỉnh sửa cập nhật vào sổ:
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      = {formatVietnameseNumber(editingLog.scorePerUnit)}đ × {editingLog.count} lần
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono font-black text-2xl ${
                        editingLog.type === 'deduct' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {editingLog.type === 'deduct' ? '-' : '+'}
                      {formatVietnameseNumber(editingLog.scorePerUnit * editingLog.count)}đ
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingLog(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={isEditLocked || isUpdating}
                  onClick={async () => {
                    if (isEditLocked || isUpdating) return;
                    setIsUpdating(true);
                    try {
                      await updateDisciplineLog(
                        editingLog.id,
                        {
                          date: editingLog.date,
                          weekNumber: editingLog.weekNumber,
                          behaviorDescription: editingLog.behaviorDescription,
                          scorePerUnit: editingLog.scorePerUnit,
                          count: editingLog.count,
                          periodOrTime: editingLog.periodOrTime,
                          note: editingLog.note,
                          type: editingLog.type,
                        },
                        classConfig.homeroomTeacher
                      );
                      const sign = editingLog.type === 'deduct' ? '-' : '+';
                      const pts = formatVietnameseNumber(editingLog.scorePerUnit * editingLog.count);
                      setToastNotice(`✅ Đã cập nhật điểm thành công: ${editingLog.studentName} (${sign}${pts}đ)!`);
                      setTimeout(() => setToastNotice(null), 3000);
                      setEditingLog(null);
                    } catch (e) {
                      alert('Lỗi cập nhật: ' + (e as Error).message);
                    } finally {
                      setIsUpdating(false);
                    }
                  }}
                  className="px-5 py-2.5 bg-blue-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold hover:bg-blue-500 cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <Check className="h-4 w-4" />
                  <span>{isUpdating ? 'Đang lưu...' : 'Cập nhật bản ghi'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: Lịch sử chỉnh sửa */}
      {historyLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="mobile-dialog-panel bg-white dark:bg-slate-800 rounded-2xl max-w-lg w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <History className="h-4 w-4 text-blue-600" />
                <span>Lịch Sử Thao Tác Bản Ghi</span>
              </h3>
              <button onClick={() => setHistoryLog(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
              {historyLog.history?.map((entry, i) => (
                <div key={i} className="p-3 bg-slate-50 dark:bg-slate-750 rounded-xl text-xs space-y-1">
                  <div className="flex items-center justify-between text-slate-500 font-mono text-[11px]">
                    <span>{formatVietnameseDate(entry.timestamp)} {entry.timestamp.slice(11, 16)}</span>
                    <span className="font-bold text-blue-600">{entry.editorName}</span>
                  </div>
                  {entry.previousValue && (
                    <p className="text-slate-500 line-through">Cũ: {entry.previousValue}</p>
                  )}
                  <p className="text-slate-800 dark:text-slate-200 font-medium">Mới: {entry.newValue}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end">
              <button
                onClick={() => setHistoryLog(null)}
                className="px-4 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Xác nhận xóa bản ghi */}
      {deletingLogId && (() => {
        const targetLog = disciplineLogs.find((l) => l.id === deletingLogId);
        const isDeleteLocked = targetLog ? isPeriodLocked('week', targetLog.weekNumber) : false;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="mobile-dialog-panel bg-white dark:bg-slate-800 rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 text-center">
              <AlertTriangle className="h-10 w-10 text-rose-500 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Xóa bản ghi nhật ký?</h3>

              {isDeleteLocked ? (
                <div className="p-3 my-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 text-left flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-rose-500" />
                  <span>Tuần {targetLog?.weekNumber} đã được Ban Giám Hiệu khóa thi đua. Không thể xóa bản ghi này.</span>
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Điểm rèn luyện của học sinh và tổng kết tuần/tháng sẽ tự động được tính toán lại ngay sau khi xóa.
                </p>
              )}

              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingLogId(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {isDeleteLocked ? 'Đóng' : 'Hủy'}
                </button>
                {!isDeleteLocked && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDisciplineLog(deletingLogId, classConfig.homeroomTeacher);
                      setDeletingLogId(null);
                    }}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Đồng ý xóa
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Công cụ phụ: Tra cứu phụ huynh, Đề nghị điều chỉnh, Thùng rác */}
      <FamilyManagement />

      {/* MODAL: Tải lên nhật ký lỗi từ Excel/CSV */}
      <ImportDisciplineLogsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />

      <ClearWeekLogsModal
        isOpen={isClearWeekModalOpen}
        onClose={() => setIsClearWeekModalOpen(false)}
        initialWeekNumber={filterWeek !== 'all' ? filterWeek : undefined}
        onDeleted={(weekNum, deletedCount) => {
          setToastNotice(`Đã xóa ${deletedCount} bản ghi trong Tuần ${weekNum} (đã chuyển vào Thùng rác).`);
          setTimeout(() => setToastNotice(null), 5000);
        }}
      />

      {/* Toast Notice */}
      {toastNotice && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 text-sm font-semibold animate-in fade-in slide-in-from-bottom-3 duration-200">
          <Check className="h-4 w-4 text-white" />
          <span>{toastNotice}</span>
          <button onClick={() => setToastNotice(null)} className="ml-2 text-emerald-200 hover:text-white cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
