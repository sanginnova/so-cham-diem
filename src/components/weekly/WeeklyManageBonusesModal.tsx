import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertTriangle,
  Award,
  ArrowRightLeft,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Edit3,
  Lock,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { ClassConfig, DisciplineLog, Student } from '../../types';
import { formatVietnameseDate, formatVietnameseNumber } from '../../lib/utils';

interface WeeklyManageBonusesModalProps {
  isOpen: boolean;
  initialStudentFilter: string;
  selectedWeek: number;
  classConfig: ClassConfig;
  students: Student[];
  disciplineLogs: DisciplineLog[];
  weeklyBonusLogs: DisciplineLog[];
  activeActorName: string;
  isPeriodLocked: (type: 'week' | 'month' | 'semester', value: number) => boolean;
  updateDisciplineLog: (id: string, updates: Partial<DisciplineLog>, actor: string) => Promise<void>;
  deleteDisciplineLog: (id: string, actor: string) => Promise<void>;
  batchMoveDisciplineLogsToWeek: (
    logIds: string[],
    targetWeek: number,
    actor: string,
    customNote?: string
  ) => Promise<{ movedCount: number; errors: string[] }>;
  onNotify: (message: string) => void;
  onClose: () => void;
}

export const WeeklyManageBonusesModal: React.FC<WeeklyManageBonusesModalProps> = ({
  isOpen,
  initialStudentFilter,
  selectedWeek,
  classConfig,
  students,
  disciplineLogs,
  weeklyBonusLogs,
  activeActorName,
  isPeriodLocked,
  updateDisciplineLog,
  deleteDisciplineLog,
  batchMoveDisciplineLogsToWeek,
  onNotify,
  onClose,
}) => {
  const [manageBonusSearch, setManageBonusSearch] = useState('');
  const [manageBonusFilterType, setManageBonusFilterType] = useState<'all' | 'achievement' | 'regular'>('all');
  const [manageStudentFilter, setManageStudentFilter] = useState<string>(initialStudentFilter || 'all');
  const [selectedBonusLogIds, setSelectedBonusLogIds] = useState<Set<string>>(new Set());
  const [movingBonusLogs, setMovingBonusLogs] = useState<DisciplineLog[] | null>(null);
  const [targetMoveWeek, setTargetMoveWeek] = useState<number>(() => {
    const nextWeek = selectedWeek + 1;
    return classConfig.weeks.some((w) => w.weekNumber === nextWeek) ? nextWeek : 1;
  });
  const [customMoveNote, setCustomMoveNote] = useState<string>('');
  const [isMovingBonus, setIsMovingBonus] = useState<boolean>(false);
  const [editingBonusLog, setEditingBonusLog] = useState<{
    id: string;
    studentName: string;
    studentCode: string;
    score: number;
    title: string;
    note: string;
    isAchievement: boolean;
    targetWeekNumber: number;
  } | null>(null);
  const [deletingBonusLog, setDeletingBonusLog] = useState<{
    id: string;
    studentName: string;
    score: number;
    title: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setManageStudentFilter(initialStudentFilter || 'all');
      setManageBonusFilterType('all');
      setManageBonusSearch('');
      setSelectedBonusLogIds(new Set());
      setMovingBonusLogs(null);
      setEditingBonusLog(null);
      setDeletingBonusLog(null);
    }
  }, [isOpen, initialStudentFilter]);

  const studentsWithWeeklyBonus = useMemo(() => {
    const studentIds = new Set(weeklyBonusLogs.map((l) => l.studentId));
    return students.filter((s) => studentIds.has(s.id));
  }, [weeklyBonusLogs, students]);

  const filteredBonusLogs = useMemo(() => {
    return weeklyBonusLogs.filter((log) => {
      if (manageStudentFilter !== 'all' && log.studentId !== manageStudentFilter) {
        return false;
      }
      const isAch =
        log.behaviorCode.startsWith('TT_') ||
        log.behaviorDescription.includes('[Thành tích');
      if (manageBonusFilterType === 'achievement' && !isAch) return false;
      if (manageBonusFilterType === 'regular' && isAch) return false;

      if (manageBonusSearch.trim()) {
        const query = manageBonusSearch.toLowerCase().trim();
        const matchesName = log.studentName.toLowerCase().includes(query);
        const matchesCode = log.studentCode.toLowerCase().includes(query);
        const matchesDesc = log.behaviorDescription.toLowerCase().includes(query);
        const matchesNote = (log.note || '').toLowerCase().includes(query);
        if (!matchesName && !matchesCode && !matchesDesc && !matchesNote) {
          return false;
        }
      }
      return true;
    });
  }, [weeklyBonusLogs, manageStudentFilter, manageBonusFilterType, manageBonusSearch]);

  const handleStartEditBonus = (log: DisciplineLog) => {
    const isAch =
      log.behaviorCode.startsWith('TT_') ||
      log.behaviorDescription.includes('[Thành tích');
    const cleanTitle = log.behaviorDescription
      .replace(/\[Thành tích (tuần|tháng)\]\s*/g, '')
      .trim();

    setEditingBonusLog({
      id: log.id,
      studentName: log.studentName,
      studentCode: log.studentCode,
      score: log.scorePerUnit ?? log.totalScore,
      title: cleanTitle,
      note: log.note || '',
      isAchievement: isAch,
      targetWeekNumber: log.weekNumber,
    });
  };

  const handleSaveEditBonus = async () => {
    if (!editingBonusLog) return;
    const originalLog = disciplineLogs.find((l) => l.id === editingBonusLog.id);
    if (!originalLog) return;

    const newScore = Number(editingBonusLog.score) || 1.0;
    const rawTitle = editingBonusLog.title.trim() || 'Khen thưởng thành tích tuần';
    const finalDescription = editingBonusLog.isAchievement
      ? (rawTitle.startsWith('[Thành tích tuần]') ? rawTitle : `[Thành tích tuần] ${rawTitle}`)
      : rawTitle;

    const weekChanged = editingBonusLog.targetWeekNumber !== originalLog.weekNumber;

    if (weekChanged) {
      await updateDisciplineLog(
        editingBonusLog.id,
        {
          scorePerUnit: newScore,
          totalScore: newScore,
          behaviorDescription: finalDescription,
          note: editingBonusLog.note.trim() || undefined,
          weekNumber: editingBonusLog.targetWeekNumber,
        },
        classConfig.homeroomTeacher || 'GVCN'
      );
      onNotify(
        `Đã lưu và chuyển điểm thưởng (+${newScore}đ) của học sinh ${editingBonusLog.studentName} sang Tuần ${editingBonusLog.targetWeekNumber}!`
      );
    } else {
      await updateDisciplineLog(
        editingBonusLog.id,
        {
          scorePerUnit: newScore,
          totalScore: newScore,
          behaviorDescription: finalDescription,
          note: editingBonusLog.note.trim() || undefined,
        },
        classConfig.homeroomTeacher || 'GVCN'
      );
      onNotify(`Đã cập nhật điểm thưởng của học sinh ${editingBonusLog.studentName} (+${newScore}đ)!`);
    }

    setEditingBonusLog(null);
  };

  const handleStartMoveBonus = (logs: DisciplineLog[]) => {
    if (!logs || logs.length === 0) return;
    const nextW = selectedWeek + 1;
    const defaultTarget = classConfig.weeks.some((w) => w.weekNumber === nextW && !isPeriodLocked('week', w.weekNumber))
      ? nextW
      : classConfig.weeks.find((w) => w.weekNumber !== selectedWeek && !isPeriodLocked('week', w.weekNumber))?.weekNumber || selectedWeek;

    setTargetMoveWeek(defaultTarget);
    setCustomMoveNote('');
    setMovingBonusLogs(logs);
  };

  const handleConfirmMoveBonus = async () => {
    if (!movingBonusLogs || movingBonusLogs.length === 0) return;
    if (targetMoveWeek === selectedWeek) {
      alert('Vui lòng chọn tuần khác với tuần hiện tại!');
      return;
    }
    if (isPeriodLocked('week', targetMoveWeek)) {
      alert(`Tuần ${targetMoveWeek} đã khóa thi đua. Không thể chuyển vào tuần này.`);
      return;
    }

    setIsMovingBonus(true);
    try {
      const ids = movingBonusLogs.map((l) => l.id);
      const res = await batchMoveDisciplineLogsToWeek(
        ids,
        targetMoveWeek,
        activeActorName,
        customMoveNote.trim() || undefined
      );

      const totalScore = movingBonusLogs.reduce((sum, l) => sum + l.totalScore, 0);
      setMovingBonusLogs(null);
      setSelectedBonusLogIds(new Set());

      if (res.errors.length > 0) {
        onNotify(
          `Đã chuyển ${res.movedCount}/${ids.length} điểm thưởng sang Tuần ${targetMoveWeek}. Lỗi: ${res.errors[0]}`
        );
      } else {
        onNotify(
          `Đã di chuyển thành công ${res.movedCount} điểm thưởng (+${formatVietnameseNumber(totalScore)}đ) từ Tuần ${selectedWeek} sang Tuần ${targetMoveWeek}!`
        );
      }
    } catch (err: any) {
      alert('Lỗi di chuyển điểm thưởng: ' + (err.message || String(err)));
    } finally {
      setIsMovingBonus(false);
    }
  };

  const handleConfirmDeleteBonus = async () => {
    if (!deletingBonusLog) return;
    await deleteDisciplineLog(deletingBonusLog.id, classConfig.homeroomTeacher || 'GVCN');
    const msg = `Đã xóa điểm thưởng (+${deletingBonusLog.score}đ) của học sinh ${deletingBonusLog.studentName}!`;
    setDeletingBonusLog(null);
    onNotify(msg);
  };

  if (!isOpen) return null;

  return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="h-5 w-5 text-amber-600" />
                  <span>Quản Lý, Chuyển & Sửa / Xóa Điểm Thưởng Tuần {selectedWeek}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Di chuyển điểm thưởng sang tuần khác, điều chỉnh số điểm hoặc xóa / thu hồi điểm thưởng đã ghi nhận
                </p>
              </div>
              <button
                onClick={() => {
                  onClose();
                  setEditingBonusLog(null);
                  setMovingBonusLogs(null);
                  setDeletingBonusLog(null);
                  setSelectedBonusLogIds(new Set());
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Sub-Panel: Chỉnh Sửa Điểm Thưởng */}
            {editingBonusLog && (
              <div className="my-3 p-4 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/80 rounded-xl space-y-3 shrink-0 animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-2 border-b border-amber-200 dark:border-amber-800">
                  <span className="font-bold text-xs text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                    <Edit3 className="h-4 w-4 text-amber-600" />
                    Chỉnh sửa điểm thưởng: <strong>{editingBonusLog.studentName}</strong> ({editingBonusLog.studentCode})
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-200/70 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 font-semibold">
                    {editingBonusLog.isAchievement ? 'Thành tích tuần' : 'Điểm cộng nề nếp'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                      Tên danh hiệu / Nội dung khen thưởng *
                    </label>
                    <input
                      type="text"
                      value={editingBonusLog.title}
                      onChange={(e) =>
                        setEditingBonusLog({ ...editingBonusLog, title: e.target.value })
                      }
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-750 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 font-medium"
                      placeholder="vd: Tuyên dương hoa điểm 10, giải bơi lội..."
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                      Mức điểm thưởng (+đ) *
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      max="100"
                      value={editingBonusLog.score}
                      onChange={(e) =>
                        setEditingBonusLog({
                          ...editingBonusLog,
                          score: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-750 border border-slate-300 dark:border-slate-600 rounded-lg text-emerald-600 font-bold font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                      Tuần áp dụng (Chuyển tuần)
                    </label>
                    <select
                      value={editingBonusLog.targetWeekNumber}
                      onChange={(e) =>
                        setEditingBonusLog({
                          ...editingBonusLog,
                          targetWeekNumber: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-750 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 font-medium"
                    >
                      {classConfig.weeks.map((w) => (
                        <option
                          key={w.weekNumber}
                          value={w.weekNumber}
                          disabled={isPeriodLocked('week', w.weekNumber) && w.weekNumber !== editingBonusLog.targetWeekNumber}
                        >
                          Tuần {w.weekNumber} (Tháng {w.month})
                          {w.weekNumber === selectedWeek ? ' - Hiện tại' : ''}
                          {isPeriodLocked('week', w.weekNumber) ? ' - [Đã khóa]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                      Ghi chú cụ thể
                    </label>
                    <input
                      type="text"
                      value={editingBonusLog.note}
                      onChange={(e) =>
                        setEditingBonusLog({ ...editingBonusLog, note: e.target.value })
                      }
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-750 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100"
                      placeholder="Ghi chú thêm về thành tích hoặc lý do khen thưởng..."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-amber-200/70 dark:border-amber-800/80">
                  <button
                    type="button"
                    onClick={() => setEditingBonusLog(null)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy chỉnh sửa
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEditBonus}
                    className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    Lưu thay đổi
                  </button>
                </div>
              </div>
            )}

            {/* Sub-Panel: Xác Nhận Di Chuyển Điểm Thưởng Tuần */}
            {movingBonusLogs && (
              <div className="my-3 p-4 bg-blue-50/90 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-700 rounded-xl space-y-3 shrink-0 animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-2 border-b border-blue-200 dark:border-blue-800">
                  <span className="font-bold text-xs text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                    <ArrowRightLeft className="h-4 w-4 text-blue-600" />
                    Di chuyển {movingBonusLogs.length} điểm thưởng từ Tuần {selectedWeek} sang tuần khác
                  </span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-blue-200/80 text-blue-900 dark:bg-blue-900/60 dark:text-blue-200 font-bold">
                    Tổng +{formatVietnameseNumber(movingBonusLogs.reduce((acc, l) => acc + l.totalScore, 0))}đ
                  </span>
                </div>

                <div className="max-h-28 overflow-y-auto space-y-1 text-xs pr-1 scrollbar-thin">
                  {movingBonusLogs.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between bg-white dark:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-blue-100 dark:border-blue-900 text-[11px]"
                    >
                      <div className="truncate pr-2">
                        <strong>{l.studentName}</strong> ({l.studentCode}) •{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          {l.behaviorDescription.replace(/\[Thành tích (tuần|tháng)\]\s*/g, '')}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                        +{formatVietnameseNumber(l.totalScore)}đ
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                      Chọn tuần đích muốn chuyển đến *
                    </label>
                    <select
                      value={targetMoveWeek}
                      onChange={(e) => setTargetMoveWeek(Number(e.target.value))}
                      disabled={isMovingBonus}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-750 border border-blue-300 dark:border-blue-700 rounded-xl text-slate-800 dark:text-slate-100 font-semibold text-xs"
                    >
                      {classConfig.weeks.map((w) => {
                        const isCur = w.weekNumber === selectedWeek;
                        const isLock = isPeriodLocked('week', w.weekNumber);
                        return (
                          <option key={w.weekNumber} value={w.weekNumber} disabled={isCur || isLock}>
                            Tuần {w.weekNumber} (Tháng {w.month}: {formatVietnameseDate(w.startDate)} - {formatVietnameseDate(w.endDate)})
                            {isCur ? ' • (Tuần hiện tại)' : ''}
                            {isLock ? ' • [Đã khóa]' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                      Lý do / Ghi chú di chuyển (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={customMoveNote}
                      onChange={(e) => setCustomMoveNote(e.target.value)}
                      disabled={isMovingBonus}
                      placeholder="VD: Chuyển thưởng theo đề xuất GVCN / bù điểm..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-750 border border-blue-300 dark:border-blue-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-blue-700 dark:text-blue-300 bg-blue-100/60 dark:bg-blue-900/30 p-2 rounded-lg">
                  💡 Điểm thưởng sẽ được chuyển khỏi bảng điểm Tuần {selectedWeek} và cộng ngay vào Tuần {targetMoveWeek}. Bảng tổng kết và xếp loại của học sinh sẽ tự động cập nhật ngay lập tức.
                </p>

                <div className="flex justify-end gap-2 pt-1 border-t border-blue-200 dark:border-blue-800">
                  <button
                    type="button"
                    disabled={isMovingBonus}
                    onClick={() => setMovingBonusLogs(null)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="button"
                    disabled={isMovingBonus || targetMoveWeek === selectedWeek || isPeriodLocked('week', targetMoveWeek)}
                    onClick={handleConfirmMoveBonus}
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-sm transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>{isMovingBonus ? 'Đang chuyển…' : `Xác nhận chuyển sang Tuần ${targetMoveWeek}`}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Sub-Panel: Xác Nhận Xóa Điểm Thưởng */}
            {deletingBonusLog && (
              <div className="my-3 p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-xl space-y-2 shrink-0 animate-in fade-in duration-200">
                <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 font-bold text-xs">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>Xác nhận xóa / thu hồi điểm thưởng</span>
                </div>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Bạn có chắc chắn muốn xóa điểm thưởng <strong>+{deletingBonusLog.score}đ</strong> ({deletingBonusLog.title}) của học sinh <strong>{deletingBonusLog.studentName}</strong>?
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Lưu ý: Sau khi xóa, tổng điểm và xếp loại tuần {selectedWeek} của học sinh sẽ tự động được tính toán lại ngay lập tức.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDeletingBonusLog(null)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 rounded-lg text-xs font-semibold"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteBonus}
                    className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold shadow-sm transition active:scale-95"
                  >
                    Xác nhận xóa vĩnh viễn
                  </button>
                </div>
              </div>
            )}

            {/* Batch Action Bar */}
            {selectedBonusLogIds.size > 0 && !movingBonusLogs && !editingBonusLog && !deletingBonusLog && (
              <div className="my-2 p-2.5 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-xl text-xs flex items-center justify-between gap-2 shrink-0 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0" />
                  <span>Đã chọn {selectedBonusLogIds.size} điểm thưởng</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const logsToMove = weeklyBonusLogs.filter((l) => selectedBonusLogIds.has(l.id));
                      handleStartMoveBonus(logsToMove);
                    }}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>Chuyển {selectedBonusLogIds.size} mục sang tuần khác</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBonusLogIds(new Set())}
                    className="px-2 py-1 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold cursor-pointer"
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>
            )}

            {/* Search and Filters Bar */}
            <div className="space-y-2 shrink-0 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {/* Search */}
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Tìm theo tên học sinh, mã HS, nội dung..."
                    value={manageBonusSearch}
                    onChange={(e) => setManageBonusSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>

                {/* Filter by Student */}
                <div>
                  <select
                    value={manageStudentFilter}
                    onChange={(e) => setManageStudentFilter(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold"
                  >
                    <option value="all">-- Xem tất cả học sinh được thưởng ({weeklyBonusLogs.length} bản ghi) --</option>
                    {studentsWithWeeklyBonus.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.studentCode} - {s.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Type Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] font-semibold">
                <span className="text-slate-400 font-normal shrink-0">Loại:</span>
                <button
                  type="button"
                  onClick={() => setManageBonusFilterType('all')}
                  className={`px-2.5 py-1 rounded-lg transition shrink-0 ${
                    manageBonusFilterType === 'all'
                      ? 'bg-amber-600 text-white font-bold'
                      : 'bg-slate-100 dark:bg-slate-750 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Tất cả ({weeklyBonusLogs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setManageBonusFilterType('achievement')}
                  className={`px-2.5 py-1 rounded-lg transition shrink-0 ${
                    manageBonusFilterType === 'achievement'
                      ? 'bg-amber-600 text-white font-bold'
                      : 'bg-slate-100 dark:bg-slate-750 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Thành tích tuần 🏆 ({weeklyBonusLogs.filter((l) => l.behaviorCode.startsWith('TT_') || l.behaviorDescription.includes('[Thành tích')).length})
                </button>
                <button
                  type="button"
                  onClick={() => setManageBonusFilterType('regular')}
                  className={`px-2.5 py-1 rounded-lg transition shrink-0 ${
                    manageBonusFilterType === 'regular'
                      ? 'bg-amber-600 text-white font-bold'
                      : 'bg-slate-100 dark:bg-slate-750 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Điểm cộng nề nếp ({weeklyBonusLogs.filter((l) => !l.behaviorCode.startsWith('TT_') && !l.behaviorDescription.includes('[Thành tích')).length})
                </button>
              </div>

              {filteredBonusLogs.length > 0 && (
                <div className="flex items-center justify-between text-xs pt-0.5 px-0.5">
                  <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none font-medium">
                    <input
                      type="checkbox"
                      checked={filteredBonusLogs.length > 0 && filteredBonusLogs.every((l) => selectedBonusLogIds.has(l.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedBonusLogIds(new Set(filteredBonusLogs.map((l) => l.id)));
                        } else {
                          setSelectedBonusLogIds(new Set());
                        }
                      }}
                      className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>Chọn tất cả ({filteredBonusLogs.length} bản ghi)</span>
                  </label>
                  {selectedBonusLogIds.size > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const logsToMove = weeklyBonusLogs.filter((l) => selectedBonusLogIds.has(l.id));
                        handleStartMoveBonus(logsToMove);
                      }}
                      className="text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1 text-[11px] cursor-pointer"
                    >
                      <ArrowRightLeft className="h-3 w-3" />
                      <span>Chuyển {selectedBonusLogIds.size} mục đã chọn sang tuần khác</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* List of Bonus Logs */}
            <div className="flex-1 overflow-y-auto min-h-[220px] max-h-[420px] pr-1 space-y-2 scrollbar-thin mt-2">
              {filteredBonusLogs.length === 0 ? (
                <div className="py-12 text-center text-slate-400 space-y-2">
                  <Award className="h-10 w-10 mx-auto text-slate-300 dark:text-slate-600" />
                  <p className="text-xs">
                    {weeklyBonusLogs.length === 0
                      ? `Chưa có điểm thưởng nào được ghi nhận trong tuần ${selectedWeek}.`
                      : 'Không tìm thấy bản ghi điểm thưởng nào khớp với bộ lọc hiện tại.'}
                  </p>
                </div>
              ) : (
                filteredBonusLogs.map((log) => {
                  const isAch =
                    log.behaviorCode.startsWith('TT_') ||
                    log.behaviorDescription.includes('[Thành tích');
                  const cleanTitle = log.behaviorDescription
                    .replace(/\[Thành tích (tuần|tháng)\]\s*/g, '')
                    .trim();

                  return (
                    <div
                      key={log.id}
                      className={`p-3 hover:bg-amber-50/40 dark:hover:bg-amber-950/20 border rounded-xl transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        selectedBonusLogIds.has(log.id)
                          ? 'border-blue-400 dark:border-blue-600 bg-blue-50/40 dark:bg-blue-950/30'
                          : 'bg-slate-50 dark:bg-slate-750/70 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={selectedBonusLogIds.has(log.id)}
                          onChange={(e) => {
                            const next = new Set(selectedBonusLogIds);
                            if (e.target.checked) next.add(log.id);
                            else next.delete(log.id);
                            setSelectedBonusLogIds(next);
                          }}
                          className="mt-1 rounded text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                          title="Chọn để chuyển sang tuần khác"
                        />
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs text-slate-900 dark:text-white">
                              {log.studentName}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 font-medium">
                              ({log.studentCode})
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isAch
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                              }`}
                            >
                              {isAch ? '🏆 Thành tích tuần' : '⭐ Điểm cộng nề nếp'}
                            </span>
                          </div>

                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {cleanTitle}
                          </p>

                          {log.note && (
                            <p className="text-[11px] text-slate-500 italic">
                              Ghi chú: {log.note}
                            </p>
                          )}

                          <div className="text-[10px] text-slate-400 flex items-center gap-2 flex-wrap">
                            <span>Ngày: {formatVietnameseDate(log.date)}</span>
                            <span>•</span>
                            <span>{log.periodOrTime || `Tuần ${selectedWeek}`}</span>
                            <span>•</span>
                            <span>Người ghi: {log.reporter || 'GVCN'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                        <span className="font-mono font-bold text-base text-emerald-600 dark:text-emerald-400">
                          +{formatVietnameseNumber(log.totalScore)}đ
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStartMoveBonus([log])}
                            className="p-1.5 text-blue-600 hover:bg-blue-100 dark:text-blue-400 dark:hover:bg-blue-900/50 rounded-lg transition cursor-pointer"
                            title="Di chuyển điểm thưởng này sang tuần khác"
                          >
                            <ArrowRightLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEditBonus(log)}
                            className="p-1.5 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50 rounded-lg transition cursor-pointer"
                            title="Sửa số điểm hoặc nội dung khen thưởng"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeletingBonusLog({
                                id: log.id,
                                studentName: log.studentName,
                                score: log.totalScore,
                                title: cleanTitle,
                              })
                            }
                            className="p-1.5 text-rose-600 hover:bg-rose-100 dark:text-rose-400 dark:hover:bg-rose-950/60 rounded-lg transition cursor-pointer"
                            title="Xóa điểm thưởng này"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between shrink-0 text-xs">
              <span className="text-slate-500 font-medium">
                Tổng cộng: <strong>{filteredBonusLogs.length}</strong> bản ghi (
                <span className="text-emerald-600 font-bold font-mono">
                  +{formatVietnameseNumber(
                    filteredBonusLogs.reduce((acc, curr) => acc + curr.totalScore, 0)
                  )}đ
                </span>
                )
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setEditingBonusLog(null);
                  setDeletingBonusLog(null);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl font-semibold transition"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>

  );
};
