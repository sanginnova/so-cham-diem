import React, { useState, useEffect } from 'react';
import { currentSchoolYear } from '../lib/classScope';
import {
  GraduationCap,
  LayoutDashboard,
  FileSpreadsheet,
  Users,
  MessageSquareText,
  MessageSquareShare,
  CalendarCheck,
  CalendarRange,
  Award,
  Tag,
  Settings,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  UserCheck,
  User,
  LogOut,
  UserCog,
  SlidersHorizontal,
  LogIn,
  UserX,
  BookOpen,
  LayoutGrid,
  Wallet,
  Sparkles,
  Calendar,
} from 'lucide-react';
import { TabType } from './Navbar';
import { useApp } from '../context/AppContext';
import { APP_VERSION } from '../version';

interface SidebarProps {
  academicMode: boolean;
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  isOpenMobile: boolean;
  setIsOpenMobile: (open: boolean) => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  onOpenEditClassTeacherModal?: () => void;
  onOpenLoginModal?: () => void;
}

interface SubMenuItem {
  id: TabType;
  label: string;
  icon: React.FC<{ className?: string }>;
  shortLabel?: string;
}

interface MenuGroup {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  directTab?: TabType;
  subItems?: SubMenuItem[];
  badge?: string;
  badgeClass?: string;
}

interface MenuSection {
  id: string;
  title: string;
  badge?: string;
  badgeClass?: string;
  groups: MenuGroup[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  academicMode,
  activeTab,
  setActiveTab,
  isOpenMobile,
  setIsOpenMobile,
  isCollapsed,
  setIsCollapsed,
  onOpenEditClassTeacherModal,
  onOpenLoginModal,
}) => {
  const {
    currentUser,
    userRole,
    activeAccount,
    classConfig,
    logout,
  } = useApp();

  // ── Phân chia rành mạch 2 Phân hệ lớn: ĐIỂM HỌC LỰC vs ĐIỂM RÈN LUYỆN ──
  const allMenuSections: MenuSection[] = [
    // ── PHÂN HỆ 1: CHẤM ĐIỂM HỌC LỰC (BỘ MÔN) ──
    ...(['teacher', 'admin', 'owner'].includes(userRole)
      ? [
          {
            id: 'academic',
            title: 'ĐIỂM HỌC LỰC (BỘ MÔN)',
            badge: "15' · 30' · 1 TIẾT · CK",
            badgeClass: 'bg-purple-900/60 text-purple-300 border-purple-700/60',
            groups: [
              {
                id: 'academic-gradebook',
                label: 'Sổ điểm & Lớp học',
                icon: BookOpen,
                subItems: [
                  {
                    id: 'gradebook' as TabType,
                    label: 'Sổ điểm bộ môn',
                    shortLabel: 'Sổ điểm',
                    icon: BookOpen,
                  },
                  {
                    id: 'teaching-classes' as TabType,
                    label: 'Lớp tôi dạy',
                    shortLabel: 'Lớp dạy',
                    icon: Users,
                  },
                  {
                    id: 'students' as TabType,
                    label: 'Danh sách học sinh',
                    shortLabel: 'Học sinh',
                    icon: Users,
                  },
                ],
              },
              {
                id: 'academic-teaching',
                label: 'Giảng dạy & Theo dõi',
                icon: CalendarCheck,
                subItems: [
                  {
                    id: 'subject-attendance' as TabType,
                    label: 'Điểm danh bộ môn',
                    shortLabel: 'Điểm danh',
                    icon: CalendarCheck,
                  },
                  {
                    id: 'subject-statistics' as TabType,
                    label: 'Thống kê GVBM',
                    shortLabel: 'Thống kê',
                    icon: LayoutDashboard,
                  },
                  {
                    id: 'teaching-schedule' as TabType,
                    label: 'Thời khóa biểu GVBM',
                    shortLabel: 'TKB GVBM',
                    icon: Calendar,
                  },
                  {
                    id: 'random-picker' as TabType,
                    label: 'Gọi tên ngẫu nhiên',
                    shortLabel: 'Gọi tên',
                    icon: Sparkles,
                  },
                ],
              },
            ],
          },
        ]
      : []),

    // ── PHÂN HỆ 2: CHẤM ĐIỂM RÈN LUYỆN (NỀ NẾP & HẠNH KIỂM) ──
    {
      id: 'conduct',
      title: 'ĐIỂM RÈN LUYỆN (NỀ NẾP)',
      badge: 'THI ĐUA · HẠNH KIỂM',
      badgeClass: 'bg-blue-900/60 text-blue-300 border-blue-700/60',
      groups: [
        // ── Group 1: Tổng quan ──
        {
          id: 'group-overview',
          label: 'Tổng quan',
          icon: LayoutDashboard,
          subItems: [
            {
              id: 'dashboard' as TabType,
              label: 'Tổng quan nề nếp',
              shortLabel: 'Tổng quan',
              icon: LayoutDashboard,
            },
            {
              id: 'weekly' as TabType,
              label: 'Tổng kết tuần',
              shortLabel: 'Tuần',
              icon: CalendarCheck,
            },
            {
              id: 'monthly' as TabType,
              label: 'Tổng kết tháng',
              shortLabel: 'Tháng',
              icon: CalendarRange,
            },
            {
              id: 'semester' as TabType,
              label: 'Đánh giá rèn luyện học kỳ',
              shortLabel: 'Học kỳ',
              icon: Award,
            },
          ],
        },

        // ── Group 2: Quản lý học sinh ──
        {
          id: 'group-students',
          label: 'Quản lý học sinh',
          icon: Users,
          subItems: [
            {
              id: 'students' as TabType,
              label: 'Danh sách học sinh',
              shortLabel: 'Danh sách',
              icon: Users,
            },
            ...(['teacher', 'admin', 'owner'].includes(userRole)
              ? [
                  {
                    id: 'subject-attendance' as TabType,
                    label: 'Điểm danh hàng ngày',
                    shortLabel: 'Điểm danh',
                    icon: CalendarCheck,
                  },
                ]
              : []),
            {
              id: 'attendance-report' as TabType,
              label: 'Chuyên cần & nghỉ học',
              shortLabel: 'Nghỉ học',
              icon: UserX,
            },
            ...(userRole !== 'monitor'
              ? [
                  {
                    id: 'zalo-composer' as TabType,
                    label: 'Liên hệ phụ huynh (Zalo)',
                    shortLabel: 'Gửi Zalo',
                    icon: MessageSquareText,
                  },
                  {
                    id: 'parent-report' as TabType,
                    label: 'Phiếu báo phụ huynh',
                    shortLabel: 'Phiếu báo PH',
                    icon: MessageSquareShare,
                  },
                ]
              : []),
          ],
        },

        // ── Group 3: Ghi nhận & Khen thưởng ──
        {
          id: 'group-records',
          label: 'Ghi nhận & Khen thưởng',
          icon: Award,
          subItems: [
            {
              id: 'daily-log' as TabType,
              label: 'Ghi nhận vi phạm & nề nếp',
              shortLabel: 'Ghi nhận',
              icon: FileSpreadsheet,
            },
            {
              id: 'categories' as TabType,
              label: 'Quy chế & Biểu điểm lỗi',
              shortLabel: 'Biểu điểm',
              icon: Tag,
            },
            ...(['teacher', 'admin', 'owner'].includes(userRole)
              ? [
                  {
                    id: 'seating-chart' as TabType,
                    label: 'Xếp tổ & Sơ đồ lớp',
                    shortLabel: 'Sơ đồ lớp',
                    icon: LayoutGrid,
                  },
                ]
              : []),
            ...(classConfig.classType !== 'subject' && ['teacher', 'admin', 'owner'].includes(userRole)
              ? [
                  {
                    id: 'collections' as TabType,
                    label: 'Quỹ & Thu chi của lớp',
                    shortLabel: 'Khoản thu',
                    icon: Wallet,
                  },
                ]
              : []),
          ],
        },

        // ── Group 4: Công cụ & Hệ thống ──
        {
          id: 'group-tools',
          label: 'Công cụ & Hệ thống',
          icon: Settings,
          subItems: [
            ...(classConfig.classType !== 'subject' && ['teacher', 'admin', 'owner'].includes(userRole)
              ? [
                  {
                    id: 'homeroom' as TabType,
                    label: 'Trợ lý GVCN',
                    shortLabel: 'Trợ lý GVCN',
                    icon: GraduationCap,
                  },
                  {
                    id: 'class-schedule' as TabType,
                    label: `TKB Lớp ${classConfig.className || 'chủ nhiệm'}`,
                    shortLabel: 'TKB Lớp',
                    icon: Calendar,
                  },
                ]
              : []),
            ...(userRole !== 'monitor'
              ? [
                  {
                    id: 'settings' as TabType,
                    label: 'Cài đặt & Sao lưu',
                    shortLabel: 'Cài đặt',
                    icon: Settings,
                  },
                ]
              : []),
            ...(userRole === 'admin' || userRole === 'owner'
              ? [
                  {
                    id: 'admin' as TabType,
                    label: 'Quản trị toàn trường',
                    shortLabel: 'Quản trị',
                    icon: ShieldCheck,
                  },
                ]
              : []),
          ],
        },
      ],
    },
  ];
  const menuSections: MenuSection[] = allMenuSections.filter(
    (section) => section.id === (academicMode ? 'academic' : 'conduct')
  );

  const menuGroups: MenuGroup[] = menuSections.flatMap((s) => s.groups);

  // Keep track of which accordion submenus are open
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    'group-overview': true,
    'group-students': true,
    'group-records': true,
    'group-tools': false,
    'academic-gradebook': true,
    'academic-teaching': true,
  });

  // Floating popover when collapsed on desktop
  const [hoveredGroup, setHoveredGroup] = useState<MenuGroup | null>(null);
  const [hoverPosition, setHoverPosition] = useState<{ top: number }>({ top: 0 });

  // Auto-expand group containing the activeTab
  useEffect(() => {
    menuGroups.forEach((group) => {
      if (group.subItems?.some((sub) => sub.id === activeTab)) {
        setExpandedGroups((prev) => ({ ...prev, [group.id]: true }));
      }
    });
  }, [activeTab]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const handleNavClick = (tab: TabType) => {
    setActiveTab(tab);
    setIsOpenMobile(false);
    setHoveredGroup(null);
  };

  // ── Mobile Left-Edge Swipe & Drawer Gestures ──
  const touchStartRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        touchStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.changedTouches.length === 1) {
        const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
        const deltaY = Math.abs(e.changedTouches[0].clientY - touchStartRef.current.y);

        // Vuốt từ mép trái màn hình (x <= 28px) sang phải để mở menu
        if (!isOpenMobile && touchStartRef.current.x <= 28 && deltaX > 45 && deltaY < 60) {
          setIsOpenMobile(true);
        }
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isOpenMobile, setIsOpenMobile]);

  const handleDrawerTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleDrawerTouchEnd = (e: React.TouchEvent) => {
    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    const deltaY = Math.abs(e.changedTouches[0].clientY - touchStartRef.current.y);
    // Vuốt từ phải sang trái trong drawer để đóng
    if (deltaX < -50 && deltaY < 80) {
      setIsOpenMobile(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 border-r border-slate-800 select-none">
      {/* ── Top Header / Brand ── */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/25 shrink-0">
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          {(!isCollapsed || isOpenMobile) && (
            <div className="min-w-0 transition-opacity duration-200">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black tracking-tight text-white uppercase truncate">
                  SỔ CHẤM ĐIỂM
                </h1>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-blue-500/25 text-blue-300 border border-blue-400/30">
                  v{APP_VERSION}
                </span>
              </div>
              <p className="text-[11px] text-blue-400 font-medium truncate">
                Năm học {classConfig.schoolYear || currentSchoolYear()}
              </p>
            </div>
          )}
        </div>

        {/* Mobile close button */}
        {isOpenMobile && (
          <button
            type="button"
            onClick={() => setIsOpenMobile(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Đóng thanh điều hướng"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* ── BỘ CHUYỂN PHÂN HỆ: GVCN vs GVBM & ĐỔI VAI TRÒ ── */}
      <div className="px-3 pt-3 pb-2 border-b border-slate-800 shrink-0 space-y-2">
        <div className="grid grid-cols-2 p-1 bg-slate-950/80 rounded-xl border border-slate-800/80 gap-1 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => handleNavClick('daily-log')}
            className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
              !academicMode
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
            title="Phân hệ GVCN: Chấm điểm rèn luyện (Nề nếp, chuyên cần, thi đua)"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            {(!isCollapsed || isOpenMobile) && <span>🏠 GVCN</span>}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('gradebook')}
            className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
              academicMode
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
            title="Phân hệ GVBM: Chấm điểm học lực bộ môn (15 phút, 30 phút, 1 tiết...)"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            {(!isCollapsed || isOpenMobile) && <span>📚 GVBM</span>}
          </button>
        </div>

        {/* Nút bấm Đổi vai trò GVCN/GVBM trực tiếp trong sidebar */}
        {(!isCollapsed || isOpenMobile) && onOpenEditClassTeacherModal && userRole !== 'monitor' && (
          <button
            type="button"
            onClick={onOpenEditClassTeacherModal}
            className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs active:scale-98"
            title="Cài đặt đổi vai trò Lớp Chủ nhiệm (GVCN) ↔ Lớp Bộ môn (GVBM), đổi môn dạy hoặc đổi giáo viên"
          >
            <UserCog className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>⚙️ Đổi GVCN / GVBM</span>
          </button>
        )}
      </div>

      {/* ── Navigation Tree Theo Phân Hệ ── */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4 scrollbar-thin scrollbar-thumb-slate-800">
        {menuSections.map((section) => (
          <div key={section.id} className="space-y-1">
            {/* Tiêu đề Section Header phân biệt rõ ràng */}
            {(!isCollapsed || isOpenMobile) ? (
              <div className="px-2 pt-2 pb-1 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {section.title}
                </span>
                {section.badge && (
                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${section.badgeClass}`}>
                    {section.badge}
                  </span>
                )}
              </div>
            ) : (
              <div className="my-2 border-t border-slate-800/80" />
            )}

            {section.groups.map((group) => {
              const Icon = group.icon;
              const isDirect = !!group.directTab;
              const isGroupActive = isDirect
                ? activeTab === group.directTab
                : group.subItems?.some((sub) => sub.id === activeTab);
              const isExpanded = !!expandedGroups[group.id];

              return (
                <div
                  key={group.id}
                  className="relative"
                  onMouseEnter={(e) => {
                    if (isCollapsed && !isOpenMobile && group.subItems?.length) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoverPosition({ top: rect.top });
                      setHoveredGroup(group);
                    }
                  }}
                  onMouseLeave={() => {
                    if (isCollapsed && !isOpenMobile) {
                      setHoveredGroup(null);
                    }
                  }}
                >
                  {/* Level 1 item */}
                  {isDirect ? (
                    <button
                      type="button"
                      onClick={() => handleNavClick(group.directTab!)}
                      title={isCollapsed && !isOpenMobile ? group.label : undefined}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                        isGroupActive
                          ? group.id === 'gradebook'
                            ? 'bg-purple-600 text-white shadow-sm shadow-purple-600/30'
                            : 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className={`h-5 w-5 shrink-0 ${isGroupActive ? 'text-white' : 'text-slate-400'}`} />
                        {(!isCollapsed || isOpenMobile) && (
                          <span className="truncate">{group.label}</span>
                        )}
                      </div>
                      {(!isCollapsed || isOpenMobile) && group.badge && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${group.badgeClass || 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                          {group.badge}
                        </span>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (isCollapsed && !isOpenMobile) {
                          setIsCollapsed(false);
                        }
                        toggleGroup(group.id);
                      }}
                      title={isCollapsed && !isOpenMobile ? group.label : undefined}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                        isGroupActive
                          ? 'text-blue-300 bg-blue-950/40 border border-blue-800/40'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className={`h-5 w-5 shrink-0 ${isGroupActive ? 'text-blue-400' : 'text-slate-400'}`} />
                        {(!isCollapsed || isOpenMobile) && (
                          <span className="truncate">{group.label}</span>
                        )}
                      </div>
                      {(!isCollapsed || isOpenMobile) && (
                        <ChevronDown
                          className={`h-4 w-4 text-slate-400 transition-transform duration-200 shrink-0 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                    </button>
                  )}

                  {/* Level 2 Submenu (Expanded view) */}
                  {(!isCollapsed || isOpenMobile) && !isDirect && isExpanded && group.subItems && (
                    <div className="mt-1 ml-4 pl-3 border-l-2 border-slate-800 space-y-1">
                      {group.subItems.map((sub) => {
                        const SubIcon = sub.icon;
                        const isSubActive = activeTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleNavClick(sub.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                              isSubActive
                                ? 'bg-blue-600 text-white font-semibold shadow-xs'
                                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                            }`}
                          >
                            <SubIcon className={`h-4 w-4 shrink-0 ${isSubActive ? 'text-white' : 'text-slate-500'}`} />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* ── Nút Xuất Tài Liệu Nổi Bật: Sổ điểm tất cả các lớp (.xlsx) khi ở Học Lực, hoặc Sổ Chủ Nhiệm (.docx) khi ở Rèn Luyện ── */}
        {userRole !== 'monitor' && (
          <div className="pt-2">
            {academicMode ? (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-export-all-gradebooks-modal'))}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-gradient-to-r from-purple-600/25 via-indigo-600/25 to-blue-600/25 hover:from-purple-600/40 hover:via-indigo-600/40 hover:to-blue-600/40 text-purple-200 border border-purple-500/40 text-xs font-bold transition shadow-xs cursor-pointer group active:scale-95 ${
                  isCollapsed && !isOpenMobile ? 'justify-center p-2' : ''
                }`}
                title="Xuất sổ điểm tất cả các lớp vào 1 file Excel (Mỗi lớp 1 sheet)"
              >
                <FileSpreadsheet className="h-4 w-4 text-purple-400 group-hover:scale-110 transition shrink-0" />
                {(!isCollapsed || isOpenMobile) && (
                  <div className="text-left flex-1 min-w-0">
                    <div className="text-white font-bold truncate">Sổ điểm các lớp (.xlsx)</div>
                    <div className="text-[10px] text-purple-300/80 truncate">Mỗi lớp 1 sheet · TT 22</div>
                  </div>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-homeroom-book-modal'))}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-gradient-to-r from-red-600/20 via-rose-600/20 to-amber-600/20 hover:from-red-600/30 hover:via-rose-600/30 hover:to-amber-600/30 text-rose-300 border border-red-500/30 text-xs font-bold transition shadow-xs cursor-pointer group active:scale-95 ${
                  isCollapsed && !isOpenMobile ? 'justify-center p-2' : ''
                }`}
                title="Xuất Sổ công tác giáo viên chủ nhiệm (.docx)"
              >
                <BookOpen className="h-4 w-4 text-rose-400 group-hover:scale-110 transition shrink-0" />
                {(!isCollapsed || isOpenMobile) && (
                  <div className="text-left flex-1 min-w-0">
                    <div className="text-white font-bold truncate">Sổ Chủ Nhiệm (.docx)</div>
                    <div className="text-[10px] text-rose-300/80 truncate">Theo mẫu sổ GVCN</div>
                  </div>
                )}
              </button>
            )}
          </div>
        )}
      </nav>

      {/* ── Bottom Section: Profile Card & Collapse Toggle ── */}
      <div className="p-3 border-t border-slate-800 space-y-2 shrink-0">
        {/* User Card */}
        {activeAccount && userRole !== 'guest' ? (
          <div
            onClick={onOpenLoginModal}
            className={`flex items-center gap-3 p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 cursor-pointer transition ${
              isCollapsed && !isOpenMobile ? 'justify-center p-2' : ''
            }`}
            title="Bấm để xem thông tin tài khoản"
          >
            <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
              {activeAccount.displayName.charAt(0).toUpperCase()}
            </div>
            {(!isCollapsed || isOpenMobile) && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate leading-tight">
                  {activeAccount.displayName}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {userRole === 'owner' ? 'Chủ hệ thống' : userRole === 'admin' ? 'Ban Giám Hiệu' : userRole === 'monitor' ? '⭐ Lớp trưởng chấm điểm' : (classConfig.classType === 'subject' ? `GVBM ${classConfig.subjectName || classConfig.teachingSubject ? `· Môn ${classConfig.subjectName || classConfig.teachingSubject}` : ''} • Lớp ${classConfig.className}` : `GVCN • Lớp ${classConfig.className}`)}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div
            onClick={onOpenLoginModal}
            className={`flex items-center gap-3 p-2 rounded-xl bg-blue-900/30 hover:bg-blue-900/50 border border-blue-500/30 cursor-pointer transition ${
              isCollapsed && !isOpenMobile ? 'justify-center p-2' : ''
            }`}
            title="Bấm để đăng nhập hệ thống"
          >
            <div className="h-8 w-8 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
              <LogIn className="h-4 w-4" />
            </div>
            {(!isCollapsed || isOpenMobile) && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-blue-400 truncate leading-tight">
                  Đăng nhập
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  Giáo viên & Quản trị
                </p>
              </div>
            )}
          </div>
        )}

        {/* Desktop Collapse/Expand Button */}
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden md:flex w-full items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-800/40 hover:bg-slate-800 text-slate-400 hover:text-slate-200 text-xs font-medium transition cursor-pointer"
          title={isCollapsed ? 'Mở rộng menu (256px)' : 'Thu gọn menu (72px)'}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" />
              <span>Thu gọn menu</span>
            </>
          )}
        </button>

        {(!isCollapsed || isOpenMobile) && (
          <div className="text-center pt-0.5 text-[10px] text-slate-500 font-mono tracking-tight select-text flex items-center justify-center gap-1.5">
            <span>Phiên bản v{APP_VERSION}</span>
            <button
              type="button"
              onClick={() => {
                if ('serviceWorker' in navigator) {
                  navigator.serviceWorker.getRegistrations().then((registrations) => {
                    registrations.forEach((r) => void r.unregister());
                  });
                }
                window.location.reload();
              }}
              className="text-blue-400 hover:text-blue-300 underline cursor-pointer"
              title="Bấm để xóa cache và cập nhật ngay bản mới nhất"
            >
              (Tải lại)
            </button>
          </div>
        )}
      </div>

      {/* Floating flyout menu when hovering collapsed group on desktop */}
      {isCollapsed && !isOpenMobile && hoveredGroup?.subItems && (
        <div
          style={{ top: `${hoverPosition.top}px` }}
          className="fixed left-20 z-50 w-56 bg-slate-850 dark:bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-2 animate-in fade-in slide-in-from-left-2 duration-150"
          onMouseEnter={() => setHoveredGroup(hoveredGroup)}
          onMouseLeave={() => setHoveredGroup(null)}
        >
          <div className="px-2.5 py-1.5 mb-1 border-b border-slate-800 font-bold text-xs text-white">
            {hoveredGroup.label}
          </div>
          <div className="space-y-1">
            {hoveredGroup.subItems.map((sub) => {
              const SubIcon = sub.icon;
              const isSubActive = activeTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handleNavClick(sub.id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs text-left transition cursor-pointer ${
                    isSubActive
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <SubIcon className="h-4 w-4 shrink-0" />
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Fixed/Sticky Sidebar */}
      <aside
        className={`hidden md:block shrink-0 sticky top-0 h-screen transition-all duration-300 ease-in-out z-30 ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Floating Left-edge Pull Handle for Mobile (Nút ẩn/hiện cạnh trái) */}
      {!isOpenMobile && (
        <button
          type="button"
          onClick={() => setIsOpenMobile(true)}
          className="md:hidden fixed left-0 top-1/2 -translate-y-1/2 z-30 flex items-center justify-center p-2 pl-1 rounded-r-2xl bg-slate-900/90 hover:bg-slate-850 text-slate-300 hover:text-white border-y border-r border-slate-700/80 shadow-xl backdrop-blur-md transition-all active:scale-95 cursor-pointer group"
          title="Mở menu danh mục bên trái (hoặc vuốt từ mép trái màn hình)"
          aria-label="Mở menu cạnh trái"
        >
          <ChevronRight className="h-4 w-4 text-blue-400 group-hover:translate-x-0.5 transition-transform" />
        </button>
      )}

      {/* Mobile Drawer (Ẩn/Hiện cạnh trái với hiệu ứng trượt mượt mà) */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-all duration-300 ${
          isOpenMobile ? 'visible opacity-100 pointer-events-auto' : 'invisible opacity-0 pointer-events-none'
        }`}
        aria-hidden={!isOpenMobile}
      >
        {/* Backdrop (Nhấp để đóng) */}
        <div
          className={`fixed inset-0 bg-slate-950/75 backdrop-blur-xs transition-opacity duration-300 ease-in-out ${
            isOpenMobile ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setIsOpenMobile(false)}
        />

        {/* Drawer Panel (Trượt mượt mà từ mép trái) */}
        <div
          onTouchStart={handleDrawerTouchStart}
          onTouchEnd={handleDrawerTouchEnd}
          className={`relative w-72 max-w-[85vw] h-full shadow-2xl z-10 transform transition-transform duration-300 ease-out ${
            isOpenMobile ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </div>
      </div>
    </>
  );
};
