import { useCallback, useEffect, useState } from 'react';
import { getHmsToken, hmsApi, setHmsToken, type HmsBootstrap } from './hmsApi';
import { getMenuForDepartment } from './hmsConfig';
import { HmsLoginPage } from './HmsLoginPage';
import { HmsShell } from './HmsShell';
import { HmsOverview } from './views/HmsOverview';
import {
  AuditLogsView,
  CatalogsView,
  ComplaintsView,
  DepartmentsView,
  FormsBuilderView,
  HospitalProfileView,
  NotificationsView,
  ReportsView,
  RolesMatrixView,
  UsersView,
} from './views/HmsAdminViews';
import {
  DoctorWorkspaceView,
  EmergencyView,
  IpdView,
  NursingView,
  OtView,
  PatientsView,
  ReceptionView,
} from './views/HmsClinicalViews';
import {
  BillingView,
  HrView,
  InventoryView,
  LabView,
  MedicalRecordsView,
  PharmacyView,
  RadiologyView,
  SpecialtyView,
} from './views/HmsDepartmentViews';
import { HmsDynamicFormModal } from './views/HmsDynamicFormModal';

interface HmsPortalProps {
  onExit: () => void;
}

export function HmsPortal({ onExit }: HmsPortalProps) {
  const [data, setData] = useState<HmsBootstrap | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeDeptId, setActiveDeptId] = useState('super_admin');
  const [activeMenuId, setActiveMenuId] = useState('overview');
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);

  const notify = useCallback((msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadData = useCallback(async (syncDept = false) => {
    if (!getHmsToken()) return;
    setLoading(true);
    try {
      const boot = await hmsApi.bootstrap();
      setData(boot);
      if (syncDept) {
        const parts = window.location.pathname.split('/').filter(Boolean);
        const urlDept = parts[1];
        const urlTab = parts[2];
        const validDept = boot.user.roleKey === 'super_admin' && urlDept && boot.departments.some((d) => d.id === urlDept && d.enabled)
          ? urlDept
          : boot.user.departmentId;
        setActiveDeptId(validDept);
        setActiveMenuId(urlTab || 'overview');
      }
    } catch (err: any) {
      setHmsToken(null);
      setData(null);
      notify(err?.message || 'Session expired. Please sign in again.', 'err');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (getHmsToken()) loadData(true);
  }, [loadData]);

  const handleSelectMenu = (menuId: string) => {
    setActiveMenuId(menuId);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/hms/${activeDeptId}/${menuId}`);
    }
  };

  const handleSwitchDept = (deptId: string) => {
    setActiveDeptId(deptId);
    setActiveMenuId('overview');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/hms/${deptId}/overview`);
    }
  };

  const handleLogout = async () => {
    try {
      await hmsApi.logout();
    } catch {}
    setHmsToken(null);
    setData(null);
  };

  if (!data) {
    if (loading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
          Loading HMS workspace...
        </div>
      );
    }
    return <HmsLoginPage onSuccess={() => loadData(true)} onExit={onExit} />;
  }

  const menu = getMenuForDepartment(activeDeptId);
  const activeItem = menu.find((m) => m.id === activeMenuId) || menu[0];

  const renderActiveView = () => {
    switch (activeItem.viewKey) {
      case 'overview':
        return <HmsOverview data={data} activeDeptId={activeDeptId} onNavigate={handleSelectMenu} />;
      case 'profile':
        return <HospitalProfileView data={data} onRefresh={() => loadData(false)} notify={notify} />;
      case 'departments':
        return <DepartmentsView data={data} onRefresh={() => loadData(false)} notify={notify} />;
      case 'users':
        return <UsersView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'roles':
        return <RolesMatrixView data={data} onRefresh={() => loadData(false)} notify={notify} />;
      case 'catalogs':
      case 'settings':
        return <CatalogsView data={data} initialTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'forms':
        return <FormsBuilderView data={data} initialTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'reports':
        return <ReportsView data={data} notify={notify} />;
      case 'notifications':
        return <NotificationsView data={data} onRefresh={() => loadData(false)} />;
      case 'complaints':
        return <ComplaintsView data={data} onRefresh={() => loadData(false)} notify={notify} />;
      case 'audit':
        return <AuditLogsView data={data} />;
      case 'patients':
        return <PatientsView data={data} onRefresh={() => loadData(false)} notify={notify} />;
      case 'reception':
        return <ReceptionView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'doctor':
        return <DoctorWorkspaceView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'nursing':
        return <NursingView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'emergency':
        return <EmergencyView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'ipd':
        return <IpdView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'ot':
        return <OtView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'lab':
        return <LabView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'radiology':
        return <RadiologyView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'pharmacy':
        return <PharmacyView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'billing':
        return <BillingView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'inventory':
        return <InventoryView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'hr':
        return <HrView data={data} subTab={activeItem.subTab} onRefresh={() => loadData(false)} notify={notify} />;
      case 'mrd':
        return <MedicalRecordsView data={data} />;
      case 'specialty':
        return <SpecialtyView data={data} departmentId={activeDeptId} onRefresh={() => loadData(false)} notify={notify} />;
      default:
        return <HmsOverview data={data} activeDeptId={activeDeptId} onNavigate={handleSelectMenu} />;
    }
  };

  return (
    <>
      <HmsShell
        data={data}
        activeDeptId={activeDeptId}
        onSwitchDept={handleSwitchDept}
        menu={menu}
        activeMenuId={activeItem.id}
        onSelectMenu={handleSelectMenu}
        onRefresh={() => loadData(false)}
        onOpenPassword={() => setShowPasswordModal(true)}
        onLogout={handleLogout}
        onExitPublic={onExit}
      >
        {renderActiveView()}
      </HmsShell>

      {showPasswordModal && (
        <HmsDynamicFormModal
          title="Change Account Password"
          fields={[
            { name: 'currentPassword', label: 'Current Password', type: 'password', required: true },
            { name: 'newPassword', label: 'New Password (min 8 chars)', type: 'password', required: true },
          ]}
          submitLabel="Update Password"
          onClose={() => setShowPasswordModal(false)}
          onSubmit={async (v) => {
            await hmsApi.changePassword(v.currentPassword, v.newPassword);
            notify('Password updated successfully.');
          }}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium text-white ${
            toast.type === 'err' ? 'bg-rose-600' : 'bg-slate-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </>
  );
}
