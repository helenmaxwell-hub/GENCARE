import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  bookAppointmentAtomic,
  createPatient,
  fetchBookedSlotKeys,
  fetchPatients,
  generateMrn,
  generateTimeSlots,
  makeSlotKey,
} from '../lib/db';
import { formatCurrency, getTranslations } from '../lib/i18n';
import type { AppointmentType, NavRoute, Patient, PriorityLevel } from '../types';

export function BookAppointmentPage({ onNavigate }: { onNavigate: (route: NavRoute) => void }) {
  const { appUser, clinicians, clinicSettings, lang } = useAuth();
  const t = getTranslations(lang);
  const role = appUser?.role || 'patient';

  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [clinicianId, setClinicianId] = useState('');
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [visitType, setVisitType] = useState<AppointmentType>('initial');
  const [priority, setPriority] = useState<PriorityLevel>('routine');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reason, setReason] = useState('');
  const [missingDocsFlag, setMissingDocsFlag] = useState(false);
  const [bookedKeys, setBookedKeys] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ date: string; time: string; doctor: string } | null>(null);

  // Quick patient registration inline (for patients booking first visit)
  const [selfName, setSelfName] = useState(appUser?.displayName || '');
  const [selfDob, setSelfDob] = useState('1995-01-01');
  const [selfPhone, setSelfPhone] = useState('');
  const [selfGender, setSelfGender] = useState<'female' | 'male' | 'other' | 'undisclosed'>('female');
  const [selfConsent, setSelfConsent] = useState(true);

  useEffect(() => {
    if (!appUser) return;
    fetchPatients(role, appUser.uid)
      .then((pts) => {
        setPatients(pts);
        if (pts[0]) setSelectedPatientId(pts[0].id);
      })
      .catch(() => {});
  }, [appUser, role]);

  useEffect(() => {
    if (!clinicianId && clinicians[0]) {
      setClinicianId(clinicians[0].id);
    }
  }, [clinicians, clinicianId]);

  const clinician = clinicians.find((c) => c.id === clinicianId) || clinicians[0];

  useEffect(() => {
    if (!clinician || !date) return;
    setSelectedSlot('');
    fetchBookedSlotKeys(clinician.id, date)
      .then(setBookedKeys)
      .catch(() => setBookedKeys([]));
  }, [clinician, date]);

  const isHoliday = Boolean(clinicSettings?.holidays?.includes(date));
  const isLeave = Boolean(clinician?.leaveDates?.includes(date));

  const timeSlots = useMemo(() => {
    if (!clinician || isHoliday || isLeave) return [];
    return generateTimeSlots(
      clinician.startHour,
      clinician.endHour,
      clinician.consultationDurationMin,
      clinician.bufferMin
    );
  }, [clinician, isHoliday, isLeave]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser || !clinician || !selectedSlot) return;
    setError(null);
    setSubmitting(true);

    try {
      let patientObj = patients.find((p) => p.id === selectedPatientId);

      // Self-register patient profile inline if needed
      if (!patientObj && role === 'patient') {
        if (!selfPhone.trim() || !selfConsent) {
          setError('Please enter your phone number and accept clinic privacy consent.');
          setSubmitting(false);
          return;
        }
        const newPatId = await createPatient(
          {
            mrn: generateMrn(),
            ownerUserId: appUser.uid,
            fullName: selfName.trim() || appUser.displayName,
            dateOfBirth: selfDob,
            gender: selfGender,
            phone: selfPhone.trim(),
            email: appUser.email,
            preferredLanguage: lang,
            consentSigned: true,
            consentVersion: 'v2.0',
            priority: 'routine',
            missingDocuments: missingDocsFlag ? ['Prior lab reports'] : [],
            createdBy: appUser.uid,
          },
          appUser
        );
        patientObj = {
          id: newPatId,
          mrn: 'GC-NEW',
          ownerUserId: appUser.uid,
          fullName: selfName.trim() || appUser.displayName,
          dateOfBirth: selfDob,
          gender: selfGender,
          phone: selfPhone.trim(),
          preferredLanguage: lang,
          consentSigned: true,
          priority: 'routine',
          createdBy: appUser.uid,
        };
      }

      if (!patientObj) {
        setError('Please select or register a patient first.');
        setSubmitting(false);
        return;
      }

      await bookAppointmentAtomic(
        {
          patientId: patientObj.id,
          patientName: patientObj.fullName,
          ...(patientObj.ownerUserId ? { patientUserId: patientObj.ownerUserId } : {}),
          clinicianId: clinician.id,
          clinicianName: clinician.fullName,
          type: visitType,
          date,
          startTime: selectedSlot,
          durationMin: clinician.consultationDurationMin,
          feePkr: clinician.feePkr,
          priority: role === 'patient' ? 'routine' : priority,
          reason: reason.trim(),
          missingDocsFlag,
        },
        appUser
      );

      setSuccessInfo({ date, time: selectedSlot, doctor: clinician.fullName });
    } catch (err) {
      if (err instanceof Error && err.message === 'SLOT_ALREADY_BOOKED') {
        setError(
          lang === 'ur'
            ? 'یہ وقت ابھی کسی اور مریض نے بک کر لیا ہے۔ براہ کرم کوئی دوسرا وقت منتخب کریں۔'
            : 'This slot was just reserved by another booking. Please choose a different time.'
        );
        if (clinician) {
          fetchBookedSlotKeys(clinician.id, date).then(setBookedKeys).catch(() => {});
        }
      } else {
        setError('Booking could not be saved. Verify clinic rules and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (successInfo) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#DCE4EC] rounded-xl p-8 text-center">
        <CheckCircle2 className="w-10 h-10 text-[#159B78] mx-auto mb-4" />
        <h2 className="text-xl font-bold text-[#102A43] mb-2">
          {lang === 'ur' ? 'ملاقات کی تصدیق ہو گئی' : 'Appointment confirmed'}
        </h2>
        <p className="text-sm text-[#5B6B7C] mb-6">
          {successInfo.doctor} · <span className="font-mono tabular-nums">{successInfo.date} {successInfo.time}</span> (Asia/Karachi)
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer"
          >
            {t.nav.appointments}
          </button>
          <button
            type="button"
            onClick={() => {
              setSuccessInfo(null);
              setSelectedSlot('');
              setReason('');
            }}
            className="px-4 py-2 text-sm font-medium text-[#102A43] border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
          >
            {lang === 'ur' ? 'مزید ملاقات بک کریں' : 'Book another'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      {clinicians.length === 0 && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 text-sm text-[#92400E]">
          {lang === 'ur'
            ? 'ابھی کوئی ڈاکٹر دستیاب نہیں۔ سپر ایڈمن پہلے کلینک سیٹ اپ لوڈ کریں۔'
            : 'No clinicians are configured yet. An administrator must load initial clinic setup or add doctors first.'}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626]">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Select Clinician */}
          <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
            <h3 className="text-base font-semibold text-[#102A43] mb-4">
              {lang === 'ur' ? '1. ماہر کا انتخاب کریں' : '1. Choose specialist'}
            </h3>
            <div className="space-y-3">
              {clinicians.map((doc) => {
                const selected = doc.id === clinician?.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setClinicianId(doc.id)}
                    className={`w-full text-start p-3.5 rounded-xl border transition-colors flex items-center gap-4 cursor-pointer ${
                      selected
                        ? 'border-[#167D89] bg-[#EAF5F4]/60'
                        : 'border-[#DCE4EC] bg-white hover:bg-[#F5F7FA]'
                    }`}
                  >
                    {doc.photoUrl ? (
                      <img
                        src={doc.photoUrl}
                        alt={doc.fullName}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover object-top shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-[#102A43] text-white flex items-center justify-center font-semibold shrink-0">
                        {doc.fullName.slice(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#102A43] truncate">
                        {lang === 'ur' && doc.fullNameUr ? doc.fullNameUr : doc.fullName}
                      </p>
                      <p className="text-xs text-[#5B6B7C] truncate">
                        {lang === 'ur' && doc.specialtyUr ? doc.specialtyUr : doc.specialty}
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="text-xs font-mono font-semibold text-[#102A43] tabular-nums">
                        {formatCurrency(doc.feePkr, clinicSettings?.currency || 'PKR')}
                      </p>
                      <p className="text-[11px] text-[#5B6B7C] tabular-nums">{doc.consultationDurationMin} min</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Patient Info */}
          <div className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#102A43]">
              {lang === 'ur' ? '2. مریض کی تفصیلات' : '2. Patient & visit details'}
            </h3>

            {patients.length > 0 ? (
              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1">{t.common.patient}</label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
                  ))}
                </select>
              </div>
            ) : role === 'patient' ? (
              <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC]">
                <div className="sm:col-span-2 text-xs text-[#5B6B7C]">
                  {lang === 'ur' ? 'اپنی پہلی ملاقات کے لیے بنیادی پروفائل مکمل کریں۔' : 'Complete your brief patient registration to confirm this visit.'}
                </div>
                <input
                  type="text"
                  required
                  value={selfName}
                  onChange={(e) => setSelfName(e.target.value)}
                  placeholder="Full name"
                  className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white"
                />
                <input
                  type="tel"
                  required
                  value={selfPhone}
                  onChange={(e) => setSelfPhone(e.target.value)}
                  placeholder="+92 300 0000000"
                  className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white"
                />
                <input
                  type="date"
                  required
                  value={selfDob}
                  onChange={(e) => setSelfDob(e.target.value)}
                  className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white"
                />
                <select
                  value={selfGender}
                  onChange={(e) => setSelfGender(e.target.value as 'female' | 'male' | 'other' | 'undisclosed')}
                  className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white"
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                  <option value="undisclosed">Prefer not to say</option>
                </select>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-[#243447]">
                  <input type="checkbox" checked={selfConsent} onChange={(e) => setSelfConsent(e.target.checked)} />
                  I consent to secure clinical record storage under GENCARE confidentiality policy.
                </label>
              </div>
            ) : (
              <div className="text-sm text-[#D97706]">
                Please register a patient in the Patients module before booking.
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                  {lang === 'ur' ? 'ملاقات کی قسم' : 'Visit category'}
                </label>
                <select
                  value={visitType}
                  onChange={(e) => setVisitType(e.target.value as AppointmentType)}
                  className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
                >
                  {(['initial', 'counseling', 'report_review', 'follow_up'] as const).map((ty) => (
                    <option key={ty} value={ty}>{t.apptTypes[ty]}</option>
                  ))}
                </select>
              </div>
              {role !== 'patient' && (
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'کلینک کی ترجیح' : 'Staff priority'}
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
                  >
                    <option value="routine">{t.status.routine}</option>
                    <option value="priority">{t.status.priority}</option>
                    {(role === 'super_admin' || role === 'geneticist' || role === 'counselor') && (
                      <option value="urgent_review">{t.status.urgent_review}</option>
                    )}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                {lang === 'ur' ? 'ملاقات کی وجہ (اختیاری)' : 'Reason for consultation (optional)'}
              </label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Brief non-emergency reason or referral note..."
                className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg resize-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#243447]">
              <input
                type="checkbox"
                checked={missingDocsFlag}
                onChange={(e) => setMissingDocsFlag(e.target.checked)}
              />
              {lang === 'ur'
                ? 'پچھلی لیب یا ریفرل رپورٹس ابھی اپلوڈ ہونا باقی ہیں'
                : 'Flag missing prior lab or referral documents for reminder'}
            </label>
          </div>
        </div>

        {/* Step 3: Live Slot Picker */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#DCE4EC] rounded-xl p-5 sticky top-20 space-y-4">
            <h3 className="text-base font-semibold text-[#102A43]">
              {lang === 'ur' ? '3. تاریخ اور خالی وقت منتخب کریں' : '3. Select date & live slot'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">{t.common.date}</label>
              <input
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono tabular-nums"
              />
            </div>

            {isHoliday && (
              <p className="text-xs text-[#DC2626]">
                {lang === 'ur' ? 'اس تاریخ پر کلینک کی چھٹی ہے۔' : 'Clinic is closed on this holiday date.'}
              </p>
            )}
            {isLeave && (
              <p className="text-xs text-[#D97706]">
                {lang === 'ur' ? 'منتخب ماہر اس دن چھٹی پر ہیں۔' : 'Selected clinician is on leave on this date.'}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2">
              {timeSlots.map((slot) => {
                const key = clinician ? makeSlotKey(clinician.id, date, slot) : '';
                const booked = bookedKeys.includes(key);
                const active = selectedSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={booked}
                    onClick={() => setSelectedSlot(slot)}
                    className={`py-2.5 px-2 text-xs font-mono tabular-nums rounded-lg border transition-colors ${
                      booked
                        ? 'bg-[#F5F7FA] border-[#DCE4EC] text-[#94A3B8] line-through cursor-not-allowed'
                        : active
                          ? 'bg-[#167D89] border-[#167D89] text-white font-semibold cursor-pointer'
                          : 'bg-white border-[#DCE4EC] text-[#102A43] hover:bg-[#EAF5F4] cursor-pointer'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#DCE4EC] text-xs text-[#5B6B7C] flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'ur'
                  ? 'وقت کی تصدیق ٹرانزیکشنل لاک سے محفوظ ہوتی ہے تاکہ ڈبل بکنگ نہ ہو۔'
                  : 'Slot reservations are atomically locked to prevent double booking.'}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedSlot || !clinician || isHoliday || isLeave}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4" />
              {submitting
                ? t.common.loading
                : `${lang === 'ur' ? 'ملاقات محفوظ کریں' : 'Confirm booking'}${selectedSlot ? ` · ${selectedSlot}` : ''}`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
