import React from 'react';
import { Check, Clock, Users, X } from 'lucide-react';
import type { HomeroomRecord } from '../../types/homeroom';
import { money } from '../../lib/collections';

export interface BulkCollectionRowItem {
  studentId: string;
  name: string;
  code: string;
  remaining: number;
}

interface BulkCollectionPaymentModalProps {
  isOpen: boolean;
  selected: HomeroomRecord | null;
  selectedStudentIds: string[];
  setSelectedStudentIds: React.Dispatch<React.SetStateAction<string[]>>;
  rows: BulkCollectionRowItem[];
  busy: boolean;
  controlClass: string;
  bulkDate: string;
  setBulkDate: (v: string) => void;
  bulkMethod: string;
  setBulkMethod: (v: string) => void;
  bulkMode: 'remaining' | 'fixed';
  handleBulkModeChange: (v: 'remaining' | 'fixed') => void;
  bulkFixedAmount: string;
  handleBulkFixedAmountChange: (v: string) => void;
  bulkCustomAmounts: Record<string, string>;
  setBulkCustomAmounts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  removeStudentFromBulk: (studentId: string) => void;
  bulkNote: string;
  setBulkNote: (v: string) => void;
  bulkTotalAmount: number;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const BulkCollectionPaymentModal: React.FC<BulkCollectionPaymentModalProps> = ({
  isOpen,
  selected,
  selectedStudentIds,
  setSelectedStudentIds,
  rows,
  busy,
  controlClass: control,
  bulkDate,
  setBulkDate,
  bulkMethod,
  setBulkMethod,
  bulkMode,
  handleBulkModeChange,
  bulkFixedAmount,
  handleBulkFixedAmountChange,
  bulkCustomAmounts,
  setBulkCustomAmounts,
  removeStudentFromBulk,
  bulkNote,
  setBulkNote,
  bulkTotalAmount,
  onSubmit: handleBulkSubmit,
  onClose,
}) => {
  if (!isOpen || !selected) return null;
  const setBulkModalOpen = (open: boolean) => {
    if (!open) onClose();
  };

  return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/20">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Ghi nhận nộp tiền hàng loạt</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                      {selectedStudentIds.length} học sinh
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Khoản thu: <strong className="text-blue-600 dark:text-blue-400">{selected.data.name}</strong> · Định mức: <strong className="font-mono text-emerald-600 dark:text-emerald-400">{money(Number(selected.data.amount))}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setBulkModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleBulkSubmit} className="space-y-4 overflow-y-auto flex-1 pr-1">
              {/* Thiết lập chung */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Ngày nộp *
                    </label>
                    <input
                      type="date"
                      required
                      value={bulkDate}
                      onChange={(e) => setBulkDate(e.target.value)}
                      className={control}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Hình thức thanh toán *
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['Tiền mặt', 'Chuyển khoản', 'Khác'].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setBulkMethod(m)}
                          className={`py-2 px-2 rounded-xl text-xs font-bold transition border cursor-pointer ${
                            bulkMethod === m
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ghi chú chung (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={bulkNote}
                    onChange={(e) => setBulkNote(e.target.value)}
                    placeholder="VD: Nộp tiền đợt 1, Thu đầu buổi học..."
                    className={control}
                  />
                </div>

                {/* Chế độ áp dụng số tiền */}
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Quy tắc tính số tiền nộp cho từng học sinh:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label
                      onClick={() => handleBulkModeChange('remaining')}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition text-xs ${
                        bulkMode === 'remaining'
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-400 text-indigo-950 dark:text-indigo-200 font-semibold'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name="bulkMode"
                        checked={bulkMode === 'remaining'}
                        onChange={() => handleBulkModeChange('remaining')}
                        className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div>
                        <p className="font-bold">Nộp đủ số tiền còn thiếu</p>
                        <p className="text-[11px] opacity-80 mt-0.5">Tự động nộp đúng số tiền còn nợ của từng bạn</p>
                      </div>
                    </label>

                    <label
                      onClick={() => handleBulkModeChange('fixed')}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition text-xs ${
                        bulkMode === 'fixed'
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-400 text-indigo-950 dark:text-indigo-200 font-semibold'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name="bulkMode"
                        checked={bulkMode === 'fixed'}
                        onChange={() => handleBulkModeChange('fixed')}
                        className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="flex-1">
                        <p className="font-bold">Áp dụng cùng một mức thu</p>
                        <input
                          type="number"
                          min={0}
                          value={bulkFixedAmount}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleBulkFixedAmountChange(e.target.value)}
                          placeholder="Nhập số tiền..."
                          disabled={bulkMode !== 'fixed'}
                          className="w-full mt-1 px-2.5 py-1 text-xs font-mono font-bold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
                        />
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Danh sách học sinh được chọn */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Danh sách học sinh được nộp ({selectedStudentIds.length} em) — có thể sửa số tiền riêng từng bạn:
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const unpaidIds = rows.filter((r) => r.remaining > 0).map((r) => r.studentId);
                      setSelectedStudentIds(unpaidIds);
                      const amounts: Record<string, string> = {};
                      unpaidIds.forEach((id) => {
                        const row = rows.find((r) => r.studentId === id);
                        amounts[id] = String(row ? row.remaining : Number(selected.data.amount));
                      });
                      setBulkCustomAmounts(amounts);
                    }}
                    className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer"
                  >
                    + Thêm tất cả HS chưa nộp
                  </button>
                </div>

                <div className="border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-hidden max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {selectedStudentIds.map((id, index) => {
                    const row = rows.find((r) => r.studentId === id);
                    if (!row) return null;
                    return (
                      <div
                        key={id}
                        className="p-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-850/50 transition text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-44 flex-1">
                          <span className="text-[11px] font-mono text-slate-400 w-5 text-right shrink-0">
                            {index + 1}.
                          </span>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white leading-tight">
                              {row.name}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              {row.code} · Còn thiếu:{' '}
                              <strong className={row.remaining > 0 ? 'text-rose-600 font-mono' : 'text-emerald-600 font-mono'}>
                                {money(row.remaining)}
                              </strong>
                            </p>
                          </div>
                        </div>

                        {/* Ô nhập số tiền cho bạn này */}
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="relative">
                            <input
                              type="number"
                              min={0}
                              value={bulkCustomAmounts[id] ?? ''}
                              onChange={(e) =>
                                setBulkCustomAmounts({
                                  ...bulkCustomAmounts,
                                  [id]: e.target.value,
                                })
                              }
                              className="w-28 sm:w-32 py-1 pl-2.5 pr-6 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold text-right text-indigo-950 dark:text-indigo-200 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                            />
                            <span className="absolute right-2 top-1.5 text-[10px] text-slate-400 pointer-events-none">
                              đ
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeStudentFromBulk(id)}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                            title="Loại học sinh này khỏi đợt nộp"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tóm tắt thanh toán */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50 via-purple-50 to-emerald-50 dark:from-indigo-950/40 dark:via-purple-950/30 dark:to-emerald-950/30 border border-indigo-200 dark:border-indigo-800/80 flex items-center justify-between">
                <div>
                  <p className="text-xs text-indigo-900 dark:text-indigo-300 font-medium">
                    Tổng số học sinh nộp tiền đợt này:
                  </p>
                  <p className="text-sm sm:text-base font-bold text-indigo-950 dark:text-white">
                    {selectedStudentIds.length} học sinh
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-emerald-800 dark:text-emerald-400 font-medium">
                    Tổng số tiền thực thu:
                  </p>
                  <p className="text-lg sm:text-2xl font-black text-emerald-700 dark:text-emerald-300 font-mono">
                    {money(bulkTotalAmount)}
                  </p>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setBulkModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-semibold text-xs transition cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={busy || selectedStudentIds.length === 0 || bulkTotalAmount <= 0}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700 text-white shadow-lg shadow-indigo-500/25 active:scale-95 transition cursor-pointer disabled:opacity-50"
                >
                  {busy ? (
                    <>
                      <Clock className="h-4 w-4 animate-spin" />
                      <span>Đang ghi nhận...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      <span>
                        Xác nhận ghi nộp ({selectedStudentIds.length} HS · {money(bulkTotalAmount)})
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

  );
};
