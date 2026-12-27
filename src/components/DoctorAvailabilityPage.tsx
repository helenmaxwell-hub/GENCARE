import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchStaffDoctors, updateStaffDoctor } from '../lib/api';
import { getTranslations } from '../lib/i18n';
import type { DoctorProfile } from '../types';

export function DoctorAvailabilityPage() {
  const { staffSession, refreshPublicData, lang } = useAuth();
  const t = getTranslations(lang);
  const [doctor, setDoctor] = useState<DoctorProfile | null>(null);
  const [startHour, setStartHour] = useState('09:30');
  const [endHour, setEndHour] = useState('16:30');
  const [leaveText, setLeaveText] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setLoading(true);
    fetchStaffDoctors()
      .then((res) => {
        const mine = res.doctors.find((d) => d.id === staffSession?.doctorId) || null;
        setDoctor(mine);
        if (mine) {
          setStartHour(mine.startHour);
          setEndHour(mine.endHour);
          setLeaveText((mine.leaveDates || []).join(', '));
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Unable to load availability.'))
      .finally(() => setLoading(false));
  }, [staffSession?.doctorId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctor) return;
    setMsg('');
    setErr('');
    try {
      const updated = await updateStaffDoctor(doctor.id, {
        startHour,
        endHour,
        leaveDates: leaveText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 40),
      });
      setDoctor(updated.doctor);
      await refreshPublicData();
      setMsg('Your clinic availability has been updated.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Permission denied or save failed.');
    }
  };

  if (loading) {
    return <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 text-center text-sm text-[#5B6B7C]">{t.common.loading}</div>;
  }

  if (!doctor) {
    return (
      <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 text-sm text-[#5B6B7C]">
        No matching doctor profile found. Contact the Super Admin.
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="max-w-2xl bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-[#102A43]">My Availability — {doctor.fullName}</h2>
        <p className="text-xs text-[#5B6B7C] mt-1">
          {doctor.canManageOwnAvailability
            ? 'Updates apply immediately to live public booking slots.'
            : 'Self-scheduling is currently disabled by the Super Admin.'}
        </p>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#EAF5F4] border border-[#BBDCD8] text-xs text-[#102A43]">{msg}</div>}
      {err && <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]">{err}</div>}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Start Hour (HH:MM)</label>
          <input
            disabled={!doctor.canManageOwnAvailability}
            value={startHour}
            onChange={(e) => setStartHour(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono disabled:bg-[#F5F7FA]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">End Hour (HH:MM)</label>
          <input
            disabled={!doctor.canManageOwnAvailability}
            value={endHour}
            onChange={(e) => setEndHour(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono disabled:bg-[#F5F7FA]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Leave Dates (YYYY-MM-DD, comma separated)</label>
          <input
            disabled={!doctor.canManageOwnAvailability}
            value={leaveText}
            onChange={(e) => setLeaveText(e.target.value)}
            placeholder="2026-06-15, 2026-06-16"
            className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono disabled:bg-[#F5F7FA]"
          />
        </div>
      </div>

      {doctor.canManageOwnAvailability && (
        <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer">
          <Save className="w-4 h-4" />
          {t.common.save}
        </button>
      )}
    </form>
  );
}
