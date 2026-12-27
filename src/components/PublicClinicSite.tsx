import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  FileText,
  Globe,
  Lock,
  Mail,
  MapPin,
  Phone,
  Search,
  Shield,
  Stethoscope,
  Upload,
} from 'lucide-react';
import heroBannerImg from '../assets/images/clinic_hero_banner_1798368678087.jpg';
import docPortrait1 from '../assets/images/doctor_portrait_1_1798368678616.jpg';
import docPortrait2 from '../assets/images/doctor_portrait_2_1798368678396.jpg';
import counselorPortrait1 from '../assets/images/counselor_portrait_1_1798368679050.jpg';
import { useAuth } from '../contexts/AuthContext';
import {
  createPublicBooking,
  downloadProtectedReport,
  fetchPublicSlots,
  holdPublicSlot,
  lookupPublicAppointment,
  updatePublicAppointment,
  uploadReportFile,
} from '../lib/api';
import { formatClinicDate, formatCurrency, getTranslations } from '../lib/i18n';
import { parsePublicSection, pushUrlPath, type PublicSection } from '../lib/routes';
import type { AttachedReportRef, DoctorProfile, PublicAppointment, SlotOption } from '../types';
import { StatusText } from './StatusText';
import { LandingFeaturesSection } from './LandingFeaturesSection';

const DOCTOR_IMAGE_MAP: Record<string, string> = {
  doc_ayesha_tariq: docPortrait1,
  doc_salman_qureshi: docPortrait2,
  doc_hina_raza: counselorPortrait1,
};

function getDoctorImage(doc: DoctorProfile): string {
  return DOCTOR_IMAGE_MAP[doc.id] || docPortrait1;
}

function getDefaultBookingDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1); // Skip Sunday
  return d.toISOString().slice(0, 10);
}

export function PublicClinicSite() {
  const { publicConfig, publicServices, publicDoctors, setPortalTarget, lang, setLang } = useAuth();
  const t = getTranslations(lang);
  const currency = publicConfig?.currency || 'PKR';
  const timezone = publicConfig?.timezone || 'Asia/Karachi';

  // Staff dropdown
  const [staffMenuOpen, setStaffMenuOpen] = useState(false);
  const staffMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (staffMenuRef.current && !staffMenuRef.current.contains(e.target as Node)) {
        setStaffMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Scroll to a public section and sync clean URL path so F5 reloads return to the same screen
  const scrollToSection = (section: PublicSection, updateUrl = true) => {
    if (updateUrl) {
      pushUrlPath(section === 'top' ? '/' : `/${section}`);
    }
    if (section === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    const scrollFromLocation = (behavior: ScrollBehavior) => {
      const section = parsePublicSection(window.location.pathname, window.location.hash);
      if (!section) return;
      window.setTimeout(() => {
        if (section === 'top') {
          window.scrollTo({ top: 0, behavior });
        } else {
          document.getElementById(section)?.scrollIntoView({ behavior });
        }
      }, 120);
    };
    scrollFromLocation('auto');
    const onPopState = () => scrollFromLocation('smooth');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // ---------------------------------------------------------------------------
  // Account-Free Public Booking State
  // ---------------------------------------------------------------------------
  const [serviceId, setServiceId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getDefaultBookingDate);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [closedReason, setClosedReason] = useState<string | undefined>();
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [holdToken, setHoldToken] = useState<string | undefined>();
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | undefined>();

  // Patient form fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [sex, setSex] = useState<'female' | 'male' | 'other' | 'undisclosed'>('undisclosed');
  const [referralSource, setReferralSource] = useState('');
  const [reason, setReason] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [familyHistory, setFamilyHistory] = useState('');
  const [priorGeneticTesting, setPriorGeneticTesting] = useState('');
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [privacyConsent, setPrivacyConsent] = useState(false);

  // Optional upload
  const [uploadedFile, setUploadedFile] = useState<AttachedReportRef | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    appointment: PublicAppointment;
    accessToken: string;
    manageUrl: string;
    notificationStatus: string;
    notificationNote: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!serviceId && publicServices[0]) setServiceId(publicServices[0].id);
    if (!doctorId && publicDoctors[0]) setDoctorId(publicDoctors[0].id);
  }, [publicServices, publicDoctors, serviceId, doctorId]);

  useEffect(() => {
    if (!doctorId || !date || !serviceId) return;
    let active = true;
    setSlotsLoading(true);
    setSelectedSlot('');
    setHoldToken(undefined);
    setHoldExpiresAt(undefined);
    fetchPublicSlots(doctorId, date, serviceId)
      .then((res) => {
        if (!active) return;
        setSlots(res.slots || []);
        setClosedReason(res.closedReason);
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
        setClosedReason(undefined);
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [doctorId, date, serviceId]);

  const handleSelectSlot = async (time: string) => {
    setBookingError(null);
    setSelectedSlot(time);
    setHoldToken(undefined);
    setHoldExpiresAt(undefined);
    try {
      const hold = await holdPublicSlot({ doctorId, date, startTime: time });
      setHoldToken(hold.holdToken);
      setHoldExpiresAt(hold.expiresAt);
    } catch (err) {
      setSelectedSlot('');
      setBookingError(err instanceof Error ? err.message : 'This slot is no longer available.');
      const res = await fetchPublicSlots(doctorId, date, serviceId).catch(() => null);
      if (res) setSlots(res.slots || []);
    }
  };

  const handleFilePick = async (file: File | null) => {
    if (!file) return;
    setBookingError(null);
    setUploadingFile(true);
    try {
      const res = await uploadReportFile(file);
      setUploadedFile({
        storageRef: res.storageRef,
        fileName: file.name.slice(0, 180),
        mimeType: res.mimeType,
      });
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    if (!selectedSlot) {
      setBookingError(lang === 'ur' ? 'براہ کرم کوئی دستیاب وقت منتخب کریں۔' : 'Please select an available time slot.');
      return;
    }
    if (!privacyConsent) {
      setBookingError(lang === 'ur' ? 'براہ کرم رازداری کی شرائط قبول کریں۔' : 'Please confirm the privacy and confidentiality consent.');
      return;
    }

    setBookingBusy(true);
    try {
      const res = await createPublicBooking({
        fullName: fullName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        dateOfBirth,
        sex,
        doctorId,
        serviceId,
        date,
        startTime: selectedSlot,
        holdToken,
        reason: reason.trim(),
        medicalHistory: medicalHistory.trim(),
        familyHistory: familyHistory.trim(),
        priorGeneticTesting: priorGeneticTesting.trim(),
        referralSource: referralSource.trim(),
        preferredLanguage: lang,
        whatsappConsent,
        privacyConsent: true,
        ...(uploadedFile
          ? {
              attachedReport: {
                storageRef: uploadedFile.storageRef,
                fileName: uploadedFile.fileName,
                mimeType: uploadedFile.mimeType,
              },
            }
          : {}),
      });

      const localManageUrl = `${window.location.origin}/manage?ref=${encodeURIComponent(
        res.appointment.referenceNumber
      )}&token=${encodeURIComponent(res.accessToken)}`;

      setConfirmation({
        ...res,
        manageUrl: localManageUrl,
      });

      // Reset form selections while keeping confirmation visible
      setSelectedSlot('');
      setHoldToken(undefined);
      setUploadedFile(null);
      setLookupRef(res.appointment.referenceNumber);
      setLookupToken(res.accessToken);
      const nextSlots = await fetchPublicSlots(doctorId, date, serviceId).catch(() => null);
      if (nextSlots) setSlots(nextSlots.slots || []);
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to complete booking.');
    } finally {
      setBookingBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Manage My Appointment State (?ref=...&token=...#manage)
  // ---------------------------------------------------------------------------
  const [lookupRef, setLookupRef] = useState('');
  const [lookupToken, setLookupToken] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [managedAppt, setManagedAppt] = useState<PublicAppointment | null>(null);
  const [manageMsg, setManageMsg] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [extraInfo, setExtraInfo] = useState('');
  const [manageUploading, setManageUploading] = useState(false);

  const runLookup = async (refVal: string, tokenVal: string) => {
    setLookupError(null);
    setManageMsg(null);
    setLookupBusy(true);
    try {
      const res = await lookupPublicAppointment(refVal.trim().toUpperCase(), tokenVal.trim());
      setManagedAppt(res.appointment);
      setExtraInfo(res.appointment.additionalInfo || '');
    } catch (err) {
      setManagedAppt(null);
      setLookupError(err instanceof Error ? err.message : 'Appointment not found.');
    } finally {
      setLookupBusy(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    const tokParam = params.get('token');
    if (refParam && tokParam) {
      setLookupRef(refParam);
      setLookupToken(tokParam);
      void runLookup(refParam, tokParam);
      window.setTimeout(() => {
        document.getElementById('manage')?.scrollIntoView({ behavior: 'smooth' });
      }, 200);
    }
  }, []);

  const handleCancelManaged = async () => {
    if (!managedAppt) return;
    setLookupError(null);
    setManageMsg(null);
    try {
      const res = await updatePublicAppointment({
        referenceNumber: managedAppt.referenceNumber,
        token: lookupToken.trim(),
        action: 'cancel',
        note: 'Cancelled via secure appointment management link.',
      });
      setManagedAppt(res.appointment);
      setManageMsg('Your appointment has been cancelled.');
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not cancel appointment.');
    }
  };

  const handleRescheduleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedAppt || !rescheduleDate || !rescheduleTime) return;
    setLookupError(null);
    setManageMsg(null);
    try {
      const res = await updatePublicAppointment({
        referenceNumber: managedAppt.referenceNumber,
        token: lookupToken.trim(),
        action: 'request_reschedule',
        newDate: rescheduleDate,
        newTime: rescheduleTime,
      });
      setManagedAppt(res.appointment);
      setManageMsg('Reschedule request submitted. The clinic will confirm your updated slot.');
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not request reschedule.');
    }
  };

  const handleUpdateInfo = async (file?: File | null) => {
    if (!managedAppt) return;
    setLookupError(null);
    setManageMsg(null);
    try {
      let attachedReport: AttachedReportRef | undefined;
      if (file) {
        setManageUploading(true);
        const up = await uploadReportFile(file);
        attachedReport = { storageRef: up.storageRef, fileName: file.name.slice(0, 180), mimeType: up.mimeType };
      }
      const res = await updatePublicAppointment({
        referenceNumber: managedAppt.referenceNumber,
        token: lookupToken.trim(),
        action: 'update_info',
        additionalInfo: extraInfo.trim(),
        ...(attachedReport ? { attachedReport } : {}),
      });
      setManagedAppt(res.appointment);
      setManageMsg(file ? 'Report uploaded and attached privately to your appointment.' : 'Additional pre-visit notes saved.');
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not update appointment details.');
    } finally {
      setManageUploading(false);
    }
  };

  const selectedService = useMemo(
    () => publicServices.find((s) => s.id === serviceId),
    [publicServices, serviceId]
  );

  const closedMessage = useMemo(() => {
    if (!closedReason) return null;
    switch (closedReason) {
      case 'holiday':
        return lang === 'ur' ? 'یہ کلینک کی تعطیل کا دن ہے۔' : 'Clinic is closed on this holiday date.';
      case 'doctor_leave':
        return lang === 'ur' ? 'ڈاکٹر اس دن چھٹی پر ہیں۔' : 'Selected doctor is on leave on this date.';
      case 'non_working_day':
        return lang === 'ur' ? 'ڈاکٹر اس دن دستیاب نہیں ہیں۔ براہ کرم دوسری تاریخ منتخب کریں۔' : 'Doctor does not hold clinic on this weekday. Please pick another date.';
      case 'booking_window':
        return lang === 'ur' ? 'یہ تاریخ بکنگ ونڈو سے باہر ہے۔' : 'Selected date is outside the advance booking window.';
      case 'beyond_max_advance':
        return lang === 'ur' ? 'یہ تاریخ زیادہ سے زیادہ پیشگی بکنگ کی حد سے آگے ہے۔' : 'Selected date exceeds the maximum advance booking window.';
      default:
        return null;
    }
  }, [closedReason, lang]);

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#243447] flex flex-col">
      {/* 3-Zone Top Header */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-[#DCE4EC] px-4 sm:px-8 flex items-center justify-between gap-4">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            scrollToSection('top');
          }}
          className="flex items-center gap-2.5 shrink-0"
        >
          <div className="w-8 h-8 rounded-lg bg-[#102A43] flex items-center justify-center">
            <Activity className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-[#102A43] tracking-tight text-base">{t.brand}</span>
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5B6B7C]">
          <a
            href="/features"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('features');
            }}
            className="hover:text-[#102A43] transition-colors whitespace-nowrap shrink-0"
          >
            {t.landing.navFeatures}
          </a>
          <a
            href="/services"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('services');
            }}
            className="hover:text-[#102A43] transition-colors whitespace-nowrap shrink-0"
          >
            {t.landing.navServices}
          </a>
          <a
            href="/doctors"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('doctors');
            }}
            className="hover:text-[#102A43] transition-colors whitespace-nowrap shrink-0"
          >
            {t.landing.navDoctors}
          </a>
          <a
            href="/book"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('book');
            }}
            className="hover:text-[#167D89] transition-colors whitespace-nowrap shrink-0"
          >
            {t.landing.navBook}
          </a>
          <a
            href="/manage"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('manage');
            }}
            className="hover:text-[#102A43] transition-colors whitespace-nowrap shrink-0"
          >
            {t.landing.navManage}
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#EAF5F4] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[#167D89]" />
            {t.common.language}
          </button>

          <div className="relative" ref={staffMenuRef}>
            <button
              type="button"
              onClick={() => setStaffMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-[#F5F7FA] rounded-lg hover:bg-[#EAF5F4] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-[#5B6B7C]" />
              <span>{t.landing.staffPortal}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#5B6B7C]" />
            </button>
            {staffMenuOpen && (
              <div className="absolute end-0 mt-2 w-52 bg-white border border-[#DCE4EC] rounded-xl shadow-lg py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setStaffMenuOpen(false);
                    setPortalTarget('admin_login');
                  }}
                  className="w-full px-4 py-2.5 text-start text-xs font-medium text-[#102A43] hover:bg-[#EAF5F4] flex items-center gap-2.5 cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-[#102A43]" />
                  <span>{t.landing.adminPortal}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStaffMenuOpen(false);
                    setPortalTarget('doctor_login');
                  }}
                  className="w-full px-4 py-2.5 text-start text-xs font-medium text-[#102A43] hover:bg-[#EAF5F4] flex items-center gap-2.5 cursor-pointer"
                >
                  <Stethoscope className="w-4 h-4 text-[#167D89]" />
                  <span>{t.landing.doctorPortal}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="bg-white border-b border-[#DCE4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#167D89]">
              {t.landing.eyebrow}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-[#102A43] tracking-tight leading-[1.12] text-balance">
              {t.landing.headline}
            </h1>
            <p className="text-base text-[#5B6B7C] leading-relaxed max-w-xl">
              {t.landing.subhead}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="/book"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('book');
                }}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#167D89] rounded-xl hover:bg-[#11626C] transition-colors whitespace-nowrap"
              >
                <Calendar className="w-4 h-4" />
                {t.landing.ctaPrimary}
              </a>
              <a
                href="/manage"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('manage');
                }}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#102A43] bg-[#F5F7FA] border border-[#DCE4EC] rounded-xl hover:bg-[#EAF5F4] transition-colors whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                {t.landing.ctaSecondary}
              </a>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs text-[#5B6B7C]">
              <span>{publicConfig?.clinicName || 'GENCARE Clinical Genetics Centre'}</span>
              <span className="font-mono">{publicConfig?.phone || '+92 21 3580 4100'}</span>
              <span className="font-mono">{timezone}</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#DCE4EC] bg-[#EAF5F4]">
              <img
                src={heroBannerImg}
                alt="GENCARE Clinical Genetics consultation room"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Bilingual Features Showcase & Coming Soon Roadmap */}
      <LandingFeaturesSection lang={lang} onBookClick={() => scrollToSection('book')} />

      {/* Services Section */}
      <section id="services" className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-16">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-[#102A43]">{t.landing.servicesTitle}</h2>
          <p className="text-sm text-[#5B6B7C] mt-1">
            {lang === 'ur'
              ? 'شفاف فیس، مقررہ دورانیہ اور ماہر ڈاکٹرز کی زیر نگرانی مشاورت۔'
              : 'Transparent fees, dedicated appointment durations, and specialist-led genetic care.'}
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {publicServices.map((svc) => (
            <div
              key={svc.id}
              className="bg-white border border-[#DCE4EC] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#167D89] transition-colors"
            >
              <div>
                <h3 className="font-semibold text-[#102A43] text-base leading-snug">
                  {lang === 'ur' ? svc.nameUr : svc.nameEn}
                </h3>
                <p className="text-xs text-[#5B6B7C] mt-2 leading-relaxed">
                  {lang === 'ur' ? svc.descriptionUr : svc.descriptionEn}
                </p>
              </div>
              <div className="pt-3 border-t border-[#DCE4EC] flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-[#102A43] tabular-nums">
                  {formatCurrency(svc.feePkr, currency)}
                </span>
                <span className="text-[#5B6B7C] font-mono tabular-nums">{svc.durationMin} min</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Doctors Section */}
      <section id="doctors" className="bg-white border-y border-[#DCE4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-[#102A43]">{t.landing.doctorsTitle}</h2>
            <p className="text-sm text-[#5B6B7C] mt-1">
              {lang === 'ur'
                ? 'اپنی ضرورت کے مطابق ماہرِ جینیات یا کونسلر منتخب کریں۔'
                : 'Meet our board-certified clinical geneticists and counselors.'}
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {publicDoctors.map((doc) => (
              <div
                key={doc.id}
                className="bg-[#F5F7FA] border border-[#DCE4EC] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#EAF5F4] overflow-hidden">
                  <img
                    src={getDoctorImage(doc)}
                    alt={doc.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#102A43]">
                      {lang === 'ur' ? doc.fullNameUr : doc.fullName}
                    </h3>
                    <p className="text-xs font-medium text-[#167D89] mt-0.5">
                      {lang === 'ur' ? doc.specialtyUr : doc.specialty}
                    </p>
                    <p className="text-[11px] text-[#5B6B7C] mt-1">{doc.credentials}</p>
                    <p className="text-xs text-[#243447] mt-3 leading-relaxed">{doc.bio}</p>
                  </div>
                  <div className="pt-3 border-t border-[#DCE4EC] space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#5B6B7C] font-mono tabular-nums">
                      <span>{doc.startHour} – {doc.endHour}</span>
                      <span className="font-semibold text-[#102A43]">{formatCurrency(doc.feePkr, currency)}</span>
                    </div>
                    <a
                      href="/book"
                      onClick={(e) => {
                        e.preventDefault();
                        setDoctorId(doc.id);
                        scrollToSection('book');
                      }}
                      className="block text-center w-full py-2 text-xs font-semibold text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] transition-colors"
                    >
                      {lang === 'ur' ? 'ان کے ساتھ وقت بک کریں' : 'Book with this doctor'}
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Account-Free Booking Section */}
      <section id="book" className="max-w-5xl mx-auto w-full px-4 sm:px-8 py-16">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-[#102A43]">{t.landing.bookingTitle}</h2>
          <p className="text-sm text-[#5B6B7C] mt-1 max-w-2xl">{t.landing.bookingSubhead}</p>
        </div>

        {confirmation ? (
          <div className="bg-white border border-[#BBDCD8] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#159B78] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xl font-bold text-[#102A43]">
                  {lang === 'ur' ? 'آپ کی ملاقات کی درخواست موصول ہو گئی ہے' : 'Appointment Request Received'}
                </h3>
                <p className="text-sm text-[#5B6B7C] mt-1">
                  {lang === 'ur'
                    ? 'براہ کرم اپنا ریفرنس نمبر اور محفوظ لنک سنبھال کر رکھیں۔ اکاؤنٹ بنانے کی ضرورت نہیں ہے۔'
                    : 'Save your booking reference and private link below to check status, upload reports, request rescheduling, or cancel anytime.'}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 bg-[#EAF5F4] rounded-xl p-5 border border-[#BBDCD8]">
              <div>
                <p className="text-[11px] font-medium text-[#5B6B7C]">
                  {lang === 'ur' ? 'ریفرنس نمبر' : 'Reference Number'}
                </p>
                <p className="text-lg font-bold font-mono text-[#102A43] mt-0.5">
                  {confirmation.appointment.referenceNumber}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#5B6B7C]">
                  {lang === 'ur' ? `تاریخ اور وقت (${timezone})` : `Date & Time (${timezone})`}
                </p>
                <p className="text-sm font-semibold font-mono text-[#102A43] mt-1 tabular-nums">
                  {formatClinicDate(confirmation.appointment.date, lang, timezone)} · {confirmation.appointment.startTime}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#5B6B7C]">
                  {lang === 'ur' ? 'ڈاکٹر اور حیثیت' : 'Doctor & Status'}
                </p>
                <p className="text-sm font-semibold text-[#102A43] mt-0.5">{confirmation.appointment.doctorName}</p>
                <div className="mt-1">
                  <StatusText
                    status={confirmation.appointment.status}
                    label={t.status[confirmation.appointment.status] || confirmation.appointment.status}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#5B6B7C]">
                {lang === 'ur'
                  ? 'ملاقات منظم کرنے کا نجی لنک (خفیہ رکھیں)'
                  : 'Private Appointment Management Link (keep confidential)'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  readOnly
                  value={confirmation.manageUrl}
                  className="flex-1 px-3 py-2 text-xs font-mono bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg text-[#102A43]"
                />
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(confirmation.manageUrl);
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedLink ? (lang === 'ur' ? 'کاپی ہو گیا' : 'Copied') : lang === 'ur' ? 'لنک کاپی کریں' : 'Copy link'}
                </button>
              </div>
              <p className="text-[11px] text-[#5B6B7C]">
                {lang === 'ur' ? 'رسائی ٹوکن: ' : 'Access token: '}
                <span className="font-mono text-[#102A43]">{confirmation.accessToken}</span>
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F5F7FA] border border-[#DCE4EC] text-xs text-[#243447] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#167D89] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#102A43]">
                  {lang === 'ur' ? 'واٹس ایپ اطلاع کی صورتحال: ' : 'WhatsApp Notification Status: '}
                  <span className="font-mono">{confirmation.notificationStatus}</span>
                </p>
                {confirmation.notificationStatus === 'not_configured' && (
                  <p className="text-[#5B6B7C] mt-0.5">
                    {lang === 'ur'
                      ? 'اس کلینک سرور پر خودکار واٹس ایپ سروس ابھی منسلک نہیں ہے۔ براہ کرم اپنا ریفرنس نمبر اور نجی لنک محفوظ رکھیں۔'
                      : 'Automated WhatsApp delivery is not yet connected on this clinic server. Please keep your reference number and private link saved directly.'}
                  </p>
                )}
                {confirmation.notificationStatus === 'consent_not_given' && (
                  <p className="text-[#5B6B7C] mt-0.5">
                    {lang === 'ur'
                      ? 'آپ نے واٹس ایپ اپ ڈیٹس سے معذرت کی ہے۔ کوئی پیغام نہیں بھیجا گیا۔'
                      : 'You opted out of WhatsApp updates. No WhatsApp message was sent.'}
                  </p>
                )}
                {confirmation.notificationNote && confirmation.notificationStatus === 'failed' && (
                  <p className="text-[#DC2626] mt-0.5">{confirmation.notificationNote}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setFullName('');
                  setMobile('');
                  setEmail('');
                  setReason('');
                  setMedicalHistory('');
                  setFamilyHistory('');
                  setPriorGeneticTesting('');
                  setPrivacyConsent(false);
                }}
                className="px-4 py-2 text-sm font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
              >
                {lang === 'ur' ? 'ایک اور ملاقات بک کریں' : 'Book another appointment'}
              </button>
              <a
                href="/manage"
                onClick={(e) => {
                  e.preventDefault();
                  void runLookup(confirmation.appointment.referenceNumber, confirmation.accessToken);
                  scrollToSection('manage');
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C]"
              >
                {lang === 'ur' ? 'اس ملاقات کا انتظام کریں' : 'Manage this appointment'}
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitBooking} className="bg-white border border-[#DCE4EC] rounded-2xl p-6 sm:p-8 space-y-6">
            {bookingError && (
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            {/* Step 1: Service, Doctor, Date */}
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1.5">
                  {lang === 'ur' ? 'سروس منتخب کریں *' : 'Service *'}
                </label>
                <select
                  required
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE4EC] rounded-lg bg-white focus:border-[#167D89] outline-none"
                >
                  {publicServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {lang === 'ur' ? s.nameUr : s.nameEn} ({formatCurrency(s.feePkr, currency)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1.5">
                  {lang === 'ur' ? 'ڈاکٹر منتخب کریں *' : 'Doctor *'}
                </label>
                <select
                  required
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE4EC] rounded-lg bg-white focus:border-[#167D89] outline-none"
                >
                  {publicDoctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {lang === 'ur' ? d.fullNameUr : d.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1.5">
                  {lang === 'ur' ? 'تاریخ *' : 'Preferred Date *'}
                </label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE4EC] rounded-lg bg-white font-mono focus:border-[#167D89] outline-none"
                />
              </div>
            </div>

            {/* Live Time Slots */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#5B6B7C] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#167D89]" />
                  <span>
                    {lang === 'ur' ? `دستیاب اوقات (${timezone})` : `Live Available Slots (${timezone})`}
                  </span>
                </label>
                {holdExpiresAt && selectedSlot && (
                  <span className="text-[11px] font-medium text-[#167D89]">
                    Slot {selectedSlot} held temporarily for 5 minutes
                  </span>
                )}
              </div>

              {slotsLoading && (
                <p className="text-xs text-[#5B6B7C] py-3">{t.common.loading}</p>
              )}
              {!slotsLoading && closedMessage && (
                <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                  {closedMessage}
                </div>
              )}
              {!slotsLoading && !closedMessage && slots.length === 0 && (
                <p className="text-xs text-[#5B6B7C] py-2">No time slots available for this date.</p>
              )}
              {!slotsLoading && slots.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                  {slots.map((sl) => {
                    const active = selectedSlot === sl.time;
                    return (
                      <button
                        key={sl.time}
                        type="button"
                        disabled={!sl.available}
                        onClick={() => void handleSelectSlot(sl.time)}
                        className={`py-2 px-2 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
                          !sl.available
                            ? 'bg-[#F5F7FA] text-[#9AA8B6] border-[#E6EDF3] cursor-not-allowed line-through'
                            : active
                              ? 'bg-[#167D89] text-white border-[#167D89] font-semibold cursor-pointer'
                              : 'bg-white text-[#102A43] border-[#DCE4EC] hover:border-[#167D89] hover:bg-[#EAF5F4] cursor-pointer'
                        }`}
                      >
                        {sl.time}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 2: Patient Info (No Account!) */}
            <div className="pt-5 border-t border-[#DCE4EC] space-y-4">
              <h3 className="text-sm font-semibold text-[#102A43]">
                {lang === 'ur' ? 'مریض کی بنیادی معلومات (اکاؤنٹ درکار نہیں)' : 'Patient Information (No account required)'}
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'مکمل نام *' : 'Full Name *'}
                  </label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={lang === 'ur' ? 'مریض کا مکمل نام' : 'Patient full name'}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'موبائل نمبر (واٹس ایپ) *' : 'Mobile Number (WhatsApp) *'}
                  </label>
                  <input
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+92 3XX XXXXXXX"
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'ای میل (اختیاری)' : 'Email (optional)'}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'تاریخ پیدائش (اختیاری)' : 'Date of Birth (optional)'}
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'جنس (اختیاری)' : 'Sex (optional)'}
                  </label>
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value as typeof sex)}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white"
                  >
                    <option value="undisclosed">{lang === 'ur' ? 'ظاہر نہیں کرنا' : 'Prefer not to say'}</option>
                    <option value="female">{lang === 'ur' ? 'خاتون' : 'Female'}</option>
                    <option value="male">{lang === 'ur' ? 'مرد' : 'Male'}</option>
                    <option value="other">{lang === 'ur' ? 'دیگر' : 'Other'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'ریفرل (اختیاری)' : 'Referred By (optional)'}
                  </label>
                  <input
                    value={referralSource}
                    onChange={(e) => setReferralSource(e.target.value)}
                    placeholder={lang === 'ur' ? 'خود / ڈاکٹر کا نام' : 'Self / Physician name'}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'ملاقات کا مقصد (اختیاری)' : 'Reason for Visit (optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={lang === 'ur' ? 'مشاورت کی مختصر وجہ بیان کریں...' : 'Briefly describe your consultation goal...'}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'متعلقہ طبی تاریخ (اختیاری)' : 'Relevant Medical History (optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={medicalHistory}
                    onChange={(e) => setMedicalHistory(e.target.value)}
                    placeholder={lang === 'ur' ? 'پہلے کی تشخیص یا متعلقہ علامات...' : 'Prior diagnoses or relevant symptoms...'}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'خاندانی طبی تاریخ (اختیاری)' : 'Family History (optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={familyHistory}
                    onChange={(e) => setFamilyHistory(e.target.value)}
                    placeholder={lang === 'ur' ? 'قریبی رشتہ داروں میں کوئی موروثی کیفیت...' : 'Any inherited conditions in close relatives...'}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                    {lang === 'ur' ? 'سابقہ جینیاتی ٹیسٹ (اختیاری)' : 'Prior Genetic Testing (optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={priorGeneticTesting}
                    onChange={(e) => setPriorGeneticTesting(e.target.value)}
                    placeholder={lang === 'ur' ? 'کیریو ٹائپ، مائیکرو ارے، ایکزوم، کیریئر پینل...' : 'Karyotype, microarray, exome, carrier panel...'}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg resize-none"
                  />
                </div>
              </div>

              {/* Optional Report Upload */}
              <div className="p-4 rounded-xl bg-[#F5F7FA] border border-[#DCE4EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-medium text-[#102A43]">
                    {lang === 'ur' ? 'سابقہ طبی / جینیاتی رپورٹ منسلک کریں (اختیاری)' : 'Attach Prior Medical / Genetic Report (optional)'}
                  </p>
                  <p className="text-[#5B6B7C] mt-0.5">
                    {lang === 'ur'
                      ? '۱۰ ایم بی تک کی PDF، PNG، JPEG یا WEBP فائل۔ صرف مجاز ڈاکٹرز کے لیے محفوظ رکھی جاتی ہے۔'
                      : 'PDF, PNG, JPEG, or WEBP up to 10 MB. Stored privately for clinician review only.'}
                  </p>
                  {uploadedFile && (
                    <p className="text-[#159B78] font-medium mt-1 flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      {lang === 'ur' ? 'منسلک فائل: ' : 'Attached: '}
                      {uploadedFile.fileName}
                    </p>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-[#167D89]" />
                  <span>
                    {uploadingFile
                      ? lang === 'ur' ? 'اپلوڈ ہو رہا ہے...' : 'Uploading...'
                      : uploadedFile
                        ? lang === 'ur' ? 'فائل تبدیل کریں' : 'Replace file'
                        : lang === 'ur' ? 'فائل منتخب کریں' : 'Choose file'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    className="sr-only"
                    disabled={uploadingFile}
                    onChange={(e) => void handleFilePick(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>

            {/* Consents & Submit */}
            <div className="pt-5 border-t border-[#DCE4EC] space-y-3 text-xs text-[#243447]">
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={whatsappConsent}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {lang === 'ur'
                    ? 'میں فراہم کردہ نمبر پر واٹس ایپ کے ذریعے ملاقات کی حیثیت اور یاددہانی کے غیر حساس پیغامات موصول کرنے پر رضامند ہوں۔'
                    : 'I consent to receiving non-sensitive appointment status and reminder messages via WhatsApp on the mobile number provided above.'}
                </span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  required
                  checked={privacyConsent}
                  onChange={(e) => setPrivacyConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {lang === 'ur'
                    ? 'میں تصدیق کرتا ہوں کہ فراہم کردہ معلومات درست ہیں اور سمجھتا ہوں کہ میرا ریکارڈ صرف مجاز کلینیکل اسٹاف کے پاس مکمل رازداری سے محفوظ رکھا جائے گا۔ *'
                    : 'I confirm the details provided are accurate and understand my records are kept strictly confidential by authorized clinical staff. *'}
                </span>
              </label>

              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#5B6B7C]">
                  {selectedService && (
                    <>
                      {lang === 'ur' ? 'متوقع فیس: ' : 'Estimated fee: '}
                      <strong className="font-mono text-[#102A43]">{formatCurrency(selectedService.feePkr, currency)}</strong> ·{' '}
                      {publicConfig?.requireApproval
                        ? lang === 'ur' ? 'کلینک ڈیسک کی منظوری کے بعد تصدیق' : 'Confirmed after clinic desk approval'
                        : lang === 'ur' ? 'فوری تصدیق' : 'Instant confirmation'}
                    </>
                  )}
                </p>
                <button
                  type="submit"
                  disabled={bookingBusy || uploadingFile}
                  className="px-6 py-3 text-sm font-semibold text-white bg-[#167D89] rounded-xl hover:bg-[#11626C] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {bookingBusy ? t.common.loading : lang === 'ur' ? 'ملاقات بک کریں' : 'Confirm Booking Request'}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* Manage My Appointment Section */}
      <section id="manage" className="bg-white border-t border-[#DCE4EC]">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-16 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#102A43]">{t.landing.manageTitle}</h2>
            <p className="text-sm text-[#5B6B7C] mt-1 max-w-2xl">{t.landing.manageSubhead}</p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLookup(lookupRef, lookupToken);
            }}
            className="grid sm:grid-cols-12 gap-3 bg-[#F5F7FA] border border-[#DCE4EC] rounded-xl p-4"
          >
            <input
              required
              value={lookupRef}
              onChange={(e) => setLookupRef(e.target.value)}
              placeholder={lang === 'ur' ? 'ریفرنس نمبر (مثلاً GC-2026-12345)' : 'Reference # (e.g. GC-2026-12345)'}
              className="sm:col-span-4 px-3 py-2.5 text-sm border border-[#DCE4EC] rounded-lg bg-white font-mono"
            />
            <input
              required
              value={lookupToken}
              onChange={(e) => setLookupToken(e.target.value)}
              placeholder={lang === 'ur' ? 'نجی رسائی ٹوکن' : 'Private access token'}
              className="sm:col-span-5 px-3 py-2.5 text-sm border border-[#DCE4EC] rounded-lg bg-white font-mono"
            />
            <button
              type="submit"
              disabled={lookupBusy}
              className="sm:col-span-3 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer disabled:opacity-60"
            >
              <Search className="w-4 h-4" />
              {lookupBusy ? t.common.loading : lang === 'ur' ? 'ملاقات تلاش کریں' : 'Find visit'}
            </button>
          </form>

          {lookupError && (
            <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626]">{lookupError}</div>
          )}
          {manageMsg && (
            <div className="p-4 rounded-xl bg-[#EAF5F4] border border-[#BBDCD8] text-sm text-[#102A43]">{manageMsg}</div>
          )}

          {managedAppt && (
            <div className="border border-[#DCE4EC] rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#5B6B7C]">{managedAppt.referenceNumber}</p>
                  <h3 className="text-lg font-bold text-[#102A43] mt-0.5">{managedAppt.patientName}</h3>
                  <p className="text-sm text-[#243447]">
                    {managedAppt.serviceName} · {managedAppt.doctorName}
                  </p>
                  <p className="text-xs font-mono text-[#5B6B7C] mt-1 tabular-nums">
                    {formatClinicDate(managedAppt.date, lang, timezone)} · {managedAppt.startTime} – {managedAppt.endTime} ({timezone})
                  </p>
                </div>
                <StatusText
                  status={managedAppt.status}
                  label={t.status[managedAppt.status] || managedAppt.status}
                />
              </div>

              {managedAppt.attachedReportRefs.length > 0 && (
                <div className="pt-4 border-t border-[#DCE4EC] space-y-2">
                  <p className="text-xs font-semibold text-[#102A43]">
                    {lang === 'ur' ? 'منسلک رپورٹس' : 'Attached Reports'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {managedAppt.attachedReportRefs.map((rep) => (
                      <button
                        key={rep.storageRef}
                        type="button"
                        onClick={() =>
                          void downloadProtectedReport(rep.storageRef, rep.fileName, {
                            ref: managedAppt.referenceNumber,
                            token: lookupToken.trim(),
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-[#F5F7FA] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#167D89]" />
                        {rep.fileName}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!['cancelled', 'completed', 'no_show'].includes(managedAppt.status) && (
                <div className="grid md:grid-cols-2 gap-5 pt-4 border-t border-[#DCE4EC]">
                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold text-[#102A43]">
                      {lang === 'ur'
                        ? 'مشاورت سے پہلے نوٹس شامل کریں یا رپورٹ منسلک کریں'
                        : 'Add Pre-Visit Notes or Upload Another Report'}
                    </label>
                    <textarea
                      rows={2}
                      value={extraInfo}
                      onChange={(e) => setExtraInfo(e.target.value)}
                      placeholder={lang === 'ur' ? 'ڈاکٹر کے لیے نوٹس...' : 'Notes for your doctor...'}
                      className="w-full px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleUpdateInfo(null)}
                        className="px-3.5 py-2 text-xs font-medium text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer"
                      >
                        {lang === 'ur' ? 'نوٹس محفوظ کریں' : 'Save notes'}
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#EAF5F4] cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#167D89]" />
                        {manageUploading
                          ? lang === 'ur' ? 'اپلوڈ ہو رہا ہے...' : 'Uploading...'
                          : lang === 'ur' ? 'رپورٹ منسلک کریں' : 'Attach report'}
                        <input
                          type="file"
                          className="sr-only"
                          accept="application/pdf,image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleUpdateInfo(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                  </div>

                  <form onSubmit={handleRescheduleRequest} className="space-y-2.5">
                    <label className="block text-xs font-semibold text-[#102A43]">
                      {lang === 'ur' ? 'وقت تبدیلی کی درخواست یا منسوخی' : 'Request Reschedule or Cancel'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        required
                        min={new Date().toISOString().slice(0, 10)}
                        value={rescheduleDate}
                        onChange={(e) => setRescheduleDate(e.target.value)}
                        className="px-2.5 py-2 text-xs border border-[#DCE4EC] rounded-lg font-mono"
                      />
                      <input
                        type="time"
                        required
                        value={rescheduleTime}
                        onChange={(e) => setRescheduleTime(e.target.value)}
                        className="px-2.5 py-2 text-xs border border-[#DCE4EC] rounded-lg font-mono"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        className="px-3.5 py-2 text-xs font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer"
                      >
                        {lang === 'ur' ? 'وقت تبدیل کریں' : 'Request reschedule'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCancelManaged()}
                        className="px-3.5 py-2 text-xs font-medium text-[#DC2626] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        {lang === 'ur' ? 'ملاقات منسوخ کریں' : 'Cancel appointment'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Contact Footer */}
      <footer id="contact" className="bg-[#102A43] text-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12 grid md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#167D89] flex items-center justify-center">
                <Activity className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-lg tracking-tight">{t.brand}</span>
            </div>
            <p className="text-xs text-white/75 leading-relaxed max-w-sm">
              {publicConfig?.clinicName || 'GENCARE Clinical Genetics Centre'} —{' '}
              {lang === 'ur'
                ? publicConfig?.taglineUr || 'ماہرانہ جینیاتی نگہداشت اور خاندانی شجرہ نسب کی مشاورت۔'
                : publicConfig?.taglineEn || 'Specialist genetic evaluation, counseling, and family pedigree care.'}
            </p>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs text-white/80">
            <p className="font-semibold text-white text-sm mb-2">{t.landing.contactTitle}</p>
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#9FE0D7] shrink-0 mt-0.5" />
              <span>{publicConfig?.address || 'Clifton Medical District, Block 4, Karachi, Pakistan'}</span>
            </p>
            <p className="flex items-center gap-2 font-mono">
              <Phone className="w-4 h-4 text-[#9FE0D7] shrink-0" />
              <span>{publicConfig?.phone || '+92 21 3580 4100'}</span>
            </p>
            {publicConfig?.whatsappSenderNumber && (
              <p className="flex items-center gap-2 font-mono">
                <Globe className="w-4 h-4 text-[#9FE0D7] shrink-0" />
                <span>WhatsApp: {publicConfig.whatsappSenderNumber}</span>
              </p>
            )}
            <p className="flex items-center gap-2 font-mono">
              <Mail className="w-4 h-4 text-[#9FE0D7] shrink-0" />
              <span>{publicConfig?.email || 'appointments@gencare.pk'}</span>
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <p className="font-semibold text-white text-sm mb-2">{t.landing.staffPortal}</p>
            <button
              type="button"
              onClick={() => setPortalTarget('admin_login')}
              className="block text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              {t.landing.adminPortal} →
            </button>
            <button
              type="button"
              onClick={() => setPortalTarget('doctor_login')}
              className="block text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              {t.landing.doctorPortal} →
            </button>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-3 text-white/70">
              <a
                href="/features"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('features');
                }}
                className="hover:text-white transition-colors"
              >
                {t.landing.navFeatures}
              </a>
              <a
                href="/coming-soon"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('coming-soon');
                }}
                className="hover:text-white transition-colors"
              >
                {lang === 'ur' ? 'جلد آ رہا ہے' : 'Coming soon'}
              </a>
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('contact');
                }}
                className="hover:text-white transition-colors"
              >
                {t.landing.navContact}
              </a>
            </div>
            <p className="text-[11px] text-white/50 pt-1">
              Hours: {publicConfig?.workingStartHour || '09:00'} – {publicConfig?.workingEndHour || '17:00'} ({timezone})
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
