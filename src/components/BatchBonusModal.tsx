import React, { useEffect, useMemo, useState } from 'react';
import { Award, Search, Users, X } from 'lucide-react';
import type { AchievementBonusRule, BehaviorCategory, Student } from '../types';
import { compareVietnameseNames, formatVietnameseNumber, removeVietnameseAccents } from '../lib/utils';

export interface BatchBonusSubmitPayload {
  studentIds: string[];
  rule?: AchievementBonusRule;
  behaviorCategory?: BehaviorCategory;
  customScore: number;
  customNote: string;
}

interface BatchBonusModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodType: 'daily' | 'weekly' | 'monthly';
  periodTitle: string;
  periodDisplayValue: string;
  students: Student[];
  studentScoresMap?: Map<string, number>;
  rules?: AchievementBonusRule[];
  bonusCategories?: BehaviorCategory[];
  initialSelectedStudentIds?: string[];
  onConfirm: (payload: BatchBonusSubmitPayload) => Promise<void>;
}

const SCORE_PRESETS = [0.5, 1, 1.5, 2, 3];

export const BatchBonusModal: React.FC<BatchBonusModalProps> = ({
  isOpen,
  onClose,
  periodType,
  periodTitle,
  periodDisplayValue,
  students,
  studentScoresMap,
  rules = [],
  bonusCategories = [],
  initialSelectedStudentIds = [],
  onConfirm,
}) => {
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(initialSelectedStudentIds);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRuleId, setSelectedRuleId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [customScoreInput, setCustomScoreInput] = useState<number>(periodType === 'monthly' ? 2 : 1);
  const [customNoteInput, setCustomNoteInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedStudentIds(initialSelectedStudentIds);
      setSearchQuery('');
      setSelectedRuleId('');
      setSelectedCategoryId('');
      setCustomScoreInput(periodType === 'monthly' ? 2 : 1);
      setCustomNoteInput('');
      setIsSubmitting(false);
      setErrorMessage(null);
    }
  }, [isOpen, periodType, initialSelectedStudentIds]);

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.status === 'active')
        .sort((a, b) => compareVietnameseNames(a, b, 'asc')),
    [students]
  );

  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return activeStudents;
    const q = removeVietnameseAccents(searchQuery.trim());
    return activeStudents.filter(
      (s) =>
        removeVietnameseAccents(s.fullName).includes(q) ||
        s.studentCode.toLowerCase().includes(q)
    );
  }, [activeStudents, searchQuery]);

  if (!isOpen) return null;

  const periodNoun = periodType === 'daily' ? 'ngày' : periodType === 'weekly' ? 'tuần' : 'tháng';
  const totalAddedPoints =
    Math.round(selectedStudentIds.length * (Number(customScoreInput) || 0) * 100) / 100;

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (selectedStudentIds.length === 0) {
      setErrorMessage('Vui lòng chọn ít nhất 1 học sinh.');
      return;
    }
    const scoreVal = Number(customScoreInput);
    if (!Number.isFinite(scoreVal) || scoreVal <= 0) {
      setErrorMessage('Mức điểm cộng phải lớn hơn 0.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const rule = rules.find((r) => r.id === selectedRuleId);
      const behaviorCategory = bonusCategories.find((c) => c.id === selectedCategoryId);
      await onConfirm({
        studentIds: selectedStudentIds,
        rule,
        behaviorCategory,
        customScore: scoreVal,
        customNote: customNoteInput.trim(),
      });
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Có lỗi xảy ra khi cộng điểm.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[92vh] overflow-y-auto scrollbar-thin">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {periodTitle}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Áp dụng cộng điểm thi đua, thành tích {periodNoun} cho 1 hoặc nhiều học sinh cùng lúc
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* SECTION 1: CHỌN HỌC SINH (1 HOẶC NHIỀU) */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-750 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Users className="h-4 w-4 text-blue-600" />
                <span>Danh sách học sinh nhận điểm thưởng:</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-extrabold text-[11px]">
                  Đã chọn {selectedStudentIds.length} / {activeStudents.length} HS
                </span>
              </label>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedStudentIds(activeStudents.map((s) => s.id))}
                  className="px-2.5 py-1 bg-white dark:bg-slate-700 hover:bg-blue-50 dark:hover:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold rounded-lg border border-slate-200 dark:border-slate-600 transition cursor-pointer text-[11px]"
                >
                  + Chọn cả lớp ({activeStudents.length})
                </button>
                {selectedStudentIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedStudentIds([])}
                    className="px-2.5 py-1 bg-white dark:bg-slate-700 hover:bg-rose-50 text-rose-600 dark:text-rose-400 font-semibold rounded-lg border border-slate-200 dark:border-slate-600 transition cursor-pointer text-[11px]"
                  >
                    Bỏ chọn
                  </button>
                )}
              </div>
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm kiếm theo họ tên hoặc mã học sinh..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {selectedStudentIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {selectedStudentIds.slice(0, 8).map((sId) => {
                  const st = activeStudents.find((x) => x.id === sId);
                  if (!st) return null;
                  return (
                    <span
                      key={sId}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-[11px] font-medium"
                    >
                      <span className="truncate max-w-[120px]">{st.fullName}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedStudentIds((prev) => prev.filter((id) => id !== sId))
                        }
                        className="hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
                {selectedStudentIds.length > 8 && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium self-center">
                    +{selectedStudentIds.length - 8} học sinh khác...
                  </span>
                )}
              </div>
            )}

            <div className="max-h-48 overflow-y-auto scrollbar-thin bg-white dark:bg-slate-800 p-2 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {filteredStudents.map((s) => {
                const isChecked = selectedStudentIds.includes(s.id);
                const scoreVal = studentScoresMap?.get(s.id);
                return (
                  <label
                    key={s.id}
                    className={`flex items-center justify-between p-2 rounded-lg border transition cursor-pointer select-none ${
                      isChecked
                        ? 'bg-blue-50/80 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-750 border-slate-100 dark:border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedStudentIds((prev) => [...prev, s.id]);
                          } else {
                            setSelectedStudentIds((prev) => prev.filter((id) => id !== s.id));
                          }
                        }}
                        className="h-3.5 w-3.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {s.fullName}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">{s.studentCode}</p>
                      </div>
                    </div>

                    {scoreVal !== undefined && (
                      <span
                        className={`text-[10px] font-bold font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                          scoreVal >= 10
                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {formatVietnameseNumber(scoreVal)}đ
                      </span>
                    )}
                  </label>
                );
              })}
              {filteredStudents.length === 0 && (
                <div className="col-span-2 py-4 text-center text-slate-400">
                  Không tìm thấy học sinh nào phù hợp từ khóa
                </div>
              )}
            </div>
          </div>

          {/* SECTION 2: QUY CHẾ / MỤC CỘNG ĐIỂM & SỐ ĐIỂM */}
          <div className="p-3.5 bg-amber-50/40 dark:bg-amber-950/20 rounded-2xl border border-amber-200/80 dark:border-amber-900/40 space-y-3">
            {rules.length > 0 && (
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Quy chế / Danh hiệu thành tích mẫu{' '}
                  <span className="text-slate-400 font-normal text-xs">(Không bắt buộc)</span>
                </label>
                <select
                  value={selectedRuleId}
                  onChange={(e) => {
                    const ruleId = e.target.value;
                    setSelectedRuleId(ruleId);
                    const r = rules.find((x) => x.id === ruleId);
                    if (r) setCustomScoreInput(r.bonusScore);
                  }}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold cursor-pointer"
                >
                  <option value="">-- Không chọn quy chế (Nhập tự do theo đề xuất của GVCN) --</option>
                  {rules.map((r) => (
                    <option key={r.id} value={r.id}>
                      [{r.code}] {r.title} (+{r.bonusScore}đ)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {periodType === 'daily' && bonusCategories.length > 0 && (
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Loại điểm cộng trong ngày{' '}
                  <span className="text-slate-400 font-normal text-xs">(Không bắt buộc)</span>
                </label>
                <select
                  value={selectedCategoryId}
                  onChange={(e) => {
                    const catId = e.target.value;
                    setSelectedCategoryId(catId);
                    const cat = bonusCategories.find((c) => c.id === catId);
                    if (cat) setCustomScoreInput(cat.defaultScore);
                  }}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold cursor-pointer"
                >
                  <option value="">-- Tự nhập lý do bên dưới --</option>
                  {bonusCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.code}] {c.name} (+{c.defaultScore}đ)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Mức điểm cộng cho mỗi HS
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    max="100"
                    value={customScoreInput}
                    onChange={(e) => setCustomScoreInput(Number(e.target.value))}
                    className="w-24 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-black font-mono text-emerald-600 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <div className="flex items-center gap-1 flex-wrap">
                    {SCORE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCustomScoreInput(preset)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                          customScoreInput === preset
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        +{preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Áp dụng vào thời điểm
                </label>
                <input
                  type="text"
                  disabled
                  value={periodDisplayValue}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                Lý do / Ghi chú cụ thể (Tùy chọn)
              </label>
              <input
                type="text"
                placeholder="VD: Phát biểu tích cực, trực nhật sạch sẽ, hoa điểm 10, tiến bộ..."
                value={customNoteInput}
                onChange={(e) => setCustomNoteInput(e.target.value)}
                className="w-full px-3.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {errorMessage && (
            <div className="p-2.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 font-medium">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            {selectedStudentIds.length === 0 ? (
              <span className="text-amber-600 font-medium">⚠️ Vui lòng chọn ít nhất 1 học sinh</span>
            ) : (
              <span>
                Tổng điểm cộng thêm vào lớp:{' '}
                <strong>+{formatVietnameseNumber(totalAddedPoints)} điểm</strong>
              </span>
            )}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-650 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={selectedStudentIds.length === 0 || isSubmitting}
              onClick={handleSubmit}
              className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md transition active:scale-95 cursor-pointer flex items-center gap-1.5"
            >
              <Award className="h-4 w-4" />
              <span>
                {isSubmitting
                  ? 'Đang cộng điểm...'
                  : `Xác nhận cộng +${formatVietnameseNumber(Number(customScoreInput) || 0)}đ (${selectedStudentIds.length} HS)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
