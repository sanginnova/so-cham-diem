import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Lock, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isMonthlyBonus } from '../lib/scoreBreakdown';
import { currentSchoolWeek } from '../lib/weeklyPeriod';
import { formatVietnameseDate } from '../lib/utils';

interface ClearWeekLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialWeekNumber?: number;
  onDeleted?: (weekNumber: number, deletedCount: number) => void;
}

export const ClearWeekLogsModal: React.FC<ClearWeekLogsModalProps> = ({
  isOpen,
  onClose,
  initialWeekNumber,
  onDeleted,
}) => {
  const {
    classConfig,
    disciplineLogs,
    userRole,
    activeAccount,
    isPeriodLocked,
    deleteWeekDisciplineLogs,
  } = useApp();

  const defaultWeek = useMemo(() => {
    if (initialWeekNumber) return initialWeekNumber;
    return currentSchoolWeek(classConfig.weeks)?.weekNumber ?? 1;
  }, [initialWeekNumber, classConfig.weeks]);

  const [targetWeek, setTargetWeek] = useState<number>(defaultWeek);
  const [isDeleting, setIsDeleting] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTargetWeek(defaultWeek);
      setErrorMsg(null);
      setProgressText(null);
      setIsDeleting(false);
    }
  }, [isOpen, defaultWeek]);

  const weekInfo = useMemo(
    () => classConfig.weeks.find((w) => w.weekNumber === targetWeek) || null,
    [classConfig.weeks, targetWeek]
  );

  const weekTargetLogs = useMemo(
    () => disciplineLogs.filter((l) => l.weekNumber === targetWeek && !isMonthlyBonus(l)),
    [disciplineLogs, targetWeek]
  );

  const deductCount = useMemo(
    () => weekTargetLogs.filter((l) => l.type === 'deduct').length,
    [weekTargetLogs]
  );
  const bonusCount = weekTargetLogs.length - deductCount;

  const isLocked = useMemo(() => {
    if (isPeriodLocked('week', targetWeek)) return true;
    const monthToCheck = weekInfo?.month;
    if (monthToCheck && isPeriodLocked('month', monthToCheck)) return true;
    if (monthToCheck) {
      const sem = classConfig.semester1Months.includes(monthToCheck) ? 1 : 2;
      if (isPeriodLocked('semester', sem)) return true;
    }
    return false;
  }, [isPeriodLocked, targetWeek, weekInfo, classConfig.semester1Months]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (isDeleting || weekTargetLogs.length === 0 || isLocked || userRole === 'monitor') return;
    setErrorMsg(null);
    setProgressText(`Đang xóa 0 / ${weekTargetLogs.length} bản ghi...`);
    setIsDeleting(true);
    try {
      const editor = activeAccount?.displayName || classConfig.homeroomTeacher || 'GVCN';
      const { deletedCount } = await deleteWeekDisciplineLogs(targetWeek, editor, (done, total) => {
        setProgressText(`Đang xóa ${done} / ${total} bản ghi...`);
      });
      if (onDeleted) onDeleted(targetWeek, deletedCount);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi khi xóa dữ liệu tuần.');
    } finally {
      setIsDeleting(false);
      setProgressText(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Xóa toàn bộ dữ liệu trong tuần
              </h3>
              <p className="text-xs text-slate-500">
                Lớp {classConfig.className} • Năm học {classConfig.schoolYear}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Select Week */}
        <div className="text-xs space-y-1.5">
          <label className="block font-bold text-slate-700 dark:text-slate-300">
            Chọn tuần cần xóa dữ liệu:
          </label>
          <select
            value={targetWeek}
            onChange={(e) => {
              setTargetWeek(Number(e.target.value));
              setErrorMsg(null);
            }}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold text-slate-800 dark:text-slate-100"
          >
            {classConfig.weeks.map((w) => {
              const countInW = disciplineLogs.filter(
                (l) => l.weekNumber === w.weekNumber && !isMonthlyBonus(l)
              ).length;
              return (
                <option key={w.weekNumber} value={w.weekNumber}>
                  Tuần {w.weekNumber} (Tháng {w.month}: {formatVietnameseDate(w.startDate).slice(0, 5)} – {formatVietnameseDate(w.endDate).slice(0, 5)}) — {countInW} bản ghi
                </option>
              );
            })}
          </select>
        </div>

        {/* Summary & Warning */}
        {isLocked ? (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <Lock className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Tuần {targetWeek} (hoặc tháng/học kỳ tương ứng) đã được khóa thi đua. Không thể xóa dữ liệu.
            </span>
          </div>
        ) : weekTargetLogs.length === 0 ? (
          <div className="p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300">
            Tuần {targetWeek} hiện <strong>không có bản ghi nào</strong> cần xóa.
          </div>
        ) : (
          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs space-y-1.5 text-amber-950 dark:text-amber-200">
            <div className="font-bold flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Sẽ xóa toàn bộ {weekTargetLogs.length} bản ghi đã nhập trong Tuần {targetWeek}!
              </span>
            </div>
            <p>
              Bao gồm: <strong>{deductCount} lượt vi phạm (điểm trừ)</strong> và{' '}
              <strong>{bonusCount} lượt khen thưởng (điểm cộng)</strong>.
            </p>
            <p className="text-[11px] text-amber-800 dark:text-amber-300">
              * Các bản ghi sau khi xóa được lưu vào <strong>Thùng rác</strong> tại mục Nhật ký hằng ngày để Thầy/Cô có thể khôi phục lại nếu cần.
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Hủy
          </button>
          {!isLocked && weekTargetLogs.length > 0 && userRole !== 'monitor' && (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isDeleting}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
            >
              {isDeleting
                ? progressText || 'Đang xóa...'
                : `Xác nhận xóa ${weekTargetLogs.length} bản ghi`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
