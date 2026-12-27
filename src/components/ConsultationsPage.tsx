import { useEffect, useState } from 'react';
import { FileEdit, Languages, Plus, Printer } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  amendConsultation,
  createConsultation,
  fetchConsultations,
  fetchPatients,
} from '../lib/db';
import { formatClinicDate, getTranslations } from '../lib/i18n';
import type { Consultation, Patient } from '../types';
import { StatusText } from './StatusText';

export function ConsultationsPage({ activePatient }: { activePatient: Patient | null }) {
  const { appUser, clinicSettings, lang } = useAuth();
  const t = getTranslations(lang);
  const role = appUser?.role || 'patient';
  const isClinician = role === 'super_admin' || role === 'geneticist' || role === 'counselor';

  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [amending, setAmending] = useState<Consultation | null>(null);
  const [amendReason, setAmendReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [draftingAi, setDraftingAi] = useState(false);

  // Structured consultation fields
  const [patientId, setPatientId] = useState(activePatient?.id || '');
  const [consultationDate, setConsultationDate] = useState(new Date().toISOString().slice(0, 10));
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [presentingHistory, setPresentingHistory] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [familyHistorySummary, setFamilyHistorySummary] = useState('');
  const [clinicalExamination, setClinicalExamination] = useState('');
  const [investigations, setInvestigations] = useState('');
  const [clinicalAssessment, setClinicalAssessment] = useState('');
  const [counselingNotes, setCounselingNotes] = useState('');
  const [managementPlan, setManagementPlan] = useState('');
  const [referralInfo, setReferralInfo] = useState('');
  const [instructionsEn, setInstructionsEn] = useState('');
  const [instructionsUr, setInstructionsUr] = useState('');
  const [status, setStatus] = useState<'draft' | 'signed'>('draft');

  const load = async () => {
    if (!appUser) return;
    setLoading(true);
    try {
      const [cons, pts] = await Promise.all([
        fetchConsultations(role, appUser.uid),
        fetchPatients(role, appUser.uid),
      ]);
      setConsultations(cons);
      setPatients(pts);
      if (!patientId && pts[0]) setPatientId(activePatient?.id || pts[0].id);
    } catch {
      setError('Unable to load consultation notes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appUser?.uid, role]);

  const handleDraftBilingual = async () => {
    if (!instructionsEn.trim() && !managementPlan.trim()) return;
    setDraftingAi(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/plain-instructions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instructions: instructionsEn.trim() || managementPlan.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not draft bilingual text.');
      setInstructionsEn(data.english || instructionsEn);
      setInstructionsUr(data.urdu || instructionsUr);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to draft bilingual instructions.');
    } finally {
      setDraftingAi(false);
    }
  };

  const resetForm = () => {
    setAmending(null);
    setAmendReason('');
    setChiefComplaint('');
    setPresentingHistory('');
    setMedicalHistory('');
    setFamilyHistorySummary('');
    setClinicalExamination('');
    setInvestigations('');
    setClinicalAssessment('');
    setCounselingNotes('');
    setManagementPlan('');
    setReferralInfo('');
    setInstructionsEn('');
    setInstructionsUr('');
    setStatus('draft');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser || !isClinician) return;
    setError(null);
    try {
      if (amending) {
        await amendConsultation(
          amending,
          {
            chiefComplaint: chiefComplaint.trim(),
            presentingHistory,
            medicalHistory,
            familyHistorySummary,
            clinicalExamination,
            investigations,
            clinicalAssessment,
            counselingNotes,
            managementPlan,
            referralInfo,
            followUpInstructionsEn: instructionsEn,
            followUpInstructionsUr: instructionsUr,
            status: status === 'signed' ? 'amended' : amending.status,
          },
          amendReason || 'Clinician documentation update',
          appUser
        );
      } else {
        const pt = patients.find((p) => p.id === patientId);
        if (!pt) {
          setError('Select a patient record.');
          return;
        }
        await createConsultation(
          {
            patientId: pt.id,
            patientName: pt.fullName,
            ...(pt.ownerUserId ? { patientUserId: pt.ownerUserId } : {}),
            clinicianName: appUser.displayName,
            consultationDate,
            chiefComplaint: chiefComplaint.trim(),
            presentingHistory,
            medicalHistory,
            familyHistorySummary,
            clinicalExamination,
            investigations,
            clinicalAssessment,
            counselingNotes,
            managementPlan,
            referralInfo,
            followUpInstructionsEn: instructionsEn,
            followUpInstructionsUr: instructionsUr,
            status,
            amendmentLog: [],
            createdBy: appUser.uid,
          },
          appUser
        );
      }
      setShowForm(false);
      resetForm();
      await load();
    } catch {
      setError('Could not save consultation note.');
    }
  };

  const openAmendment = (c: Consultation) => {
    setAmending(c);
    setPatientId(c.patientId);
    setConsultationDate(c.consultationDate);
    setChiefComplaint(c.chiefComplaint);
    setPresentingHistory(c.presentingHistory || '');
    setMedicalHistory(c.medicalHistory || '');
    setFamilyHistorySummary(c.familyHistorySummary || '');
    setClinicalExamination(c.clinicalExamination || '');
    setInvestigations(c.investigations || '');
    setClinicalAssessment(c.clinicalAssessment || '');
    setCounselingNotes(c.counselingNotes || '');
    setManagementPlan(c.managementPlan || '');
    setReferralInfo(c.referralInfo || '');
    setInstructionsEn(c.followUpInstructionsEn || '');
    setInstructionsUr(c.followUpInstructionsUr || '');
    setStatus('signed');
    setShowForm(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <p className="text-xs text-[#5B6B7C]">
          {role === 'patient'
            ? lang === 'ur'
              ? 'صرف آپ کے ڈاکٹر کے دستخط شدہ خلاصے اور ہدایات یہاں دکھائی جاتی ہیں۔'
              : 'Showing clinician-signed visit summaries and approved bilingual instructions.'
            : lang === 'ur'
              ? 'مستند طبی مشاورتی نوٹس مع ترمیمی ریکارڈ۔'
              : 'Structured clinical consultation records with traceable amendment history.'}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            {t.common.print}
          </button>
          {isClinician && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'ur' ? 'نئی مشاورت' : 'New consultation'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626]">{error}</div>
      )}

      {showForm && isClinician && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4 no-print">
          <h3 className="text-base font-semibold text-[#102A43]">
            {amending ? `Amend consultation · ${amending.patientName}` : 'Record Clinical Consultation'}
          </h3>

          <div className="grid sm:grid-cols-3 gap-4">
            <select
              disabled={Boolean(amending)}
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg disabled:bg-[#F5F7FA]"
            >
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
              ))}
            </select>
            <input type="date" value={consultationDate} onChange={(e) => setConsultationDate(e.target.value)} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <select value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'signed')} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
              <option value="draft">Save as Draft</option>
              <option value="signed">Sign & share summary</option>
            </select>
          </div>

          <input
            required
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            placeholder="Chief complaint *"
            className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
          />

          <div className="grid md:grid-cols-2 gap-4">
            <textarea rows={2} value={presentingHistory} onChange={(e) => setPresentingHistory(e.target.value)} placeholder="Presenting history" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <textarea rows={2} value={medicalHistory} onChange={(e) => setMedicalHistory(e.target.value)} placeholder="Relevant medical history" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <textarea rows={2} value={familyHistorySummary} onChange={(e) => setFamilyHistorySummary(e.target.value)} placeholder="Family history & pedigree summary" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <textarea rows={2} value={clinicalExamination} onChange={(e) => setClinicalExamination(e.target.value)} placeholder="Clinical examination" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <textarea rows={2} value={investigations} onChange={(e) => setInvestigations(e.target.value)} placeholder="Investigations requested / reviewed" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <textarea rows={2} value={clinicalAssessment} onChange={(e) => setClinicalAssessment(e.target.value)} placeholder="Clinical assessment" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <textarea rows={2} value={counselingNotes} onChange={(e) => setCounselingNotes(e.target.value)} placeholder="Genetic counseling notes" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <textarea rows={2} value={managementPlan} onChange={(e) => setManagementPlan(e.target.value)} placeholder="Management & referral plan" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          </div>

          <div className="p-4 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#102A43]">Patient-friendly follow-up instructions (EN & اردو)</span>
              <button
                type="button"
                disabled={draftingAi}
                onClick={() => void handleDraftBilingual()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#167D89] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
              >
                <Languages className="w-3.5 h-3.5" />
                {draftingAi ? t.common.loading : 'Simplify & translate to Urdu'}
              </button>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              <textarea rows={3} value={instructionsEn} onChange={(e) => setInstructionsEn(e.target.value)} placeholder="Approved plain-language instructions (English)" className="px-3 py-2 text-sm border border-[#DCE4EC] bg-white rounded-lg" />
              <textarea dir="rtl" rows={3} value={instructionsUr} onChange={(e) => setInstructionsUr(e.target.value)} placeholder="مریض کے لیے آسان اردو ہدایات" className="px-3 py-2 text-sm border border-[#DCE4EC] bg-white rounded-lg" />
            </div>
            <p className="text-[11px] text-[#5B6B7C]">Clinician review is required before signing bilingual instructions for patient visibility.</p>
          </div>

          {amending && (
            <input
              required
              value={amendReason}
              onChange={(e) => setAmendReason(e.target.value)}
              placeholder="Reason for amendment (recorded in traceable log) *"
              className="w-full px-3 py-2 text-sm border border-[#D97706] rounded-lg"
            />
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-[#5B6B7C] cursor-pointer">{t.common.cancel}</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer">{t.common.save}</button>
          </div>
        </form>
      )}

      {/* Consultation cards */}
      <div className="space-y-4">
        {loading && <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 text-center text-sm text-[#5B6B7C]">{t.common.loading}</div>}
        {!loading && consultations.length === 0 && (
          <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 text-center text-sm text-[#5B6B7C]">{t.common.noData}</div>
        )}
        {!loading &&
          consultations.map((c) => (
            <article key={c.id} className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE4EC] pb-3">
                <div>
                  <h3 className="text-base font-semibold text-[#102A43]">{c.chiefComplaint}</h3>
                  <p className="text-xs text-[#5B6B7C] mt-1">
                    {c.patientName} · {c.clinicianName} · <span className="font-mono tabular-nums">{formatClinicDate(c.consultationDate, lang, clinicSettings?.timezone)}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusText status={c.status} label={t.status[c.status]} />
                  {isClinician && (
                    <button
                      type="button"
                      onClick={() => openAmendment(c)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#167D89] hover:underline cursor-pointer no-print"
                    >
                      <FileEdit className="w-3.5 h-3.5" />
                      Amend
                    </button>
                  )}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4 text-sm text-[#243447]">
                {c.clinicalAssessment && role !== 'patient' && (
                  <div>
                    <p className="text-xs font-medium text-[#5B6B7C] mb-1">Clinical assessment</p>
                    <p className="leading-relaxed">{c.clinicalAssessment}</p>
                  </div>
                )}
                {c.managementPlan && (
                  <div>
                    <p className="text-xs font-medium text-[#5B6B7C] mb-1">Management plan</p>
                    <p className="leading-relaxed">{c.managementPlan}</p>
                  </div>
                )}
                {c.familyHistorySummary && role !== 'patient' && (
                  <div>
                    <p className="text-xs font-medium text-[#5B6B7C] mb-1">Family history summary</p>
                    <p className="leading-relaxed">{c.familyHistorySummary}</p>
                  </div>
                )}
                {c.counselingNotes && role !== 'patient' && (
                  <div>
                    <p className="text-xs font-medium text-[#5B6B7C] mb-1">Counseling notes</p>
                    <p className="leading-relaxed">{c.counselingNotes}</p>
                  </div>
                )}
              </div>

              {(c.followUpInstructionsEn || c.followUpInstructionsUr) && (
                <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-[#DCE4EC]">
                  {c.followUpInstructionsEn && (
                    <div className="bg-[#EAF5F4]/60 rounded-lg p-3.5">
                      <p className="text-xs font-medium text-[#167D89] mb-1">Patient instructions (English)</p>
                      <p className="text-sm text-[#243447] leading-relaxed">{c.followUpInstructionsEn}</p>
                    </div>
                  )}
                  {c.followUpInstructionsUr && (
                    <div dir="rtl" className="bg-[#EAF5F4]/60 rounded-lg p-3.5">
                      <p className="text-xs font-medium text-[#167D89] mb-1">مریض کے لیے ہدایات (اردو)</p>
                      <p className="text-sm text-[#243447] leading-relaxed">{c.followUpInstructionsUr}</p>
                    </div>
                  )}
                </div>
              )}

              {c.amendmentLog && c.amendmentLog.length > 0 && isClinician && (
                <div className="text-[11px] text-[#5B6B7C] pt-2 border-t border-[#DCE4EC]">
                  <p className="font-medium mb-1">Traceable amendment log</p>
                  <ul className="space-y-0.5 font-mono">
                    {c.amendmentLog.map((entry, idx) => (
                      <li key={idx}>{entry}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
      </div>
    </div>
  );
}
