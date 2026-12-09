import React from 'react';
import { Download, Smartphone, Upload } from 'lucide-react';
import type { ClassConfig, DisciplineLog, Student } from '../../types';
import { PWAInstallButton } from '../PWAInstallButton';

interface SettingsBackupTabProps {
  classConfig: ClassConfig;
  workspaceClasses: ClassConfig[];
  selectWorkspaceClass: (id: string) => void;
  students: Student[];
  disciplineLogs: DisciplineLog[];
  jsonFileInputRef: React.RefObject<HTMLInputElement | null>;
  handleExportJson: () => void;
  handleJsonFileSelected: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const SettingsBackupTab: React.FC<SettingsBackupTabProps> = ({
  classConfig,
  workspaceClasses,
  selectWorkspaceClass,
  students,
  disciplineLogs,
  jsonFileInputRef,
  handleExportJson,
  handleJsonFileSelected,
}) => {
  return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
          {/* Lớp đang thao tác & chuyển lớp nhanh */}
          <div className="md:col-span-2 p-4 bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-200 dark:border-blue-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="p-2 bg-blue-600 text-white rounded-xl font-bold">🏫</span>
              <div>
                <span className="text-slate-500 block">Lớp đang chọn để Sao lưu & Khôi phục:</span>
                <span className="font-bold text-sm text-blue-900 dark:text-blue-100">
                  Lớp {classConfig.className} • Năm học {classConfig.schoolYear} ({students.length} học sinh, {disciplineLogs.length} bản ghi nhật ký)
                </span>
              </div>
            </div>
            {workspaceClasses && workspaceClasses.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">Đổi lớp:</span>
                <select
                  value={classConfig.id}
                  onChange={(e) => selectWorkspaceClass(e.target.value)}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer shadow-xs"
                >
                  {workspaceClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      Lớp {cls.className} ({cls.schoolYear})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Download className="h-4 w-4 text-emerald-600" />
              <span>Xuất Tệp Sao Lưu (.JSON)</span>
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tải toàn bộ danh sách {students.length} học sinh, {disciplineLogs.length} bản ghi nhật ký, danh mục lỗi và quy chế điểm thưởng thành tích của <strong>Lớp {classConfig.className}</strong> về máy tính an toàn.
            </p>
            <button
              onClick={handleExportJson}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Tải tệp sao lưu toàn bộ dữ liệu</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Upload className="h-4 w-4 text-blue-600" />
              <span>Khôi Phục Từ Tệp Sao Lưu (.JSON)</span>
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Phục hồi dữ liệu từ bản sao lưu trước đó. Hệ thống sẽ hiển thị bảng đối chiếu thông tin để bạn kiểm tra trước khi nạp vào lớp.
            </p>
            <input
              type="file"
              accept=".json"
              ref={jsonFileInputRef}
              onChange={handleJsonFileSelected}
              className="hidden"
            />
            <button
              onClick={() => jsonFileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Chọn tệp sao lưu JSON để nạp</span>
            </button>
          </div>

          {/* Mobile App Installation Card */}
          <div className="md:col-span-2 bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 dark:from-slate-800 dark:via-purple-950/30 dark:to-slate-800 p-5 rounded-2xl border border-purple-200 dark:border-purple-800/50 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-purple-600/30">
                <Smartphone className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Cài Đặt Sổ Nề Nếp Thành Mobile App (iOS / Android)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-200 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300">
                    PWA Chuẩn
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                  Ứng dụng đã hỗ trợ công nghệ Progressive Web App (PWA). Giáo viên có thể cài trực tiếp lên màn hình điện thoại iPhone (Safari) hoặc Android (Chrome/Cốc Cốc) để mở nhanh như ứng dụng gốc, lưu ngoại tuyến và đồng bộ tự động với CSDL Cloud.
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <PWAInstallButton />
            </div>
          </div>
        </div>

  );
};
