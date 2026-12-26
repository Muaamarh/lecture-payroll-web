import { useState, type ReactNode } from 'react';
import {
  AlertCircle,
  Bell,
  CalendarDays,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Home,
  Info,
  LogOut,
  Menu,
  Search,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import type { AppScreen, UserRecord } from '../shared/types';
import { getRoleLabel } from '../utils/format';
import { UniversityEmblem } from './UniversityEmblem';

interface LayoutProps {
  currentUser: UserRecord;
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onSignOut: () => void;
  toastMessage: string | null;
  unreadNotificationsCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  children: ReactNode;
}

interface NavItem {
  id: AppScreen;
  label: string;
  icon: typeof Home;
}

export function Layout({
  currentUser,
  activeScreen,
  onNavigate,
  onSignOut,
  toastMessage,
  unreadNotificationsCount,
  searchQuery,
  onSearchChange,
  children,
}: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems: NavItem[] =
    currentUser.role === 'ACCOUNTANT'
      ? [
          { id: 'accountant', label: 'بوابة التدقيق المالي', icon: UserCheck },
          { id: 'about', label: 'حول', icon: Info },
        ]
      : currentUser.role === 'ADMIN'
        ? [
            { id: 'admin', label: 'بوابة الأدمن والقسم', icon: Shield },
            { id: 'accountant', label: 'معاينة التدقيق المالي', icon: UserCheck },
            { id: 'sheet', label: 'استمارة الشهر', icon: FileSpreadsheet },
            { id: 'schedule', label: 'الجدول والعطل', icon: CalendarDays },
            { id: 'data', label: 'البيانات والاستيراد', icon: Database },
            { id: 'about', label: 'حول', icon: Info },
          ]
        : [
            { id: 'dashboard', label: 'الرئيسية', icon: Home },
            { id: 'sheet', label: 'استمارة الشهر', icon: FileSpreadsheet },
            { id: 'schedule', label: 'الجدول والعطل', icon: CalendarDays },
            { id: 'data', label: 'البيانات والاستيراد', icon: Database },
            { id: 'about', label: 'حول', icon: Info },
          ];

  const handleNavClick = (screen: AppScreen) => {
    onNavigate(screen);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col">
      {/* Slide-in Right Sidebar Drawer (all screen sizes) */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الجانبية"
        >
          <aside className="w-72 max-w-[82vw] h-full bg-navy text-white shadow-drawer relative z-10 flex flex-col select-none">
            {/* University Header with X in exact same top-right spot as 3-line toggle */}
            <div className="px-3 sm:px-5 py-2.5 border-b border-white/10 flex items-center gap-3 min-h-[60px]">
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2 rounded-xl border border-white/20 text-white hover:bg-white/10 transition shrink-0"
                aria-label="إغلاق القائمة"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2.5 min-w-0">
                <UniversityEmblem size={38} className="shrink-0" />
                <div className="min-w-0">
                  <p className="font-cairo font-bold text-sm leading-tight truncate">
                    {currentUser.university}
                  </p>
                  <p className="text-[11px] text-white/75 truncate">
                    نظام مستحقات التدريسيين
                  </p>
                </div>
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-cairo transition ${
                      active
                        ? 'bg-white/15 text-white font-bold'
                        : 'text-white/80 hover:bg-white/10 hover:text-white font-medium'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Footer User Info aligned horizontally with Logout */}
            <div className="px-4 py-4 border-t border-white/10 bg-navy-deep/50 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-cairo font-bold text-white truncate">
                  {currentUser.fullName}
                </p>
                <p className="text-[11px] text-white/70 truncate">
                  {getRoleLabel(currentUser.role)}
                </p>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-cairo font-semibold text-white/85 hover:text-white hover:bg-white/10 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            </div>
          </aside>

          {/* Backdrop overlay */}
          <div
            className="flex-1 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 print-reset">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-5 lg:px-7 py-2.5">
          <div className="flex items-center justify-between gap-3">
            {/* Right Group: Always-visible 3-line toggle + Search */}
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((open) => !open)}
                className="p-2 rounded-xl border border-slate-200 bg-white text-navy hover:bg-slate-50 transition shrink-0"
                aria-label={sidebarOpen ? 'إخفاء القائمة الجانبية' : 'إظهار القائمة الجانبية'}
                aria-expanded={sidebarOpen}
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="relative flex-1 max-w-md hidden sm:block">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="بحث عن تدريسي، مادة، أو ملاحظة..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-navy transition"
                />
              </div>
            </div>

            {/* Notifications Bell Button (Professors only) */}
            <div className="flex items-center gap-2 shrink-0 select-none">
              {currentUser.role === 'PROFESSOR' && (
                <button
                  type="button"
                  onClick={() => onNavigate('notifications')}
                  className={`relative p-2 rounded-xl border transition ${
                    activeScreen === 'notifications'
                      ? 'bg-navy text-white border-navy'
                      : 'bg-white text-navy border-slate-200 hover:bg-slate-50'
                  }`}
                  aria-label="الإشعارات والتبليغات"
                  title="الإشعارات والتبليغات"
                >
                  <Bell className="w-5 h-5" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-3 sm:px-5 lg:px-7 py-5 sm:py-6 print-reset max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Floating Bottom Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-50 flex justify-center pointer-events-none"
          style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="pointer-events-auto max-w-md w-full sm:w-auto flex items-center gap-2.5 rounded-2xl bg-navy text-white border border-white/15 shadow-2xl px-4 py-3 text-xs sm:text-sm font-cairo animate-rise">
            {/^(تعذر|لا يمكن|انتهت|خطأ|يرجى)/.test(toastMessage) ? (
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span className="leading-snug">{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
