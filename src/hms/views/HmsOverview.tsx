import {
  Activity,
  AlertTriangle,
  BedDouble,
  Building2,
  CalendarClock,
  CreditCard,
  FlaskConical,
  Pill,
  ScanLine,
  Users,
} from 'lucide-react';
import type { HmsBootstrap } from '../hmsApi';
import { StatusBadge } from './HmsDataTable';

interface HmsOverviewProps {
  data: HmsBootstrap;
  activeDeptId: string;
  onNavigate: (menuId: string) => void;
}

export function HmsOverview({ data, activeDeptId, onNavigate }: HmsOverviewProps) {
  const a = data.analytics;
  const dept = data.departments.find((d) => d.id === activeDeptId);
  const currency = data.hospitalProfile.currency || 'PKR';

  const kpis = [
    { label: 'Registered Patients', value: a.totalPatients, icon: Users, tone: 'text-teal-700 bg-teal-50' },
    { label: 'OPD Appointments', value: `${a.todayAppointments} today`, sub: `${a.totalAppointments} total`, icon: CalendarClock, tone: 'text-sky-700 bg-sky-50' },
    { label: 'Bed Occupancy', value: `${a.occupiedBeds} / ${a.totalBeds}`, sub: `${a.availableBeds} available`, icon: BedDouble, tone: 'text-indigo-700 bg-indigo-50' },
    { label: 'Pending Lab Orders', value: a.pendingLab, icon: FlaskConical, tone: 'text-amber-700 bg-amber-50' },
    { label: 'Pending Radiology', value: a.pendingRad, icon: ScanLine, tone: 'text-violet-700 bg-violet-50' },
    { label: 'Pending Prescriptions', value: a.pendingRx, icon: Pill, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Revenue Collected', value: `${currency} ${a.totalRevenue.toLocaleString()}`, sub: `Outstanding ${currency} ${a.totalOutstanding.toLocaleString()}`, icon: CreditCard, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Active Departments', value: `${a.enabledDepartments} / ${a.totalDepartments}`, sub: `${a.activeUsers} active staff`, icon: Building2, tone: 'text-slate-700 bg-slate-100' },
  ];

  const unreadAlerts = data.notifications.filter((n) => !(n.readBy || []).includes(data.user.id));

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-r from-slate-900 to-teal-900 rounded-xl p-5 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-teal-200 font-medium">
            {dept?.code || 'HMS'} · Connected Hospital Workspace
          </p>
          <h2 className="text-xl font-bold mt-1">{dept?.name || data.hospitalProfile.name}</h2>
          <p className="text-xs text-slate-200 mt-1 max-w-2xl">
            {dept?.description || 'Separate dashboards for every department, connected through one complete system and centrally managed by one Super Admin.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeDeptId === 'super_admin' && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('departments')}
                className="px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer"
              >
                Manage Departments
              </button>
              <button
                type="button"
                onClick={() => onNavigate('roles')}
                className="px-3.5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Roles & Permissions
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">{k.label}</p>
                <p className="text-xl font-bold text-slate-900 mt-1">{k.value}</p>
                {k.sub && <p className="text-[11px] text-slate-400 mt-0.5">{k.sub}</p>}
              </div>
              <div className={`p-2 rounded-lg ${k.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Alerts & Pending Tasks
            </h3>
            <span className="text-xs text-slate-500">{unreadAlerts.length} unread</span>
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {data.notifications.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No active alerts for your department.</p>
            ) : (
              data.notifications.slice(0, 6).map((n) => (
                <div key={n.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">{n.title}</span>
                    <StatusBadge value={n.severity} />
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-600" /> Connected Operational Summary
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Emergency Open Cases</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{a.emergencyOpen}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Scheduled OT Surgeries</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{a.otScheduled}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Low Stock Medicines</div>
              <div className={`text-lg font-bold mt-0.5 ${a.lowStockMedicines > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                {a.lowStockMedicines}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-slate-500">Low Stock Supplies</div>
              <div className={`text-lg font-bold mt-0.5 ${a.lowStockInventory > 0 ? 'text-amber-600' : 'text-emerald-700'}`}>
                {a.lowStockInventory}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 col-span-2 flex items-center justify-between">
              <div>
                <div className="text-slate-500">Optional External Integrations</div>
                <div className="text-xs text-slate-700 mt-0.5">
                  PACS/DICOM: <strong>Not configured</strong> · WhatsApp MCP:{' '}
                  <strong>{data.hospitalProfile.whatsappConfigured ? 'Configured' : 'Not configured'}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
