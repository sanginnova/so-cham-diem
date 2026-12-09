import React from 'react';
import { CheckCircle2, X, Zap } from 'lucide-react';
import type { AchievementBonusRule, StudentWeeklySummary } from '../../types';

interface WeeklyAutoAwardModalProps {
  selectedWeek: number;
  rule: AchievementBonusRule;
  eligibleStudents: StudentWeeklySummary[];
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export const WeeklyAutoAwardModal: React.FC<WeeklyAutoAwardModalProps> = ({
  selectedWeek,
  rule,
  eligibleStudents,
  onClose,
  onConfirm,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-500" />
            <span>Xét Thưởng Tự Động: {rule.title}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            Tìm thấy <strong>{eligibleStudents.length} học sinh</strong> trong tuần {selectedWeek} đi học chuyên cần đầy đủ và chấp hành nề nếp gương mẫu (không nghỉ học, không có vi phạm).
          </p>

          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-1">
            <p className="font-semibold text-amber-900 dark:text-amber-200">
              Quy chế áp dụng: [{rule.code}] {rule.title}
            </p>
            <p className="text-amber-800 dark:text-amber-300">
              Mức điểm thưởng cộng: <strong>+{rule.bonusScore} điểm</strong> vào tổng kết tuần {selectedWeek}.
            </p>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
              Danh sách {eligibleStudents.length} học sinh được trao thưởng:
            </label>
            <div className="max-h-40 overflow-y-auto bg-slate-50 dark:bg-slate-750 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 grid grid-cols-2 gap-1.5 scrollbar-thin">
              {eligibleStudents.map((s, idx) => (
                <div key={s.studentId} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">
                    {idx + 1}. {s.fullName}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => onConfirm().catch((e) => alert(e.message || String(e)))}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer"
          >
            Xác nhận trao thưởng ({eligibleStudents.length} HS)
          </button>
        </div>
      </div>
    </div>
  );
};
