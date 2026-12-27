import { useEffect, useState } from 'react';
import { Plus, RefreshCw, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  createStaffDoctor,
  fetchServerAuditLogs,
  fetchStaffDoctors,
  updateStaffDoctor,
} from '../lib/api';
import { formatCurrency, getTranslations } from '../lib/i18n';
import type { DoctorProfile, ServerAuditItem } from '../types';

export function StaffAndAuditPage() {
  const { refreshPublicData, lang } = useAuth();
  const t = getTranslations(lang);
  const [tab, setTab] = useState<'doctors' | 'audit'>('doctors');
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [logs, setLogs] = useState<ServerAuditItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add Doctor fields
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [fullNameUr, setFullNameUr] = useState('');
  const [specialty, setSpecialty] = useState('Clinical Genetics');
  const [credentials, setCredentials] = useState('');
  const [feePkr, setFeePkr] = useState(6000);
  const [startHour, setStartHour] = useState('09:30');
  const [endHour, setEndHour] = useState('16:30');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dRes, lRes] = await Promise.all([fetchStaffDoctors(), fetchServerAuditLogs()]);
      setDoctors(dRes.doctors);
      setLogs(lRes.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff management data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await createStaffDoctor({
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        fullNameUr: fullNameUr.trim() || fullName.trim(),
        specialty: specialty.trim(),
        credentials: credentials.trim(),
        feePkr: Number(feePkr),
        startHour,
        endHour,
      });
      setShowAdd(false);
      setEmail('');
      setFullName('');
      setFullNameUr('');
      setCredentials('');
      setMessage('Doctor account activated. They can now sign in via Doctor Portal using this Google email.');
      await Promise.all([load(), refreshPublicData()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add doctor.');
    }
  };

  const handleToggle = async (
    docItem: DoctorProfile,
    patch: Partial<Pick<DoctorProfile, 'active' | 'canManageOwnAvailability'>>
  ) => {
    setMessage(null);
    setError(null);
    try {
      await updateStaffDoctor(docItem.id, patch);
      setMessage(`Updated ${docItem.fullName}.`);
      await Promise.all([load(), refreshPublicData()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update doctor.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-[#E6EDF3] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('doctors')}
            className={`px-4 py-1.5 text-sm font-medium rounded-md cursor-pointer ${
              tab === 'doctors' ? 'bg-white text-[#102A43]' : 'text-[#5B6B7C]'
            }`}
          >
            Doctor accounts ({doctors.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-4 py-1.5 text-sm font-medium rounded-md cursor-pointer ${
              tab === 'audit' ? 'bg-white text-[#102A43]' : 'text-[#5B6B7C]'
            }`}
          >
            Audit log ({logs.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t.common.refresh}
          </button>
          {tab === 'doctors' && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add doctor
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-[#EAF5F4] border border-[#BBDCD8] text-xs text-[#102A43]">{message}</div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]">{error}</div>
      )}

      {showAdd && tab === 'doctors' && (
        <form onSubmit={handleAddDoctor} className="bg-white border border-[#DCE4EC] rounded-xl p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Authorized Google email *" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name (English) *" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <input dir="rtl" value={fullNameUr} onChange={(e) => setFullNameUr(e.target.value)} placeholder="نام (اردو)" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Specialty" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <input value={credentials} onChange={(e) => setCredentials(e.target.value)} placeholder="Credentials (MBBS, FCPS...)" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <input type="number" min={0} value={feePkr} onChange={(e) => setFeePkr(Number(e.target.value))} placeholder="Fee PKR" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
          <input value={startHour} onChange={(e) => setStartHour(e.target.value)} placeholder="Start (09:30)" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
          <input value={endHour} onChange={(e) => setEndHour(e.target.value)} placeholder="End (16:30)" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
          <div className="flex justify-end gap-2 items-center">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-2 text-sm text-[#5B6B7C] cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#102A43] rounded-lg cursor-pointer">
              Save doctor
            </button>
          </div>
        </form>
      )}

      {tab === 'doctors' ? (
        <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                  <th className="text-start font-medium px-5 py-3">Doctor</th>
                  <th className="text-start font-medium px-4 py-3">Login Email</th>
                  <th className="text-start font-medium px-4 py-3">Hours & Fee</th>
                  <th className="text-start font-medium px-4 py-3">Self-schedule</th>
                  <th className="text-start font-medium px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC]">
                {loading && <tr><td colSpan={5} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.loading}</td></tr>}
                {!loading &&
                  doctors.map((d) => (
                    <tr key={d.id} className="hover:bg-[#F5F7FA]/60">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#102A43]">{d.fullName}</div>
                        <div className="text-xs text-[#5B6B7C]">{d.specialty}</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#243447]">{d.email || '—'}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#5B6B7C] whitespace-nowrap">
                        {d.startHour}–{d.endHour} · {formatCurrency(d.feePkr, 'PKR')}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={d.canManageOwnAvailability}
                            onChange={(e) => void handleToggle(d, { canManageOwnAvailability: e.target.checked })}
                          />
                          <span>Allowed</span>
                        </label>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <select
                          value={d.active ? 'active' : 'inactive'}
                          onChange={(e) => void handleToggle(d, { active: e.target.value === 'active' })}
                          className="border border-[#DCE4EC] rounded px-2 py-1 bg-white"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Deactivated</option>
                        </select>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-[#DCE4EC] bg-[#F5F7FA] flex items-center gap-2 text-xs text-[#5B6B7C]">
            <Shield className="w-3.5 h-3.5 text-[#167D89]" />
            <span>Server-verified security & operational audit log</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                  <th className="text-start font-medium px-5 py-3">Time</th>
                  <th className="text-start font-medium px-4 py-3">Action</th>
                  <th className="text-start font-medium px-4 py-3">Actor</th>
                  <th className="text-start font-medium px-5 py-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC]">
                {loading && <tr><td colSpan={4} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.loading}</td></tr>}
                {!loading && logs.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.noData}</td></tr>}
                {!loading &&
                  logs.map((l) => (
                    <tr key={l.id} className="hover:bg-[#F5F7FA]/60">
                      <td className="px-5 py-3 font-mono text-xs text-[#5B6B7C] whitespace-nowrap">
                        {l.createdAt.slice(0, 16).replace('T', ' ')}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#102A43] whitespace-nowrap">{l.action}</td>
                      <td className="px-4 py-3 text-xs text-[#5B6B7C]">
                        <div>{l.actorEmail}</div>
                        <div className="text-[11px]">{l.actorRole}</div>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#243447]">{l.summary}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
