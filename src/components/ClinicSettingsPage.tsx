import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchStaffConfig, saveStaffConfig } from '../lib/api';
import { getTranslations } from '../lib/i18n';
import type { ClinicConfig } from '../types';

export function ClinicSettingsPage() {
  const { refreshPublicData, lang } = useAuth();
  const t = getTranslations(lang);

  const [cfg, setCfg] = useState<ClinicConfig | null>(null);
  const [holidaysText, setHolidaysText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    fetchStaffConfig()
      .then((res) => {
        setCfg(res.config);
        setHolidaysText((res.config.holidays || []).join(', '));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load clinic settings.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfg) return;
    setSaving(true);
    setSavedMsg('');
    setError('');
    try {
      const updated = await saveStaffConfig({
        ...cfg,
        holidays: holidaysText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 40),
      });
      setCfg(updated.config);
      await refreshPublicData();
      setSavedMsg('Clinic configuration and booking rules saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 text-center text-sm text-[#5B6B7C]">{t.common.loading}</div>;
  }
  if (!cfg) {
    return <div className="bg-white border border-[#FECACA] rounded-xl p-6 text-sm text-[#DC2626]">{error || 'Settings unavailable.'}</div>;
  }

  return (
    <form onSubmit={handleSave} className="max-w-4xl bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#102A43]">Clinic & Appointment Rules</h2>
        <p className="text-xs text-[#5B6B7C] mt-1">
          Changes apply immediately to the public patient booking website.
        </p>
      </div>

      {savedMsg && <div className="p-3 rounded-lg bg-[#EAF5F4] border border-[#BBDCD8] text-xs text-[#102A43]">{savedMsg}</div>}
      {error && <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]">{error}</div>}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Clinic name (English)</label>
          <input required value={cfg.clinicName} onChange={(e) => setCfg({ ...cfg, clinicName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Clinic name (اردو)</label>
          <input dir="rtl" value={cfg.clinicNameUr} onChange={(e) => setCfg({ ...cfg, clinicNameUr: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Timezone</label>
          <select value={cfg.timezone} onChange={(e) => setCfg({ ...cfg, timezone: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white">
            <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
            <option value="UTC">UTC</option>
            <option value="Asia/Dubai">Asia/Dubai (GST)</option>
            <option value="Europe/London">Europe/London</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Currency</label>
          <select value={cfg.currency} onChange={(e) => setCfg({ ...cfg, currency: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white">
            <option value="PKR">PKR</option>
            <option value="USD">USD</option>
            <option value="AED">AED</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Clinic Phone</label>
          <input value={cfg.phone} onChange={(e) => setCfg({ ...cfg, phone: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Clinic Email</label>
          <input value={cfg.email} onChange={(e) => setCfg({ ...cfg, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Address</label>
          <input value={cfg.address} onChange={(e) => setCfg({ ...cfg, address: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-[#DCE4EC]">
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Min advance (hrs)</label>
          <input type="number" min={0} max={168} value={cfg.minAdvanceBookingHours} onChange={(e) => setCfg({ ...cfg, minAdvanceBookingHours: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Max advance (days)</label>
          <input type="number" min={1} max={365} value={cfg.maxAdvanceBookingDays} onChange={(e) => setCfg({ ...cfg, maxAdvanceBookingDays: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Default duration (min)</label>
          <input type="number" min={15} max={120} value={cfg.defaultDurationMin || 30} onChange={(e) => setCfg({ ...cfg, defaultDurationMin: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Buffer between (min)</label>
          <input type="number" min={0} max={60} value={cfg.defaultBufferMin || 10} onChange={(e) => setCfg({ ...cfg, defaultBufferMin: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Cancel cutoff (hrs)</label>
          <input type="number" min={0} max={72} value={cfg.cancellationHoursBefore} onChange={(e) => setCfg({ ...cfg, cancellationHoursBefore: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Reschedule cutoff (hrs)</label>
          <input type="number" min={0} max={72} value={cfg.rescheduleHoursBefore} onChange={(e) => setCfg({ ...cfg, rescheduleHoursBefore: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
        </div>
        <div className="col-span-2 sm:col-span-3">
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Clinic holidays (YYYY-MM-DD, comma separated)</label>
          <input value={holidaysText} onChange={(e) => setHolidaysText(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 pt-4 border-t border-[#DCE4EC] text-xs text-[#243447]">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={cfg.requireApproval} onChange={(e) => setCfg({ ...cfg, requireApproval: e.target.checked })} />
          Require manual approval for online bookings
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={cfg.allowSameDayBooking} onChange={(e) => setCfg({ ...cfg, allowSameDayBooking: e.target.checked })} />
          Allow same-day public bookings
        </label>
      </div>

      <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer disabled:opacity-60">
        <Save className="w-4 h-4" />
        {saving ? t.common.loading : t.common.save}
      </button>
    </form>
  );
}
