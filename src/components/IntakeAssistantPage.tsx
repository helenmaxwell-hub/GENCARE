import { useState } from 'react';
import { ClipboardCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getTranslations } from '../lib/i18n';

export function IntakeAssistantPage() {
  const { lang } = useAuth();
  const t = getTranslations(lang);

  const [reason, setReason] = useState('');
  const [priorTesting, setPriorTesting] = useState('');
  const [familyHistory, setFamilyHistory] = useState('');
  const [conditions, setConditions] = useState('');
  const [investigations, setInvestigations] = useState('');
  const [referral, setReferral] = useState('');
  const [documentsList, setDocumentsList] = useState('');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSummary('');
    try {
      const res = await fetch('/api/ai/preconsult-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason,
          priorTesting,
          familyHistory,
          conditions,
          investigations,
          referral,
          documentsList,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate intake summary.');
      setSummary(data.summary || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate intake summary.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl grid lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleGenerate} className="lg:col-span-7 bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#102A43]">
            {lang === 'ur' ? 'مشاورت سے پہلے کا فارم' : 'Pre-Consultation Questionnaire'}
          </h2>
          <p className="text-xs text-[#5B6B7C] mt-1">{t.common.clinicalDisclaimer}</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
            {lang === 'ur' ? 'مشاورت کی وجہ *' : 'Reason for consultation *'}
          </label>
          <textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
            {lang === 'ur' ? 'کیا پہلے کوئی جینیاتی ٹیسٹ ہوا ہے؟' : 'Previous genetic testing'}
          </label>
          <textarea rows={2} value={priorTesting} onChange={(e) => setPriorTesting(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
            {lang === 'ur' ? 'متعلقہ خاندانی طبی تاریخ' : 'Relevant family medical history'}
          </label>
          <textarea rows={3} value={familyHistory} onChange={(e) => setFamilyHistory(e.target.value)} placeholder="Parents, siblings, grandparents, known conditions..." className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
              {lang === 'ur' ? 'موجودہ طبی حالات' : 'Existing medical conditions'}
            </label>
            <textarea rows={2} value={conditions} onChange={(e) => setConditions(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
              {lang === 'ur' ? 'پچھلے ٹیسٹ اور رپورٹس' : 'Previous investigations'}
            </label>
            <textarea rows={2} value={investigations} onChange={(e) => setInvestigations(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <input value={referral} onChange={(e) => setReferral(e.target.value)} placeholder={lang === 'ur' ? 'ریفرل ڈاکٹر کا نام' : 'Referral physician / clinic'} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <input value={documentsList} onChange={(e) => setDocumentsList(e.target.value)} placeholder={lang === 'ur' ? 'اپلوڈ کی گئی دستاویزات' : 'Documents uploaded / brought'} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]">{error}</div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] disabled:opacity-50 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          {loading ? t.common.loading : lang === 'ur' ? 'خلاصہ تیار کریں' : 'Generate structured summary'}
        </button>
      </form>

      <div className="lg:col-span-5 bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#102A43]">
          <ClipboardCheck className="w-4 h-4 text-[#167D89]" />
          <h3 className="text-base font-semibold">
            {lang === 'ur' ? 'ڈاکٹر کے لیے منظم خلاصہ' : 'Structured clinician summary'}
          </h3>
        </div>
        {summary ? (
          <div className="text-sm text-[#243447] leading-relaxed whitespace-pre-wrap bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg p-4">
            {summary}
          </div>
        ) : (
          <p className="text-sm text-[#5B6B7C] leading-relaxed">
            {lang === 'ur'
              ? 'فارم بھرنے کے بعد یہاں مریض کی فراہم کردہ معلومات کا منظم خلاصہ تیار ہوگا۔'
              : 'Complete the intake questionnaire to prepare a concise, patient-reported summary for your clinical geneticist.'}
          </p>
        )}
      </div>
    </div>
  );
}
