import React from 'react';
import { CheckCircle2, Cloud, LogIn, LogOut, RefreshCw } from 'lucide-react';
import type { User } from 'firebase/auth';

interface SettingsCloudTabProps {
  currentUser: User | null;
  isCloudSyncing: boolean;
  syncLocalToCloud: () => Promise<void>;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

export const SettingsCloudTab: React.FC<SettingsCloudTabProps> = ({
  currentUser,
  isCloudSyncing,
  syncLocalToCloud,
  login,
  logout,
}) => {
  return (
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4 max-w-3xl">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Cloud className="h-4 w-4 text-blue-600" />
              <span>Đồng Bộ Dữ Liệu & Tài Khoản Google</span>
            </h3>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-750 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                  Trạng thái cơ sở dữ liệu:
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5 mt-0.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  Đã kết nối trực tuyến với CSDL Cloud Firestore (ai-studio-0e7af025-7ec9-4c49-b559-221e9a34f8ff)
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-full font-bold text-[11px] bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>CSDL Cloud Trực Tuyến</span>
              </span>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
                  <Cloud className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {currentUser?.displayName || 'Cơ sở dữ liệu trường học trực tuyến'}
                  </p>
                  <p className="text-slate-400 text-[10px]">
                    {currentUser?.email || 'Mọi thao tác chấm điểm & quản lý học sinh đều lưu trực tiếp lên Cloud'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={syncLocalToCloud}
                  disabled={isCloudSyncing}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl shadow-xs transition cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isCloudSyncing ? 'animate-spin' : ''}`} />
                  <span>{isCloudSyncing ? 'Đang đồng bộ...' : 'Đồng bộ CSDL ngay'}</span>
                </button>
                {currentUser ? (
                  <button
                    onClick={logout}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold rounded-xl transition cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Đăng xuất</span>
                  </button>
                ) : (
                  <button
                    onClick={() => login()}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold rounded-xl transition cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Đăng nhập Google</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

  );
};
