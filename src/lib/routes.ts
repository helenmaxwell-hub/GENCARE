import type { NavRoute, PortalTarget } from '../types';

export type PublicSection = 'top' | 'features' | 'coming-soon' | 'services' | 'doctors' | 'book' | 'manage' | 'contact';

export const STAFF_ROUTE_PATHS: Partial<Record<NavRoute, string>> = {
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
};

const PATH_TO_PUBLIC_SECTION: Record<string, PublicSection> = {
  '/': 'top',
  '/features': 'features',
  '/coming-soon': 'coming-soon',
  '/roadmap': 'coming-soon',
  '/services': 'services',
  '/doctors': 'doctors',
  '/book': 'book',
  '/manage': 'manage',
  '/contact': 'contact',
};

export function normalizePath(pathname: string): string {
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
  return 'public';
}

export function parsePublicSection(pathname: string, hash: string): PublicSection | null {
  const p = normalizePath(pathname);
  if (p !== '/' && PATH_TO_PUBLIC_SECTION[p]) {
    return PATH_TO_PUBLIC_SECTION[p];
  }
  const h = hash.toLowerCase().replace(/^#/, '');
  if (
    h === 'features' ||
    h === 'coming-soon' ||
    h === 'services' ||
    h === 'doctors' ||
    h === 'book' ||
    h === 'manage' ||
    h === 'contact'
  ) {
    return h;
  }
  return null;
}

export function getStaffRoutePath(route: NavRoute): string {
  return STAFF_ROUTE_PATHS[route] || '/dashboard';
}

export function getPortalPath(target: PortalTarget): string {
  if (target === 'admin_login') return '/admin';
  if (target === 'doctor_login') return '/doctor';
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
