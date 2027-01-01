import type { NavRoute, PortalTarget } from '../types';

const STAFF_ROUTE_PATHS: Partial<Record<NavRoute, string>> = {
  dashboard: '/dashboard',
  appointments: '/appointments',
  patients: '/patients',
  pedigree: '/pedigree',
  reports: '/reports',
  consultations: '/consultations',
  followups: '/followups',
  analytics: '/analytics',
  availability: '/availability',
  whatsapp: '/whatsapp',
  staff: '/staff',
  settings: '/settings',
  leads: '/leads',
  dashboards: '/dashboards',
};

const PATH_TO_STAFF_ROUTE: Record<string, NavRoute> = {
  '/dashboard': 'dashboard',
  '/overview': 'dashboard',
  '/appointments': 'appointments',
  '/patients': 'patients',
  '/pedigree': 'pedigree',
  '/reports': 'reports',
  '/consultations': 'consultations',
  '/followups': 'followups',
  '/follow-ups': 'followups',
  '/analytics': 'analytics',
  '/availability': 'availability',
  '/whatsapp': 'whatsapp',
  '/staff': 'staff',
  '/settings': 'settings',
  '/leads': 'leads',
  '/dashboards': 'dashboards',
  '/hub': 'dashboards',
  '/all-dashboards': 'dashboards',
};

function normalizePath(pathname: string): string {
  const clean = pathname.toLowerCase().replace(/\/+$/, '');
  return clean || '/';
}

export function parseStaffRoute(pathname: string): NavRoute | null {
  return PATH_TO_STAFF_ROUTE[normalizePath(pathname)] || null;
}

export function parsePortalTarget(pathname: string, hash: string): PortalTarget {
  const p = normalizePath(pathname);
  const h = hash.toLowerCase();
  if (p === '/admin' || p === '/admin-login' || h === '#admin' || h === '#admin-login') {
    return 'admin_login';
  }
  if (p === '/doctor' || p === '/doctor-login' || h === '#doctor' || h === '#doctor-login') {
    return 'doctor_login';
  }
  if (p === '/hms' || p.startsWith('/hms/') || h === '#hms') {
    return 'hms';
  }
  if (p === '/dashboards' || p === '/hub' || p === '/all-dashboards' || h === '#dashboards') {
    return 'dashboards';
  }
  return 'public';
}

export function getStaffRoutePath(route: NavRoute): string {
  return STAFF_ROUTE_PATHS[route] || '/dashboard';
}

export function getPortalPath(target: PortalTarget): string {
  if (target === 'admin_login') return '/admin';
  if (target === 'doctor_login') return '/doctor';
  if (target === 'dashboards') return '/dashboards';
  if (target === 'hms') return '/hms';
  return '/';
}

export function pushUrlPath(path: string, replace = false): void {
  if (typeof window === 'undefined') return;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current === path) return;
  if (replace) {
    window.history.replaceState(null, '', path);
  } else {
    window.history.pushState(null, '', path);
  }
}
