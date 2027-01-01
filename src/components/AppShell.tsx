import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Clock,
  FileSpreadsheet,
  FileText,
  GitFork,
  Globe,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Shield,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatClinicClock, getTranslations } from '../lib/i18n';
import type { NavRoute, StaffRole } from '../types';
import { BrandMark } from './BrandMark';

interface NavItem {
  route: NavRoute;
  icon: React.ComponentType<{ className?: string }>;
  roles: StaffRole[];
}

const NAV_ITEMS: NavItem[] = [
  { route: 'dashboard', icon: LayoutDashboard, roles: ['super_admin', 'doctor'] },
  { route: 'dashboards', icon: LayoutGrid, roles: ['super_admin', 'doctor'] },
  { route: 'appointments', icon: Calendar, roles: ['super_admin', 'doctor'] },
  { route: 'patients', icon: Users, roles: ['super_admin', 'doctor'] },
  { route: 'pedigree', icon: GitFork, roles: ['super_admin', 'doctor'] },
  { route: 'reports', icon: FileText, roles: ['super_admin', 'doctor'] },
  { route: 'consultations', icon: Stethoscope, roles: ['super_admin', 'doctor'] },
  { route: 'followups', icon: ListChecks, roles: ['super_admin', 'doctor'] },
  { route: 'analytics', icon: BarChart3, roles: ['super_admin', 'doctor'] },
  { route: 'availability', icon: Clock, roles: ['doctor'] },
  { route: 'whatsapp', icon: MessageSquare, roles: ['super_admin'] },
  { route: 'staff', icon: Shield, roles: ['super_admin'] },
  { route: 'leads', icon: FileSpreadsheet, roles: ['super_admin'] },
  { route: 'settings', icon: Settings, roles: ['super_admin'] },
];

export function AppShell({
  activeRoute,
  onNavigate,
  children,
}: {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  children: React.ReactNode;
}) {
  const { appUser, staffSession, isDemoSession, firebaseDemoNote, publicConfig, lang, setLang, signOut } = useAuth();
  const t = getTranslations(lang);
  const [mobileOpen, setMobileOpen] = useState(false);
  const timezone = publicConfig?.timezone || 'Asia/Karachi';
  const [clock, setClock] = useState(() => formatClinicClock(timezone, lang));

  useEffect(() => {
    setClock(formatClinicClock(timezone, lang));
    const timer = window.setInterval(() => setClock(formatClinicClock(timezone, lang)), 60000);
    return () => window.clearInterval(timer);
  }, [timezone, lang]);

  const role: StaffRole = staffSession?.role || 'doctor';
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));
  const currentLabel = t.nav[activeRoute] || activeRoute;
  const displayName = staffSession?.name || appUser?.displayName || 'Staff';

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#102A43] text-white">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark variant="teal" size="sm" />
          <div className="min-w-0">
            <p className="text-base font-bold tracking-tight leading-none">{t.brand}</p>
            <p className="text-[11px] text-white/60 truncate mt-1">
              {role === 'super_admin' ? t.auth.adminTitle : t.auth.doctorTitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-white/70 hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => {
                onNavigate(item.route);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'bg-[#167D89] text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.nav[item.route]}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 shrink-0 space-y-2.5">
        <div className="flex items-center gap-3">
          {appUser?.photoURL ? (
            <img
              src={appUser.photoURL}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-white/20"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center text-xs font-semibold shrink-0">
              {displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{displayName}</p>
            <p className="text-xs text-[#9FE0D7] truncate">
              {t.roles[role]}
              {isDemoSession ? (lang === 'ur' ? ' · ڈیمو' : ' · Demo') : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white/85 bg-white/10 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          {t.common.signOut}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex">
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen z-20">
        {renderSidebarContent()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[268px] max-w-[82vw] h-full shadow-xl">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-[#102A43]/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#DCE4EC] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#102A43] hover:bg-[#EAF5F4] rounded-lg cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="hidden sm:inline text-[#5B6B7C]">{t.brand}</span>
              <span className="hidden sm:inline text-[#DCE4EC]">/</span>
              <h1 className="font-semibold text-[#102A43] truncate text-base">{currentLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-[#5B6B7C] font-mono tabular-nums whitespace-nowrap">
              {clock} · {timezone}
            </span>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#EAF5F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#167D89]" />
              {t.common.language}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-4">
          {firebaseDemoNote && (
            <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
              {firebaseDemoNote}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
