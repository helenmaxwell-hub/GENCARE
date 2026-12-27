import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchStaffPatients } from '../lib/api';
import { getTranslations } from '../lib/i18n';
import type { NavRoute, Patient, PublicPatientRecord } from '../types';

export function PatientsPage({
  onSelectPatient,
  onNavigate,
}: {
  onSelectPatient: (patient: Patient) => void;
  onNavigate: (route: NavRoute) => void;
}) {
  const { lang } = useAuth();
  const t = getTranslations(lang);

  const [patients, setPatients] = useState<PublicPatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<PublicPatientRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchStaffPatients();
      setPatients(res.patients);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load patient records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.mobile.includes(q)
    );
  }, [patients, search]);

  const toClinicalPatient = (p: PublicPatientRecord): Patient => ({
    id: p.id,
    mrn: p.mrn,
    fullName: p.fullName,
    dateOfBirth: p.dateOfBirth || '1990-01-01',
    gender: p.sex,
    phone: p.mobile,
    email: p.email,
    preferredLanguage: p.preferredLanguage,
    consentSigned: p.privacyConsent,
    priority: 'routine',
    createdBy: 'public-booking',
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5B6B7C] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patients by name, MRN, or mobile..."
            className="w-full ps-9 pe-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white focus:border-[#167D89] outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer w-fit"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {t.common.refresh}
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]">{error}</div>
      )}

      {selected && (
        <div className="bg-[#EAF5F4] border border-[#BBDCD8] rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-[#5B6B7C]">{selected.mrn}</p>
              <h3 className="text-lg font-bold text-[#102A43]">{selected.fullName}</h3>
              <p className="text-xs text-[#243447] font-mono">
                {selected.mobile} {selected.email ? `· ${selected.email}` : ''} · Lang: {selected.preferredLanguage.toUpperCase()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-xs font-medium text-[#5B6B7C] hover:text-[#102A43] cursor-pointer"
            >
              {t.common.close}
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-4 text-xs text-[#243447]">
            <div className="bg-white rounded-lg p-3.5 border border-[#DCE4EC]">
              <p className="font-semibold text-[#102A43] mb-1">Presenting Concern</p>
              <p>{selected.presentingConcern || 'Not provided'}</p>
            </div>
            <div className="bg-white rounded-lg p-3.5 border border-[#DCE4EC]">
              <p className="font-semibold text-[#102A43] mb-1">Medical History (Patient-Reported)</p>
              <p>{selected.medicalHistory || 'Not provided'}</p>
            </div>
            <div className="bg-white rounded-lg p-3.5 border border-[#DCE4EC]">
              <p className="font-semibold text-[#102A43] mb-1">Family History (Patient-Reported)</p>
              <p>{selected.familyHistory || 'Not provided'}</p>
            </div>
            <div className="bg-white rounded-lg p-3.5 border border-[#DCE4EC]">
              <p className="font-semibold text-[#102A43] mb-1">Prior Genetic Testing</p>
              <p>{selected.priorGeneticTesting || 'None reported'}</p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                <th className="text-start font-medium px-5 py-3">MRN</th>
                <th className="text-start font-medium px-4 py-3">Patient</th>
                <th className="text-start font-medium px-4 py-3">Mobile</th>
                <th className="text-start font-medium px-4 py-3">Consents</th>
                <th className="text-end font-medium px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC]">
              {loading && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.loading}</td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#5B6B7C]">
                    No patient records yet. Records are created automatically when patients book online without an account.
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F5F7FA]/60">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#102A43] whitespace-nowrap">{p.mrn}</td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-[#102A43] flex items-center gap-1.5">
                        <span>{p.fullName}</span>
                        {p.duplicateFlag && (
                          <span title="Potential duplicate name match — verify manually">
                            <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#5B6B7C]">
                        {p.presentingConcern ? p.presentingConcern.slice(0, 60) : 'No concern noted'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#243447] whitespace-nowrap">{p.mobile}</td>
                    <td className="px-4 py-3.5 text-xs text-[#5B6B7C]">
                      Privacy: {p.privacyConsent ? 'Yes' : 'No'} · WA: {p.whatsappConsent ? 'Yes' : 'No'}
                    </td>
                    <td className="px-5 py-3.5 text-end whitespace-nowrap text-xs space-x-3">
                      <button
                        type="button"
                        onClick={() => setSelected(p)}
                        className="text-[#167D89] font-medium hover:underline cursor-pointer"
                      >
                        History
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPatient(toClinicalPatient(p));
                          onNavigate('pedigree');
                        }}
                        className="text-[#102A43] font-medium hover:underline cursor-pointer"
                      >
                        Pedigree
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPatient(toClinicalPatient(p));
                          onNavigate('consultations');
                        }}
                        className="text-[#5B6B7C] font-medium hover:text-[#102A43] hover:underline cursor-pointer"
                      >
                        Consult
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
