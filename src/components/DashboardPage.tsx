import { useEffect, useMemo, useState } from 'react';
import { Calendar, GitFork, MessageSquare, Send, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  askStaffAssistant,
  fetchStaffBookings,
  fetchStaffDoctors,
  fetchStaffPatients,
  fetchWhatsAppLogs,
} from '../lib/api';
import { formatClinicDate, getTranslations } from '../lib/i18n';
import type {
  DoctorProfile,
  NavRoute,
  NotificationLog,
  PublicAppointment,
  PublicPatientRecord,
} from '../types';
import { StatusText } from './StatusText';

export function DashboardPage({ onNavigate }: { onNavigate: (route: NavRoute) => void }) {
  const { staffSession, publicConfig, lang } = useAuth();
  const t = getTranslations(lang);
  const role = staffSession?.role || 'doctor';
  const timezone = publicConfig?.timezone || 'Asia/Karachi';

  const [bookings, setBookings] = useState<PublicAppointment[]>([]);
  const [patients, setPatients] = useState<PublicPatientRecord[]>([]);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [waLogs, setWaLogs] = useState<NotificationLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [assistantQ, setAssistantQ] = useState('');
  const [assistantReply, setAssistantReply] = useState('');
  const [assistantBusy, setAssistantBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const tasks: Promise<void>[] = [
      fetchStaffBookings().then((r) => {
        if (active) setBookings(r.appointments);
      }),
      fetchStaffPatients().then((r) => {
        if (active) setPatients(r.patients);
      }),
      fetchStaffDoctors().then((r) => {
        if (active) setDoctors(r.doctors);
      }),
    ];
    if (role === 'super_admin') {
      tasks.push(
        fetchWhatsAppLogs().then((r) => {
          if (active) setWaLogs(r.logs);
        })
      );
    }
    Promise.allSettled(tasks).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [role]);

  const today = new Date().toISOString().slice(0, 10);
  const todaysVisits = bookings.filter((a) => a.date === today && a.status !== 'cancelled').length;
  const pendingApprovals = bookings.filter(
    (a) => a.status === 'pending' || a.status === 'reschedule_requested'
  ).length;
  const waIssues = waLogs.filter((l) => l.status === 'failed' || l.status === 'not_configured').length;

  const recentBookings = useMemo(
    () => bookings.filter((a) => a.status !== 'cancelled').slice(0, 7),
    [bookings]
  );

  const workload = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of doctors.filter((x) => x.active)) counts[d.fullName] = 0;
    for (const a of bookings) {
      if (a.status !== 'cancelled') {
        counts[a.doctorName] = (counts[a.doctorName] || 0) + 1;
      }
    }
    const max = Math.max(1, ...Object.values(counts));
    return Object.entries(counts).map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / max) * 100),
    }));
  }, [bookings, doctors]);

  const handleAskAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistantQ.trim()) return;
    setAssistantBusy(true);
    setAssistantReply('');
    try {
      const snapshot = JSON.stringify({
        todayDate: today,
        todaysVisits,
        totalBookings: bookings.length,
        pendingApprovals,
        patientsCount: patients.length,
        doctorWorkload: workload.map((w) => ({ doctor: w.name, bookings: w.count })),
      });
      const res = await askStaffAssistant(assistantQ, snapshot);
      setAssistantReply(res.answer || '');
    } catch (err) {
      setAssistantReply(err instanceof Error ? err.message : 'Unable to reach assistant.');
    } finally {
      setAssistantBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#167D89] mb-1">{t.roles[role]}</p>
          <h2 className="text-2xl font-bold text-[#102A43]">{t.dashboard.greeting}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer whitespace-nowrap"
          >
            <Calendar className="w-4 h-4" />
            {t.dashboard.quickBook}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('patients')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            {t.dashboard.quickPatient}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pedigree')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer whitespace-nowrap"
          >
            <GitFork className="w-4 h-4" />
            {t.dashboard.quickPedigree}
          </button>
        </div>
      </div>

      {/* Live KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">{t.dashboard.kpiToday}</p>
          <p className="text-2xl font-bold text-[#102A43] mt-2 tabular-nums font-mono">
            {loading ? '—' : todaysVisits}
          </p>
        </div>
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">{t.dashboard.kpiPendingApprovals}</p>
          <p className="text-2xl font-bold text-[#D97706] mt-2 tabular-nums font-mono">
            {loading ? '—' : pendingApprovals}
          </p>
        </div>
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">{t.dashboard.kpiTotalPatients}</p>
          <p className="text-2xl font-bold text-[#102A43] mt-2 tabular-nums font-mono">
            {loading ? '—' : patients.length}
          </p>
        </div>
        {role === 'super_admin' ? (
          <button
            type="button"
            onClick={() => onNavigate('whatsapp')}
            className="text-start bg-white border border-[#DCE4EC] rounded-xl p-5 hover:border-[#167D89] transition-colors cursor-pointer"
          >
            <p className="text-xs text-[#5B6B7C]">{t.dashboard.kpiWhatsAppFailed}</p>
            <p className="text-2xl font-bold text-[#102A43] mt-2 tabular-nums font-mono">
              {loading ? '—' : waIssues}
            </p>
          </button>
        ) : (
          <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
            <p className="text-xs text-[#5B6B7C]">
              {lang === 'ur' ? 'تفویض کردہ کل ملاقاتیں' : 'Total assigned bookings'}
            </p>
            <p className="text-2xl font-bold text-[#102A43] mt-2 tabular-nums font-mono">
              {loading ? '—' : bookings.length}
            </p>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE4EC] flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#102A43]">{t.dashboard.upcomingTitle}</h3>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-[#167D89] hover:underline cursor-pointer"
            >
              {t.common.viewAll}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                  <th className="text-start font-medium px-5 py-3">
                    {lang === 'ur' ? 'ریفرنس اور تاریخ' : 'Ref & Date'}
                  </th>
                  <th className="text-start font-medium px-4 py-3">{t.common.patient}</th>
                  <th className="text-start font-medium px-4 py-3">{t.common.doctor}</th>
                  <th className="text-start font-medium px-4 py-3">{t.common.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC]">
                {loading && (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-[#5B6B7C]">
                      {t.common.loading}
                    </td>
                  </tr>
                )}
                {!loading && recentBookings.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-[#5B6B7C]">
                      {lang === 'ur'
                        ? 'ابھی کوئی ملاقات درج نہیں۔ مریضوں کی آن لائن بکنگ یہاں خودکار طور پر ظاہر ہوگی۔'
                        : 'No bookings yet. Public patient bookings will appear here automatically.'}
                    </td>
                  </tr>
                )}
                {!loading &&
                  recentBookings.map((appt) => (
                    <tr key={appt.id} className="hover:bg-[#F5F7FA]/60">
                      <td className="px-5 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-[#102A43]">{appt.referenceNumber}</div>
                        <div className="text-[#5B6B7C]">
                          {formatClinicDate(appt.date, lang, timezone)} · {appt.startTime}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#102A43]">{appt.patientName}</div>
                        <div className="text-xs text-[#5B6B7C] font-mono">{appt.patientMobile}</div>
                      </td>
                      <td className="px-4 py-3 text-[#243447] whitespace-nowrap">{appt.doctorName}</td>
                      <td className="px-4 py-3">
                        <StatusText
                          status={appt.status}
                          label={t.status[appt.status] || appt.status}
                        />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
            <h3 className="text-base font-semibold text-[#102A43] mb-4">{t.dashboard.workloadTitle}</h3>
            <div className="space-y-4">
              {workload.length === 0 && (
                <p className="text-sm text-[#5B6B7C]">{t.common.noData}</p>
              )}
              {workload.map((w) => (
                <div key={w.name}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#243447] truncate">{w.name}</span>
                    <span className="font-mono tabular-nums text-[#5B6B7C]">{w.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EAF5F4] overflow-hidden">
                    <div
                      className="h-full bg-[#167D89] rounded-full"
                      style={{ width: `${Math.max(4, w.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <MessageSquare className="w-4 h-4 text-[#167D89]" />
              <h3 className="text-base font-semibold text-[#102A43]">{t.dashboard.assistantTitle}</h3>
            </div>
            <form onSubmit={handleAskAssistant} className="space-y-3">
              <textarea
                value={assistantQ}
                onChange={(e) => setAssistantQ(e.target.value)}
                rows={2}
                placeholder={t.dashboard.assistantPlaceholder}
                className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-[#F5F7FA] focus:bg-white focus:border-[#167D89] outline-none resize-none"
              />
              <button
                type="submit"
                disabled={assistantBusy || !assistantQ.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {assistantBusy ? t.common.loading : t.dashboard.assistantSubmit}
              </button>
            </form>
            {assistantReply && (
              <div className="mt-4 p-3 rounded-lg bg-[#EAF5F4] text-xs text-[#243447] leading-relaxed whitespace-pre-wrap">
                {assistantReply}
              </div>
            )}
            <p className="mt-3 text-[11px] text-[#5B6B7C] leading-snug">{t.common.clinicalDisclaimer}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
