import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HmsLandingPage } from './components/HmsLandingPage';
import { StaffLoginPage } from './components/StaffLoginPage';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './components/DashboardPage';
import { AppointmentsPage } from './components/AppointmentsPage';
import { PatientsPage } from './components/PatientsPage';
import { PedigreeBuilderPage } from './components/PedigreeBuilderPage';
import { ReportsPage } from './components/ReportsPage';
import { ConsultationsPage } from './components/ConsultationsPage';
import { FollowUpsPage } from './components/FollowUpsPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { WhatsAppIntegrationPage } from './components/WhatsAppIntegrationPage';
import { StaffAndAuditPage } from './components/StaffAndAuditPage';
import { ClinicSettingsPage } from './components/ClinicSettingsPage';
import { DoctorAvailabilityPage } from './components/DoctorAvailabilityPage';
import { LeadResearchPage } from './components/LeadResearchPage';
import { DashboardsHubPage } from './components/DashboardsHubPage';
import { HmsPortal } from './hms/HmsPortal';
import { getTranslations } from './lib/i18n';
import { getStaffRoutePath, parseStaffRoute, pushUrlPath } from './lib/routes';
import type { NavRoute, Patient } from './types';

function WorkspaceRouter() {
  const { authReady, staffSession, portalTarget, setPortalTarget, lang } = useAuth();
  const t = getTranslations(lang);
  const [route, setRouteState] = useState<NavRoute>(() => {
    if (typeof window === 'undefined') return 'dashboard';
    return parseStaffRoute(window.location.pathname) || 'dashboard';
  });
  const [activePatient, setActivePatient] = useState<Patient | null>(null);

  const navigate = useCallback((nextRoute: NavRoute) => {
    setRouteState(nextRoute);
    pushUrlPath(getStaffRoutePath(nextRoute));
  }, []);

  // Keep React route state synchronized with browser Back/Forward and F5 reloads
  useEffect(() => {
    const syncFromUrl = () => {
      const matched = parseStaffRoute(window.location.pathname);
      if (matched) {
        setRouteState(matched);
      } else if (staffSession) {
        setRouteState('dashboard');
      }
    };
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [staffSession]);

  // If authenticated staff hits `/` or login URL after auth resolves, sync route state from URL
  useEffect(() => {
    if (!authReady || !staffSession) return;
    const matched = parseStaffRoute(window.location.pathname);
    if (matched) {
      setRouteState(matched);
    } else {
      setRouteState('dashboard');
      pushUrlPath('/dashboard', true);
    }
  }, [authReady, staffSession]);

  // If an unauthenticated visitor opens a protected staff URL directly (e.g. /appointments),
  // redirect cleanly to the appropriate login screen with ?next=... so they land back after sign-in.
  useEffect(() => {
    if (!authReady || staffSession) return;
    const matched = parseStaffRoute(window.location.pathname);
    if (matched && matched !== 'dashboards') {
      const loginPath = matched === 'availability' ? '/doctor' : '/admin';
      const nextUrl = `${loginPath}?next=${encodeURIComponent(getStaffRoutePath(matched))}`;
      pushUrlPath(nextUrl, true);
      setPortalTarget(matched === 'availability' ? 'doctor_login' : 'admin_login');
    }
  }, [authReady, staffSession, setPortalTarget]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center text-sm text-[#5B6B7C]">
        {t.common.loading}
      </div>
    );
  }

  // Standalone interconnected HMS Platform (available at /hms regardless of clinic Firebase session)
  if (portalTarget === 'hms' || (typeof window !== 'undefined' && (window.location.pathname === '/hms' || window.location.pathname.startsWith('/hms/')))) {
    return (
      <HmsPortal
        onExit={() => {
          pushUrlPath('/');
          setPortalTarget('public');
        }}
      />
    );
  }

  // Unauthenticated experience: public website with deep links (NO patient login!)
  // or separate Super Admin (/admin) and Doctor (/doctor) login portals.
  if (!staffSession) {
    if (portalTarget === 'admin_login' || portalTarget === 'doctor_login') {
      return <StaffLoginPage mode={portalTarget} />;
    }
    if (portalTarget === 'dashboards') {
      return <DashboardsHubPage />;
    }
    return <HmsLandingPage />;
  }

  const role = staffSession.role;
  const renderPage = () => {
    switch (route) {
      case 'appointments':
        return <AppointmentsPage onNavigate={navigate} />;
      case 'patients':
        return <PatientsPage onSelectPatient={setActivePatient} onNavigate={navigate} />;
      case 'pedigree':
        return <PedigreeBuilderPage activePatient={activePatient} />;
      case 'reports':
        return <ReportsPage />;
      case 'consultations':
        return <ConsultationsPage activePatient={activePatient} />;
      case 'followups':
        return <FollowUpsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'availability':
        return role === 'doctor' ? <DoctorAvailabilityPage /> : <DashboardPage onNavigate={navigate} />;
      case 'whatsapp':
        return role === 'super_admin' ? <WhatsAppIntegrationPage /> : <DashboardPage onNavigate={navigate} />;
      case 'staff':
        return role === 'super_admin' ? <StaffAndAuditPage /> : <DashboardPage onNavigate={navigate} />;
      case 'leads':
        return role === 'super_admin' ? <LeadResearchPage /> : <DashboardPage onNavigate={navigate} />;
      case 'dashboards':
        return <DashboardsHubPage embedded onNavigateInApp={navigate} />;
      case 'settings':
        return role === 'super_admin' ? <ClinicSettingsPage /> : <DashboardPage onNavigate={navigate} />;
      default:
        return <DashboardPage onNavigate={navigate} />;
    }
  };

  return (
    <AppShell activeRoute={route} onNavigate={navigate}>
      {renderPage()}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
