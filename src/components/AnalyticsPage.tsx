import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { fetchAppointments, fetchFollowUps, fetchPatients, fetchWaitlist } from '../lib/db';
import { getTranslations } from '../lib/i18n';
import type { Appointment, FollowUpTask, Patient, WaitlistEntry } from '../types';

const COLORS = ['#102A43', '#167D89', '#159B78', '#D97706', '#64748B'];

export function AnalyticsPage() {
  const { appUser, lang } = useAuth();
  const t = getTranslations(lang);
  const role = appUser?.role || 'patient';

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpTask[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!appUser) return;
    setLoading(true);
    Promise.all([
      fetchAppointments(role, appUser.uid),
      fetchPatients(role, appUser.uid),
      fetchFollowUps(role, appUser.uid),
      fetchWaitlist(role, appUser.uid),
    ])
      .then(([a, p, f, w]) => {
        setAppointments(a);
        setPatients(p);
        setFollowUps(f);
        setWaitlist(w);
      })
      .finally(() => setLoading(false));
  }, [appUser, role]);

  const metrics = useMemo(() => {
    const total = appointments.length || 0;
    const cancelled = appointments.filter((a) => a.status === 'cancelled').length;
    const noShow = appointments.filter((a) => a.status === 'no_show').length;
    const completedFu = followUps.filter((f) => f.status === 'completed').length;
    return {
      total,
      cancelRate: total ? Math.round((cancelled / total) * 100) : 0,
      noShowRate: total ? Math.round((noShow / total) * 100) : 0,
      fuCompletion: followUps.length ? Math.round((completedFu / followUps.length) * 100) : 0,
      waitlistActive: waitlist.filter((w) => w.status === 'waiting' || w.status === 'offered').length,
    };
  }, [appointments, followUps, waitlist]);

  const byDoctor = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of appointments) {
      map[a.clinicianName] = (map[a.clinicianName] || 0) + 1;
    }
    return Object.entries(map).map(([name, visits]) => ({ name, visits }));
  }, [appointments]);

  const byType = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of appointments) {
      const label = t.apptTypes[a.type];
      map[label] = (map[label] || 0) + 1;
    }
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [appointments, t.apptTypes]);

  if (loading) {
    return (
      <div className="bg-white border border-[#DCE4EC] rounded-xl p-10 text-center text-sm text-[#5B6B7C]">
        {t.common.loading}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">Total appointments</p>
          <p className="text-2xl font-bold text-[#102A43] mt-2 font-mono tabular-nums">{metrics.total}</p>
        </div>
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">Registered patients</p>
          <p className="text-2xl font-bold text-[#102A43] mt-2 font-mono tabular-nums">{patients.length}</p>
        </div>
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">Cancellation rate</p>
          <p className="text-2xl font-bold text-[#D97706] mt-2 font-mono tabular-nums">{metrics.cancelRate}%</p>
        </div>
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">No-show rate</p>
          <p className="text-2xl font-bold text-[#DC2626] mt-2 font-mono tabular-nums">{metrics.noShowRate}%</p>
        </div>
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">Follow-up completion</p>
          <p className="text-2xl font-bold text-[#159B78] mt-2 font-mono tabular-nums">{metrics.fuCompletion}%</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <h3 className="text-base font-semibold text-[#102A43] mb-4">Clinician workload (live records)</h3>
          {byDoctor.length === 0 ? (
            <p className="text-sm text-[#5B6B7C] py-16 text-center">{t.common.noData}</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDoctor} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6EDF3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#5B6B7C' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#5B6B7C' }} />
                  <Tooltip />
                  <Bar dataKey="visits" fill="#167D89" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <h3 className="text-base font-semibold text-[#102A43] mb-4">Consultation categories</h3>
          {byType.length === 0 ? (
            <p className="text-sm text-[#5B6B7C] py-16 text-center">{t.common.noData}</p>
          ) : (
            <div className="h-72 flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byType} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={92} label>
                    {byType.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-[#5B6B7C]">
        All metrics are calculated directly from persisted clinic database records. Active waiting list entries: <span className="font-mono tabular-nums font-semibold text-[#102A43]">{metrics.waitlistActive}</span>.
      </p>
    </div>
  );
}
