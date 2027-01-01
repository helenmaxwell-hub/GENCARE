import React, { useState } from 'react';
import {
  Bell,
  Building2,
  KeyRound,
  LogOut,
  Menu,
  RefreshCw,
  X,
} from 'lucide-react';
import type { HmsBootstrap } from './hmsApi';
import type { HmsMenuItem } from './hmsConfig';

interface HmsShellProps {
  data: HmsBootstrap;
  activeDeptId: string;
  onSwitchDept: (deptId: string) => void;
  menu: HmsMenuItem[];
  activeMenuId: string;
  onSelectMenu: (id: string) => void;
  onRefresh: () => void;
  onOpenPassword: () => void;
  onLogout: () => void;
  onExitPublic: () => void;
  children: React.ReactNode;
}

export function HmsShell({
  data,
  activeDeptId,
  onSwitchDept,
  menu,
  activeMenuId,
  onSelectMenu,
  onRefresh,
  onOpenPassword,
  onLogout,
  onExitPublic,
  children,
}: HmsShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const unreadCount = data.notifications.filter((n) => !(n.readBy || []).includes(data.user.id)).length;
  const activeDept = data.departments.find((d) => d.id === activeDeptId);
  const isSuperAdmin = data.user.roleKey === 'super_admin';
  const enabledDepts = data.departments.filter((d) => d.enabled);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2">
        <button type="button" onClick={onExitPublic} className="flex items-center gap-2.5 text-left cursor-pointer">
          <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-400/30 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-teal-300" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold truncate leading-tight">GENCARE HMS</div>
            <div className="text-[10px] text-teal-300 truncate">{activeDept?.code || 'SYS'} · {activeDept?.name || 'Workspace'}</div>
          </div>
        </button>
        <button type="button" onClick={() => setDrawerOpen(false)} className="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer" aria-label="Close navigation">
          <X className="w-4 h-4" />
        </button>
      </div>

      {isSuperAdmin && (
        <div className="px-3 py-2.5 border-b border-white/10">
          <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">Switch Department</label>
          <select
            value={activeDeptId}
            onChange={(e) => {
              onSwitchDept(e.target.value);
              setDrawerOpen(false);
            }}
            className="w-full px-2.5 py-1.5 text-xs bg-slate-800 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-teal-400"
          >
            {enabledDepts.map((d) => (
              <option key={d.id} value={d.id}>
                [{d.code}] {d.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {menu.map((item) => {
          const active = item.id === activeMenuId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectMenu(item.id);
                setDrawerOpen(false);
              }}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${
                active
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="truncate">{item.label}</span>
              {item.viewKey === 'notifications' && unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold">{unreadCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2 text-xs">
        <div className="px-2">
          <div className="font-semibold text-white truncate">{data.user.fullName}</div>
          <div className="text-[11px] text-slate-400 truncate">{data.role?.label || data.user.roleKey}</div>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={onOpenPassword} className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] cursor-pointer">
            <KeyRound className="w-3 h-3" /> Password
          </button>
          <button type="button" onClick={onLogout} className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-[11px] cursor-pointer">
            <LogOut className="w-3 h-3" /> Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-64 max-w-[82vw] h-full">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                {menu.find((m) => m.id === activeMenuId)?.label || 'Dashboard'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">{data.hospitalProfile.name}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              title="Refresh data"
              aria-label="Refresh data"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const ntfItem = menu.find((m) => m.viewKey === 'notifications');
                if (ntfItem) onSelectMenu(ntfItem.id);
              }}
              className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
