import { useEffect, useState } from 'react';
import { CheckCircle2, Download, FileText, Upload } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  createGeneticReport,
  fetchGeneticReports,
  fetchPatients,
  reviewGeneticReport,
} from '../lib/db';
import { downloadProtectedReport } from '../lib/api';
import { formatClinicDate, getTranslations } from '../lib/i18n';
import type { GeneticReport, Patient, ReportCategory } from '../types';
import { StatusText } from './StatusText';

const CATEGORY_LABELS: Record<ReportCategory, { en: string; ur: string }> = {
  molecular: { en: 'Molecular Genetic Report', ur: 'مالیکیولر جینیاتی رپورٹ' },
  chromosomal: { en: 'Chromosomal Analysis', ur: 'کروموسومل تجزیہ' },
  carrier_screening: { en: 'Carrier Screening', ur: 'کیریئر اسکریننگ' },
  lab_result: { en: 'Laboratory Result', ur: 'لیبارٹری نتیجہ' },
  referral: { en: 'Referral Document', ur: 'ریفرل دستاویز' },
  prior_investigation: { en: 'Prior Investigation', ur: 'سابقہ تشخیصی ریکارڈ' },
};

export function ReportsPage() {
  const { appUser, clinicSettings, lang } = useAuth();
  const t = getTranslations(lang);
  const role = appUser?.role || 'patient';
  const isClinician = role === 'super_admin' || role === 'geneticist' || role === 'counselor';

  const [reports, setReports] = useState<GeneticReport[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Upload fields
  const [patientId, setPatientId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ReportCategory>('molecular');
  const [labName, setLabName] = useState('');
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<GeneticReport | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const load = async () => {
    if (!appUser) return;
    setLoading(true);
    try {
      const [reps, pts] = await Promise.all([
        fetchGeneticReports(role, appUser.uid),
        fetchPatients(role, appUser.uid),
      ]);
      setReports(reps);
      setPatients(pts);
      if (!patientId && pts[0]) setPatientId(pts[0].id);
    } catch {
      setError('Unable to load genetic reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appUser?.uid, role]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser || !selectedFile || !patientId) return;
    setError(null);
    setUploading(true);

    try {
      const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
      if (!allowed.includes(selectedFile.type)) {
        throw new Error('Only PDF, PNG, JPEG, and WEBP files are accepted.');
      }
      if (selectedFile.size > 10 * 1024 * 1024) {
        throw new Error('Maximum file size is 10 MB.');
      }

      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(selectedFile);
      });

      const uploadRes = await fetch('/api/reports/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: selectedFile.name,
          mimeType: selectedFile.type,
          base64Data,
        }),
      });
      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadJson.error || 'Upload failed.');

      const patient = patients.find((p) => p.id === patientId);
      if (!patient) throw new Error('Select a valid patient record.');

      await createGeneticReport(
        {
          patientId: patient.id,
          patientName: patient.fullName,
          ...(patient.ownerUserId ? { patientUserId: patient.ownerUserId } : {}),
          title: title.trim(),
          category,
          ...(labName.trim() ? { laboratoryName: labName.trim() } : {}),
          reportDate,
          fileName: selectedFile.name.slice(0, 200),
          fileType: selectedFile.type,
          fileSizeBytes: selectedFile.size,
          storageRef: uploadJson.storageRef,
          verificationStatus: 'pending_review',
          uploadedBy: appUser.uid,
        },
        appUser
      );

      setShowUpload(false);
      setTitle('');
      setLabName('');
      setSelectedFile(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload report.');
    } finally {
      setUploading(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser || !reviewTarget) return;
    try {
      await reviewGeneticReport(reviewTarget.id, reviewNotes, appUser.displayName, appUser);
      setReviewTarget(null);
      setReviewNotes('');
      await load();
    } catch {
      setError('Unable to save clinical review.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[#5B6B7C] max-w-2xl">
          {lang === 'ur'
            ? 'رپورٹس محفوظ سرور اسٹوریج میں رکھی جاتی ہیں اور کسی عوامی لنک سے قابلِ رسائی نہیں۔ خودکار تشخیص نہیں کی جاتی۔'
            : 'Uploaded PDFs and images are stored privately with attachment-only downloads and never exposed through public URLs. Genetic variants are never interpreted automatically.'}
        </p>
        <button
          type="button"
          onClick={() => setShowUpload((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-4 h-4" />
          {lang === 'ur' ? 'رپورٹ اپلوڈ کریں' : 'Upload report'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626]">{error}</div>
      )}

      {showUpload && (
        <form onSubmit={handleUpload} className="bg-white border border-[#DCE4EC] rounded-xl p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">{t.common.patient}</label>
            <select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Report title *</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Hb Electrophoresis Panel" className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as ReportCategory)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
              {(Object.keys(CATEGORY_LABELS) as ReportCategory[]).map((cat) => (
                <option key={cat} value={cat}>{CATEGORY_LABELS[cat][lang]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Laboratory name</label>
            <input value={labName} onChange={(e) => setLabName(e.target.value)} placeholder="e.g. Aga Khan Lab" className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Report date</label>
            <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">File (PDF / PNG / JPG, max 10MB)</label>
            <input
              type="file"
              required
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="w-full text-xs border border-[#DCE4EC] rounded-lg p-1.5"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowUpload(false)} className="px-4 py-2 text-sm text-[#5B6B7C] cursor-pointer">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={uploading} className="px-4 py-2 text-sm font-medium text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer disabled:opacity-60">
              {uploading ? t.common.loading : 'Save encrypted record'}
            </button>
          </div>
        </form>
      )}

      {reviewTarget && (
        <form onSubmit={handleReviewSubmit} className="bg-[#EAF5F4] border border-[#BBDCD8] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#102A43]">
              Clinician verification · {reviewTarget.title} ({reviewTarget.patientName})
            </h3>
            <button type="button" onClick={() => setReviewTarget(null)} className="text-xs text-[#5B6B7C] cursor-pointer">{t.common.close}</button>
          </div>
          <textarea
            rows={3}
            required
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Record clinician-validated notes and follow-up plan (avoid unverified interpretation)..."
            className="w-full px-3 py-2 text-sm border border-[#BBDCD8] bg-white rounded-lg"
          />
          <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#159B78] rounded-lg cursor-pointer">
            <CheckCircle2 className="w-4 h-4" />
            Mark clinician reviewed
          </button>
        </form>
      )}

      <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                <th className="text-start font-medium px-5 py-3">Report</th>
                <th className="text-start font-medium px-4 py-3">{t.common.patient}</th>
                <th className="text-start font-medium px-4 py-3">Laboratory</th>
                <th className="text-start font-medium px-4 py-3">{t.common.status}</th>
                <th className="text-end font-medium px-5 py-3">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC]">
              {loading && (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.loading}</td></tr>
              )}
              {!loading && reports.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.noData}</td></tr>
              )}
              {!loading &&
                reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-[#F5F7FA]/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 font-medium text-[#102A43]">
                        <FileText className="w-4 h-4 text-[#167D89] shrink-0" />
                        <span>{rep.title}</span>
                      </div>
                      <div className="text-xs text-[#5B6B7C] mt-0.5">
                        {CATEGORY_LABELS[rep.category][lang]} · {(rep.fileSizeBytes / 1024).toFixed(1)} KB
                      </div>
                      {rep.clinicalNotes && (
                        <p className="text-xs text-[#243447] mt-1.5 bg-[#EAF5F4]/60 px-2.5 py-1.5 rounded">
                          {rep.clinicalNotes} {rep.reviewedBy ? `— ${rep.reviewedBy}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#243447]">{rep.patientName}</td>
                    <td className="px-4 py-3.5 text-xs text-[#5B6B7C]">
                      <div>{rep.laboratoryName || 'External'}</div>
                      <div className="font-mono tabular-nums">{formatClinicDate(rep.reportDate || '', lang, clinicSettings?.timezone)}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusText status={rep.verificationStatus} label={t.status[rep.verificationStatus]} />
                    </td>
                    <td className="px-5 py-3.5 text-end whitespace-nowrap text-xs space-x-3">
                      {rep.storageRef && (
                        <button
                          type="button"
                          onClick={() => void downloadProtectedReport(rep.storageRef!, rep.fileName)}
                          className="inline-flex items-center gap-1 text-[#102A43] font-medium hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          File
                        </button>
                      )}
                      {isClinician && rep.verificationStatus === 'pending_review' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget(rep);
                            setReviewNotes(rep.clinicalNotes || '');
                          }}
                          className="text-[#167D89] font-medium hover:underline cursor-pointer"
                        >
                          Verify
                        </button>
                      )}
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
