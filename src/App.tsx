import React, { useState, useEffect } from 'react';
import { currentSchoolYear } from './lib/classScope';
import { AppProvider, useApp } from './context/AppContext';
import { TabType } from './types/navigation';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ClassWorkspaceSwitcher } from './components/ClassWorkspaceSwitcher';
import { InspectorBanner } from './components/InspectorBanner';
import { LoginModal } from './components/LoginModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { initNativeShell } from './lib/nativeBridge';

const lazyNamed = <T extends Record<string, any>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K
) => React.lazy(() => loader().then((m) => ({ default: m[exportName] })));

const CollectionsView = lazyNamed(() => import('./components/CollectionsView'), 'CollectionsView');
const HomeroomAssistantView = lazyNamed(() => import('./components/HomeroomAssistantView'), 'HomeroomAssistantView');
const SeatingChartView = lazyNamed(() => import('./components/SeatingChartView'), 'SeatingChartView');
const SubjectGradebookView = lazyNamed(() => import('./components/SubjectGradebookView'), 'SubjectGradebookView');
const TeachingClassesView = lazyNamed(() => import('./components/TeachingClassesView'), 'TeachingClassesView');
const SubjectStatisticsView = lazyNamed(() => import('./components/SubjectStatisticsView'), 'SubjectStatisticsView');
const SubjectAttendanceView = lazyNamed(() => import('./components/SubjectAttendanceView'), 'SubjectAttendanceView');
const TeacherTimetableView = lazyNamed(() => import('./components/TeacherTimetableView'), 'TeacherTimetableView');
const HomeroomClassTimetableView = lazyNamed(() => import('./components/HomeroomClassTimetableView'), 'HomeroomClassTimetableView');
const DashboardView = lazyNamed(() => import('./components/DashboardView'), 'DashboardView');
const DailyLogView = lazyNamed(() => import('./components/DailyLogView'), 'DailyLogView');
const DailySummaryView = lazyNamed(() => import('./components/DailySummaryView'), 'DailySummaryView');
const WeeklySummaryView = lazyNamed(() => import('./components/WeeklySummaryView'), 'WeeklySummaryView');
const MonthlySummaryView = lazyNamed(() => import('./components/MonthlySummaryView'), 'MonthlySummaryView');
const SemesterView = lazyNamed(() => import('./components/SemesterView'), 'SemesterView');
const AttendanceReportView = lazyNamed(() => import('./components/AttendanceReportView'), 'AttendanceReportView');
const StudentsView = lazyNamed(() => import('./components/StudentsView'), 'StudentsView');
const BehaviorCatalogView = lazyNamed(() => import('./components/BehaviorCatalogView'), 'BehaviorCatalogView');
const ParentReportView = lazyNamed(() => import('./components/ParentReportView'), 'ParentReportView');
const ZaloMessageComposerView = lazyNamed(() => import('./components/ZaloMessageComposerView'), 'ZaloMessageComposerView');
const RandomStudentPickerView = lazyNamed(() => import('./components/RandomStudentPickerView'), 'RandomStudentPickerView');
const SettingsBackupView = lazyNamed(() => import('./components/SettingsBackupView'), 'SettingsBackupView');
const PublicPortalView = lazyNamed(() => import('./components/PublicPortalView'), 'PublicPortalView');
const PublicLiveScoreboardView = lazyNamed(() => import('./components/PublicLiveScoreboardView'), 'PublicLiveScoreboardView');
const AdminDashboardView = lazyNamed(() => import('./components/AdminDashboardView'), 'AdminDashboardView');

const EditClassTeacherModal = lazyNamed(() => import('./components/EditClassTeacherModal'), 'EditClassTeacherModal');
const CommandPalette = lazyNamed(() => import('./components/CommandPalette'), 'CommandPalette');
const PublicScoreboardModal = lazyNamed(() => import('./components/PublicScoreboardModal'), 'PublicScoreboardModal');
const HomeroomBookExportModal = lazyNamed(() => import('./components/HomeroomBookExportModal'), 'HomeroomBookExportModal');
const ExportAllGradebooksModal = lazyNamed(() => import('./components/ExportAllGradebooksModal'), 'ExportAllGradebooksModal');

function MainApp() {
  const { classConfig, workspaceClasses, userRole, activeAccount, isAuthLoading, selectWorkspaceClass } = useApp();

  // Khởi tạo shell Native (Phím Back phần cứng, Status Bar) khi chạy trên app Android
  useEffect(() => {
    initNativeShell();
  }, []);
  const [academicMode, setAcademicMode] = useState(false);
  const [activeTab, setActiveTabState] = useState<TabType>(() => {
    return userRole === 'guest' || new URLSearchParams(window.location.search).has('report') ? 'portal' : 'dashboard';
  });

  const switchToHomeroomClassIfNeeded = () => {
    if (classConfig.classType !== 'subject' || userRole === 'monitor') return;
    const homerooms = workspaceClasses.filter((c) => c.classType !== 'subject');
    if (homerooms.length === 0) return;
    let lastHomeroomId = '';
    try {
      if (activeAccount?.uid) {
        lastHomeroomId = localStorage.getItem(`so_cham_diem_last_homeroom_${activeAccount.uid}`) || '';
      }
    } catch {
      // ignore
    }
    const target =
      (lastHomeroomId ? homerooms.find((c) => c.id === lastHomeroomId) : undefined) ||
      homerooms.find((c) => c.scopeVersion !== 2) ||
      homerooms[0];
    if (target && target.id !== classConfig.id) {
      selectWorkspaceClass(target.id);
    }
  };

  const setActiveTab = (tab: TabType) => {
    const isAcademicTab = ['gradebook', 'teaching-classes', 'subject-statistics', 'teaching-schedule', 'random-picker'].includes(tab);
    const isSharedTab = ['students', 'settings', 'admin', 'seating-chart', 'subject-attendance'].includes(tab);
    if (isAcademicTab) {
      setAcademicMode(true);
    } else if (!isSharedTab) {
      setAcademicMode(false);
      // Khi chuyển sang phân hệ GVCN (điểm rèn luyện, tổng kết, trợ lý GVCN...), tự động quay về Lớp Chủ Nhiệm
      switchToHomeroomClassIfNeeded();
    } else if (tab === 'seating-chart' && academicMode) {
      setAcademicMode(false);
    }
    setActiveTabState(tab);
  };

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('app_sidebar_collapsed') === 'true';
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [isNewLogModalOpen, setIsNewLogModalOpen] = useState(false);
  const [isEditClassModalOpen, setIsEditClassModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isPublicScoreboardModalOpen, setIsPublicScoreboardModalOpen] = useState(false);
  const [isHomeroomBookModalOpen, setIsHomeroomBookModalOpen] = useState(false);
  const [isExportAllGradebooksModalOpen, setIsExportAllGradebooksModalOpen] = useState(false);
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);
  const [reportPeriodSelection, setReportPeriodSelection] = useState<import('./lib/weeklyPeriod').ReportPeriodSelection | undefined>();
  const [zaloNavParams, setZaloNavParams] = useState<{
    studentId?: string | null;
    week?: number;
    month?: number;
    mode?: 'week' | 'month';
    templateId?: string;
  } | undefined>();

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem('app_sidebar_collapsed', String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  // Sync tab with role transitions
  useEffect(() => {
    if (userRole === 'guest') {
      setActiveTab('portal');
    } else if (activeTab === 'portal' && !new URLSearchParams(window.location.search).has('report')) {
      setActiveTab('dashboard');
    }
  }, [userRole]);

  // Prevent teacher from accessing admin panel
  useEffect(() => {
    if (userRole === 'teacher' && activeTab === 'admin') {
      setActiveTab('dashboard');
    }
    if (userRole === 'monitor') {
      if (
        activeTab === 'admin' ||
        activeTab === 'settings' ||
        activeTab === 'zalo-composer' ||
        activeTab === 'parent-report' ||
        activeTab === 'homeroom' ||
        activeTab === 'collections' ||
        activeTab === 'seating-chart'
      ) {
        setActiveTab('daily-log');
      }
    }
  }, [userRole, activeTab]);

  // Tự động chuyển tab phù hợp khi đang chọn lớp bộ môn
  useEffect(() => {
    if (classConfig.classType === 'subject') {
      if (['homeroom', 'collections'].includes(activeTab)) {
        setActiveTab('gradebook');
      }
    }
  }, [classConfig.id, classConfig.classType, activeTab]);

  // Command palette listener
  useEffect(() => {
    const handleOpenCommandPalette = () => setIsCommandPaletteOpen(true);
    window.addEventListener('open-command-palette', handleOpenCommandPalette);
    return () => window.removeEventListener('open-command-palette', handleOpenCommandPalette);
  }, []);

  // Public Scoreboard Modal listener
  useEffect(() => {
    const handleOpenScoreboard = () => setIsPublicScoreboardModalOpen(true);
    window.addEventListener('open-public-scoreboard-modal', handleOpenScoreboard);
    return () => window.removeEventListener('open-public-scoreboard-modal', handleOpenScoreboard);
  }, []);

  // Homeroom Book Modal listener
  useEffect(() => {
    const handleOpenHomeroomBook = () => setIsHomeroomBookModalOpen(true);
    window.addEventListener('open-homeroom-book-modal', handleOpenHomeroomBook);
    return () => window.removeEventListener('open-homeroom-book-modal', handleOpenHomeroomBook);
  }, []);

  // Export All Gradebooks Modal listener
  useEffect(() => {
    const handleOpenEditClass = () => setIsEditClassModalOpen(true);
    window.addEventListener('open-edit-class-modal', handleOpenEditClass);
    return () => window.removeEventListener('open-edit-class-modal', handleOpenEditClass);
  }, []);

  // Export All Gradebooks Modal listener
  useEffect(() => {
    const handleOpenExportAll = () => setIsExportAllGradebooksModalOpen(true);
    window.addEventListener('open-export-all-gradebooks-modal', handleOpenExportAll);
    return () => window.removeEventListener('open-export-all-gradebooks-modal', handleOpenExportAll);
  }, []);

  // Random Picker listener
  useEffect(() => {
    const handleOpenPicker = () => setActiveTab('random-picker');
    window.addEventListener('open-random-picker', handleOpenPicker);
    return () => window.removeEventListener('open-random-picker', handleOpenPicker);
  }, []);

  // Pro-Max Keyboard Shortcuts: Press 'N' to open new log modal
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable;
      if (isInput) return;

      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && userRole !== 'guest') {
        e.preventDefault();
        setIsNewLogModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [userRole]);

  const handleSelectStudentForReport = (studentId: string, period?: import('./lib/weeklyPeriod').ReportPeriodSelection) => {
    setReportPeriodSelection(period);
    setReportStudentId(studentId);
    setActiveTab('parent-report');
  };

  const handleNavigateToZalo = (params?: {
    studentId?: string | null;
    week?: number;
    month?: number;
    mode?: 'week' | 'month';
    templateId?: string;
  }) => {
    if (params) {
      if (params.studentId !== undefined) {
        setReportStudentId(params.studentId);
      }
      setZaloNavParams(params);
    }
    setActiveTab('zalo-composer');
  };

  const handleSelectStudentForZalo = (studentId: string) => {
    handleNavigateToZalo({ studentId });
  };

  const liveClassId =
    new URLSearchParams(window.location.search).get('live') ||
    new URLSearchParams(window.location.search).get('scoreboard') ||
    new URLSearchParams(window.location.search).get('share');

  // Nếu người dùng truy cập link bảng điểm trực tiếp công khai
  if (liveClassId) {
    return (
      <>
        <React.Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-500 text-sm font-semibold">Đang tải bảng điểm trực tiếp…</div>}>
          <PublicLiveScoreboardView
            classId={liveClassId}
            onOpenLoginModal={() => setIsLoginModalOpen(true)}
          />
        </React.Suspense>
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
        />
      </>
    );
  }

  if (isAuthLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 px-6" aria-busy="true">
        <div role="status" className="text-center text-slate-600">
          <p className="font-semibold text-slate-800">Trường Cao đẳng nghề số 1 - BQP</p>
          <p className="mt-2">Đang khôi phục phiên đăng nhập…</p>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-sans selection:bg-blue-600 selection:text-white">
      {/* ── LEFT COLUMN: Professional Collapsible Sidebar ── */}
      {userRole !== 'guest' && (
        <Sidebar
          academicMode={academicMode}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isOpenMobile={isMobileSidebarOpen}
          setIsOpenMobile={setIsMobileSidebarOpen}
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
          onOpenEditClassTeacherModal={() => setIsEditClassModalOpen(true)}
          onOpenLoginModal={() => setIsLoginModalOpen(true)}
        />
      )}

      {/* ── RIGHT COLUMN: TopBar + Main Views + Footer ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Sticky Inspector Banner for Administrator */}
        <InspectorBanner onNavigateTab={setActiveTab} />

        {/* Top Header Bar */}
        <TopBar
          academicMode={academicMode}
          activeTab={activeTab}
          onOpenNewLogModal={() => setIsNewLogModalOpen(true)}
          onOpenEditClassTeacherModal={() => setIsEditClassModalOpen(true)}
          onOpenLoginModal={() => setIsLoginModalOpen(true)}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onNavigateTab={setActiveTab}
          onOpenPublicScoreboardModal={() => setIsPublicScoreboardModalOpen(true)}
        />

        {/* Main Content Area */}
        {!['teaching-schedule', 'admin'].includes(activeTab) && <ClassWorkspaceSwitcher />}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 pb-24 md:pb-8">
          <React.Suspense fallback={<div className="py-16 text-center text-sm text-slate-500 font-semibold">Đang tải dữ liệu…</div>}>
          {/* Level 1: Public Guest Portal */}
          {(userRole === 'guest' || activeTab === 'portal') && (
            <PublicPortalView onOpenLoginModal={() => setIsLoginModalOpen(true)} />
          )}

          {/* Level 2 & 3: Professional Views */}
          {userRole !== 'guest' && activeTab === 'dashboard' && (
            <DashboardView
              onNavigateTab={setActiveTab}
              onSelectStudentForReport={handleSelectStudentForReport}
              onOpenNewLogModal={() => setIsNewLogModalOpen(true)}
              onOpenEditClassTeacherModal={() => setIsEditClassModalOpen(true)}
            />
          )}

          {userRole !== 'guest' && activeTab === 'daily-log' && (
            <DailyLogView
              isModalOpen={isNewLogModalOpen}
              onCloseModal={() => setIsNewLogModalOpen(false)}
              onOpenModal={() => setIsNewLogModalOpen(true)}
            />
          )}

          {userRole !== 'guest' && activeTab === 'daily' && (
            <DailySummaryView
              onNavigateTab={setActiveTab}
              onSelectStudentForReport={handleSelectStudentForReport}
            />
          )}

          {userRole !== 'guest' && activeTab === 'weekly' && (
            <WeeklySummaryView
              onNavigateTab={setActiveTab}
              onSelectStudentForReport={handleSelectStudentForReport}
              onNavigateToZalo={handleNavigateToZalo}
            />
          )}

          {userRole !== 'guest' && activeTab === 'monthly' && (
            <MonthlySummaryView
              onNavigateTab={setActiveTab}
              onSelectStudentForReport={handleSelectStudentForReport}
              onNavigateToZalo={handleNavigateToZalo}
            />
          )}

          {userRole !== 'guest' && activeTab === 'semester' && (
            <SemesterView
              onNavigateTab={setActiveTab}
              onSelectStudentForReport={handleSelectStudentForReport}
            />
          )}

          {userRole !== 'guest' && activeTab === 'attendance-report' && (
            <AttendanceReportView
              onNavigateTab={setActiveTab}
              onSelectStudentForReport={handleSelectStudentForReport}
              onNavigateToZalo={handleNavigateToZalo}
            />
          )}

          {userRole !== 'guest' && activeTab === 'students' && classConfig.rosterSourceClassId && (
            <div className="p-6 space-y-3"><p>Sổ này dùng chung danh sách học sinh từ lớp nguồn. Quản lý tại lớp nguồn để các môn cùng cập nhật.</p><button className="rounded-lg bg-purple-600 px-4 py-2 text-white" onClick={() => selectWorkspaceClass(classConfig.rosterSourceClassId!)}>Mở danh sách lớp nguồn</button></div>
          )}
          {userRole !== 'guest' && activeTab === 'students' && !classConfig.rosterSourceClassId && (
            <StudentsView
              onNavigateTab={setActiveTab}
              onSelectStudentForReport={handleSelectStudentForReport}
            />
          )}

          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'collections' && <CollectionsView key={classConfig.id} />}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'homeroom' && <HomeroomAssistantView key={classConfig.id} />}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'class-schedule' && (
            <HomeroomClassTimetableView key={classConfig.id} onNavigateTab={setActiveTab} />
          )}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'seating-chart' && <SeatingChartView key={classConfig.id} />}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'teaching-classes' && <TeachingClassesView onOpenGradebook={() => setActiveTab('gradebook')} onNavigateTab={setActiveTab} />}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'subject-statistics' && <SubjectStatisticsView onOpenGradebook={() => setActiveTab('gradebook')} />}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'subject-attendance' && (
            <SubjectAttendanceView
              key={classConfig.id}
              mode={academicMode ? 'subject' : 'homeroom'}
              onNavigateTab={setActiveTab}
            />
          )}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'teaching-schedule' && (
            <TeacherTimetableView onNavigateTab={setActiveTab} />
          )}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'random-picker' && <RandomStudentPickerView key={classConfig.id} />}
          {['teacher', 'admin', 'owner'].includes(userRole) && activeTab === 'gradebook' && <SubjectGradebookView key={classConfig.id} />}
          {userRole !== 'guest' && activeTab === 'categories' && <BehaviorCatalogView />}

          {userRole !== 'guest' && activeTab === 'parent-report' && (
            <ParentReportView
              initialSelectedStudentId={reportStudentId}
              initialPeriod={reportPeriodSelection}
              onNavigateTab={setActiveTab}
            />
          )}

          {userRole !== 'guest' && activeTab === 'zalo-composer' && (
            <ZaloMessageComposerView
              initialStudentId={zaloNavParams?.studentId ?? reportStudentId}
              initialWeek={zaloNavParams?.week}
              initialMonth={zaloNavParams?.month}
              initialPeriodMode={zaloNavParams?.mode}
              initialTemplateId={zaloNavParams?.templateId}
              onNavigateTab={setActiveTab}
            />
          )}

          {userRole !== 'guest' && activeTab === 'settings' && <SettingsBackupView />}

          {/* Admin Dashboard */}
          {(userRole === 'admin' || userRole === 'owner') && activeTab === 'admin' && (
            <AdminDashboardView onNavigateTab={setActiveTab} />
          )}

          {/* Global modal for quick log if opened from other views */}
          {userRole !== 'guest' && activeTab !== 'daily-log' && isNewLogModalOpen && (
            <DailyLogView
              isModalOpen={isNewLogModalOpen}
              onCloseModal={() => setIsNewLogModalOpen(false)}
              onOpenModal={() => setIsNewLogModalOpen(true)}
            />
          )}

          {/* Global Modal for Teacher and Class Settings */}
          {isEditClassModalOpen && (
            <EditClassTeacherModal
              isOpen={isEditClassModalOpen}
              onClose={() => setIsEditClassModalOpen(false)}
            />
          )}

          {/* Global RBAC Login & Role Switcher Modal */}
          <LoginModal
            isOpen={isLoginModalOpen}
            onClose={() => setIsLoginModalOpen(false)}
          />

          {/* Command Palette (Quick Search Ctrl+K) */}
          {isCommandPaletteOpen && (
            <CommandPalette
              isOpen={isCommandPaletteOpen}
              onClose={() => setIsCommandPaletteOpen(false)}
              onNavigateTab={setActiveTab}
              onOpenNewLogModal={() => setIsNewLogModalOpen(true)}
              onSelectStudentForReport={handleSelectStudentForReport}
            />
          )}

          {/* Public Scoreboard Real-time Live Share Modal */}
          {isPublicScoreboardModalOpen && (
            <PublicScoreboardModal
              isOpen={isPublicScoreboardModalOpen}
              onClose={() => setIsPublicScoreboardModalOpen(false)}
            />
          )}

          {/* Sổ Chủ Nhiệm (.docx) Export Modal chuẩn CĐN01 */}
          {isHomeroomBookModalOpen && (
            <HomeroomBookExportModal
              isOpen={isHomeroomBookModalOpen}
              onClose={() => setIsHomeroomBookModalOpen(false)}
            />
          )}

          {/* Sổ điểm tất cả các lớp (.xlsx) Export Modal chuẩn TT 22 */}
          {isExportAllGradebooksModalOpen && (
            <ExportAllGradebooksModal
              isOpen={isExportAllGradebooksModalOpen}
              onClose={() => setIsExportAllGradebooksModalOpen(false)}
            />
          )}
          </React.Suspense>
        </main>

        {/* Ergonomic Mobile Bottom Nav Bar (Thumb-zone UX) - Only for authenticated staff in workspace */}
        {activeAccount && userRole !== 'guest' && activeTab !== 'portal' && (
          <MobileBottomNav
            academicMode={academicMode}
            activeTab={activeTab}
            onNavigateTab={setActiveTab}
            onOpenNewLogModal={() => setIsNewLogModalOpen(true)}
            onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          />
        )}

        {/* Clean Footer with strict role-based information */}
        <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-3.5 text-center text-xs text-slate-500 print:hidden mb-16 md:mb-0">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>
              {activeAccount && userRole !== 'guest' && activeTab !== 'portal'
                ? userRole === 'admin' || userRole === 'owner'
                  ? `Trường Cao Đẳng Nghề Số 1 - BQP • Bảng điều khiển quản trị • Năm học ${classConfig.schoolYear || currentSchoolYear()}`
                  : `Sổ Chấm Điểm Hàng Ngày • Lớp ${classConfig.className} • Năm học ${classConfig.schoolYear || currentSchoolYear()} • GVCN: ${classConfig.homeroomTeacher || activeAccount.displayName}`
                : 'Trường Cao Đẳng Nghề Số 1 - Bộ Quốc Phòng • Cổng Thông Tin & Tra Cứu Nề Nếp Học Viên'}
            </span>
            <span className="text-slate-400">
              Hệ thống quản lý nề nếp & thi đua học sinh chuyên nghiệp
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}


class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-800 rounded-3xl p-6 border border-slate-700 shadow-2xl space-y-4 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center text-2xl font-bold">
              ⚠️
            </div>
            <h2 className="text-lg font-bold text-white">Đã xảy ra lỗi hiển thị</h2>
            <p className="text-xs text-slate-400">
              {this.state.error?.message || 'Có lỗi phát sinh trong quá trình tải dữ liệu.'}
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
              >
                🔄 Tải lại trang
              </button>
              <button
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.hash = '';
                }}
                className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainApp />
      </AppProvider>
    </ErrorBoundary>
  );
}
