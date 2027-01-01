import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import heroImg from '../assets/images/hms_hero_command_1798825506198.jpg';
import labImg from '../assets/images/hms_diagnostics_lab_1798825506502.jpg';
import pharmacyImg from '../assets/images/hms_pharmacy_care_1798825504446.jpg';
import { useAuth } from '../contexts/AuthContext';
import { pushUrlPath } from '../lib/routes';

type DeptCategory = 'all' | 'core' | 'clinical' | 'diagnostic' | 'support' | 'specialty';

interface DeptItem {
  code: string;
  name: string;
  category: Exclude<DeptCategory, 'all'>;
  scope: string;
  enabledDefault: boolean;
}

const DEPARTMENTS: DeptItem[] = [
  { code: 'ADM', name: 'Super Administration', category: 'core', scope: 'Central roles, permissions, catalogs, branches, reports, and audit logs', enabledDefault: true },
  { code: 'RCP', name: 'Reception & Front Desk', category: 'core', scope: 'Registration, appointments, walk-ins, check-in, tokens, and waiting queue', enabledDefault: true },
  { code: 'DOC', name: 'Doctors & OPD', category: 'clinical', scope: 'Consultations, diagnoses, prescriptions, lab and radiology orders, referrals', enabledDefault: true },
  { code: 'NUR', name: 'Nursing & Patient Care', category: 'clinical', scope: 'Assessments, vital signs, care plans, medication logs, and shift handovers', enabledDefault: true },
  { code: 'EMR', name: 'Emergency Department', category: 'clinical', scope: 'Triage priority levels, acute care tracking, vitals, and bed admission', enabledDefault: true },
  { code: 'IPD', name: 'IPD & Wards', category: 'clinical', scope: 'Ward maps, live bed availability, daily rounds, and discharge summaries', enabledDefault: true },
  { code: 'OTR', name: 'Operation Theatre', category: 'clinical', scope: 'Surgery scheduling, signed consent, safety checklist, and auto billing', enabledDefault: true },
  { code: 'LAB', name: 'Laboratory & Pathology', category: 'diagnostic', scope: 'Test catalog, sample tracking, processing, verification, and approval', enabledDefault: true },
  { code: 'RAD', name: 'Radiology & Imaging', category: 'diagnostic', scope: 'X-ray, Ultrasound, CT, MRI, ECG, Echo queues, reporting, and approval', enabledDefault: true },
  { code: 'PHM', name: 'Pharmacy & Medications', category: 'support', scope: 'Prescription queue, batch expiry, low-stock alerts, and controlled drugs', enabledDefault: true },
  { code: 'FIN', name: 'Billing & Finance', category: 'support', scope: 'Auto-posted invoices, partial payments, discounts, refunds, and receipts', enabledDefault: true },
  { code: 'INV', name: 'Inventory & Procurement', category: 'support', scope: 'Medical supplies, equipment maintenance, suppliers, and purchase orders', enabledDefault: true },
  { code: 'HRM', name: 'Human Resources', category: 'support', scope: 'Employee directory, shifts, attendance logs, leaves, and payroll runs', enabledDefault: true },
  { code: 'MRD', name: 'Medical Records (MRD)', category: 'support', scope: 'Longitudinal patient history across OPD, IPD, labs, imaging, and pharmacy', enabledDefault: true },
  { code: 'CRD', name: 'Cardiology', category: 'specialty', scope: 'Cardiac reviews, ECG/Echo follow-ups, and procedure logs', enabledDefault: true },
  { code: 'GYN', name: 'Gynecology & Maternity', category: 'specialty', scope: 'Antenatal visits, pregnancy tracking, and maternity documentation', enabledDefault: true },
  { code: 'PED', name: 'Pediatrics', category: 'specialty', scope: 'Child consultations, growth tracking, and immunization schedules', enabledDefault: true },
  { code: 'DEN', name: 'Dental Clinic', category: 'specialty', scope: 'Dental charting, procedure plans, and patient recall logs', enabledDefault: true },
  { code: 'ICU', name: 'Intensive Care Unit', category: 'specialty', scope: 'Critical-care beds, continuous observations, and escalation notes', enabledDefault: true },
  { code: 'PHY', name: 'Physiotherapy & Rehab', category: 'specialty', scope: 'Mobility assessments, therapy plans, and session progress', enabledDefault: false },
  { code: 'BLD', name: 'Blood Bank', category: 'specialty', scope: 'Donor registry, unit inventory, cross-matching, and transfusion logs', enabledDefault: false },
  { code: 'DLY', name: 'Dialysis Unit', category: 'specialty', scope: 'Session scheduling, chair tracking, and clinical logs', enabledDefault: false },
  { code: 'DRM', name: 'Dermatology & Aesthetics', category: 'specialty', scope: 'Skin consultations, procedures, and follow-up plans', enabledDefault: false },
  { code: 'OPH', name: 'Ophthalmology', category: 'specialty', scope: 'Eye examinations, procedures, and post-op follow-ups', enabledDefault: false },
  { code: 'ENT', name: 'ENT', category: 'specialty', scope: 'Ear, nose, and throat evaluations and minor procedures', enabledDefault: false },
  { code: 'ONC', name: 'Oncology', category: 'specialty', scope: 'Cancer-care coordination, therapy cycles, and reviews', enabledDefault: false },
  { code: 'NUT', name: 'Clinical Nutrition', category: 'specialty', scope: 'Dietary assessments, nutrition plans, and patient progress', enabledDefault: false },
  { code: 'AMB', name: 'Ambulance & Dispatch', category: 'specialty', scope: 'Dispatch requests, fleet assignments, and trip records', enabledDefault: false },
  { code: 'CSS', name: 'CSSD Sterilization', category: 'specialty', scope: 'Sterilization batches, instrument tracking, and issue records', enabledDefault: false },
];

const JOURNEY_STEPS = [
  {
    index: '01',
    title: 'Registration & Queue',
    detail: 'Reception registers the patient once with an automatic MRN, assigns a live token, and notifies the doctor workspace.',
  },
  {
    index: '02',
    title: 'Consultation & Orders',
    detail: 'Doctors record notes, diagnoses, prescriptions, lab tests, and imaging orders directly from one connected patient chart.',
  },
  {
    index: '03',
    title: 'Diagnostics, Pharmacy & Wards',
    detail: 'Lab and radiology verify and approve reports; pharmacy dispenses with automatic stock decrement; nursing tracks vitals and beds.',
  },
  {
    index: '04',
    title: 'Billing, Discharge & Audit',
    detail: 'Invoices post automatically from every service, payments and refunds track balances, and Super Admin reviews the full audit trail.',
  },
];

const CATEGORY_TABS: Array<{ key: DeptCategory; label: string }> = [
  { key: 'all', label: 'All Units' },
  { key: 'core', label: 'Core' },
  { key: 'clinical', label: 'Clinical' },
  { key: 'diagnostic', label: 'Diagnostic' },
  { key: 'support', label: 'Support' },
  { key: 'specialty', label: 'Specialty' },
];

function MediaFrame({
  src,
  alt,
  aspectClass,
  imgClass = 'w-full h-full object-cover',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  aspectClass: string;
  imgClass?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-[#E7EEF4] ${aspectClass}`}>
      {failed ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#102A43] to-[#167D89] text-white">
          <Building2 className="w-8 h-8 mb-2 opacity-80" />
          <span className="text-sm font-medium">{fallbackTitle}</span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={imgClass}
        />
      )}
    </div>
  );
}

export function HmsLandingPage() {
  const { setPortalTarget } = useAuth();
  const [category, setCategory] = useState<DeptCategory>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Lead / Demo request form state
  const [facilityName, setFacilityName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [facilityType, setFacilityType] = useState('Multi-specialty hospital');
  const [city, setCity] = useState('Islamabad');
  const [formError, setFormError] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const filteredDepartments = useMemo(() => {
    if (category === 'all') return DEPARTMENTS;
    return DEPARTMENTS.filter((d) => d.category === category);
  }, [category]);

  const openHms = () => {
    pushUrlPath('/hms');
    setPortalTarget('hms');
  };

  const openHub = () => {
    pushUrlPath('/dashboards');
    setPortalTarget('dashboards');
  };

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!facilityName.trim() || !contactName.trim()) {
      setFormError('Enter your hospital or clinic name and primary contact name.');
      return;
    }
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (!emailOk) {
      setFormError('Enter a valid work email address.');
      return;
    }
    if (phone.trim().length < 7) {
      setFormError('Enter a valid contact phone number.');
      return;
    }
    const code = `REQ-${Math.floor(100000 + Math.random() * 900000)}`;
    setSubmittedRef(code);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#243447] flex flex-col">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-[#DCE4EC]">
        <div className="max-w-[1200px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-lg font-bold tracking-tight text-[#102A43] whitespace-nowrap shrink-0"
          >
            GENCARE
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5B6B7C]">
            <a
              href="#architecture"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('architecture');
              }}
              className="hover:text-[#102A43] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#departments"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('departments');
              }}
              className="hover:text-[#102A43] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Departments
            </a>
            <a
              href="#workflow"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('workflow');
              }}
              className="hover:text-[#102A43] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="/dashboards"
              onClick={(e) => {
                e.preventDefault();
                openHub();
              }}
              className="hover:text-[#102A43] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Dashboards
            </a>
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('contact');
              }}
              className="hover:text-[#102A43] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openHms}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#1E3F5E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch HMS
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-[#102A43] hover:bg-[#EAF0F5] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#DCE4EC] px-5 py-3 space-y-1 text-sm font-medium text-[#243447]">
            <button type="button" onClick={() => scrollTo('architecture')} className="block w-full text-left py-2.5 cursor-pointer">Architecture</button>
            <button type="button" onClick={() => scrollTo('departments')} className="block w-full text-left py-2.5 cursor-pointer">Departments</button>
            <button type="button" onClick={() => scrollTo('workflow')} className="block w-full text-left py-2.5 cursor-pointer">Workflow</button>
            <button type="button" onClick={openHub} className="block w-full text-left py-2.5 cursor-pointer">Dashboards</button>
            <button type="button" onClick={() => scrollTo('contact')} className="block w-full text-left py-2.5 cursor-pointer">Contact</button>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-10">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center py-2">
              <p className="text-xs font-medium text-[#167D89] tracking-wide">
                Hospital Management System · Rawalpindi &amp; Islamabad
              </p>
              <h1
                className="mt-3 font-bold tracking-tight text-[#102A43] leading-[1.1]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Every hospital department on one connected platform
              </h1>
              <p className="mt-5 text-[15px] sm:text-base text-[#4A5B6D] leading-relaxed max-w-[60ch]">
                Give doctors, reception, nursing, laboratory, radiology, pharmacy, inpatient wards, and billing their own focused workspace — all synchronized through one database and centrally governed by one Super Admin.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={openHms}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#167D89] hover:bg-[#11626C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Launch Live HMS
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={openHub}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A43] hover:text-[#167D89] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore department guide
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-6 text-xs text-[#5B6B7C]">
                Individual staff accounts · Server-side role permissions · Audit trail on every action
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full rounded-xl overflow-hidden border border-[#DCE4EC] bg-white">
                <MediaFrame
                  src={heroImg}
                  alt="Modern multi-specialty hospital atrium and clinical coordination desk"
                  aspectClass="aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[380px]"
                  fallbackTitle="GENCARE Connected Hospital Operations"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip */}
          <div className="mt-10 pt-7 border-t border-[#DCE4EC] grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#102A43] tabular-nums">29</p>
              <p className="text-xs text-[#5B6B7C] mt-1">Core, diagnostic, support &amp; toggleable specialty departments</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#102A43] tabular-nums">14</p>
              <p className="text-xs text-[#5B6B7C] mt-1">Pre-configured individual staff accounts with distinct roles</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#102A43] tabular-nums">7</p>
              <p className="text-xs text-[#5B6B7C] mt-1">Permission actions enforced on every backend route</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#102A43] tabular-nums">0</p>
              <p className="text-xs text-[#5B6B7C] mt-1">Shared department passwords — each employee signs in individually</p>
            </div>
          </div>
        </section>

        {/* Architecture & Core Capabilities (Asymmetric Bento) */}
        <section id="architecture" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-16 border-t border-[#DCE4EC]">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#167D89]">Architecture</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#102A43]">
              Built around centralized control and focused workspaces
            </h2>
            <p className="mt-3 text-[15px] text-[#4A5B6D] leading-relaxed">
              Instead of forcing every employee into the same cluttered screen, each department works inside its own menu and queue while reading from the same live hospital record.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 md:grid-cols-3 gap-4">
            <article className="md:col-span-2 bg-white border border-[#DCE4EC] rounded-xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#5B6B7C]">01. Centralized governance</p>
                <h3 className="mt-2 text-xl font-bold text-[#102A43]">One Super Admin oversees every department and permission</h3>
                <p className="mt-2.5 text-sm text-[#4A5B6D] leading-relaxed max-w-[62ch]">
                  Manage hospital branches, toggle specialty units on or off live, issue individual employee accounts, configure the 7-action role permission matrix, maintain master catalogs, and inspect immutable audit logs from one control plane.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#EAF0F5] flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5B6B7C]">
                <span>26 admin modules</span>
                <span aria-hidden="true">·</span>
                <span>Live department switching</span>
                <span aria-hidden="true">·</span>
                <span>Resettable staff credentials</span>
              </div>
            </article>

            <article className="bg-white border border-[#DCE4EC] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#5B6B7C]">02. Server-enforced security</p>
                <h3 className="mt-2 text-lg font-bold text-[#102A43]">Strict role boundaries on every request</h3>
                <p className="mt-2 text-sm text-[#4A5B6D] leading-relaxed">
                  Passwords use salted scrypt hashing. Session tokens stay strictly in memory, revoke on logout, and unauthorized calls return HTTP 403 before data leaves the server.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#EAF0F5] text-xs text-[#5B6B7C] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#167D89]" />
                <span>View · Create · Edit · Delete · Approve · Export · Manage</span>
              </div>
            </article>

            <article className="bg-white border border-[#DCE4EC] rounded-xl p-6">
              <p className="text-xs font-medium text-[#5B6B7C]">03. Master catalogs</p>
              <h3 className="mt-2 text-lg font-bold text-[#102A43]">Nine centrally managed directories</h3>
              <p className="mt-2 text-sm text-[#4A5B6D] leading-relaxed">
                Standardize lab tests, imaging modalities, medicines, services, ICD diagnoses, OT procedures, staff designations, suppliers, and ward bed rates once for the entire facility.
              </p>
            </article>

            <article className="bg-white border border-[#DCE4EC] rounded-xl p-6">
              <p className="text-xs font-medium text-[#5B6B7C]">04. Dynamic forms</p>
              <h3 className="mt-2 text-lg font-bold text-[#102A43]">Forms builder &amp; approval queues</h3>
              <p className="mt-2 text-sm text-[#4A5B6D] leading-relaxed">
                Configure pre-procedure consents, checklists, and specialty intake forms without code changes, routing submissions for supervisor review when required.
              </p>
            </article>

            <article className="bg-white border border-[#DCE4EC] rounded-xl p-6">
              <p className="text-xs font-medium text-[#5B6B7C]">05. Reporting &amp; export</p>
              <h3 className="mt-2 text-lg font-bold text-[#102A43]">Department analytics &amp; safe CSV exports</h3>
              <p className="mt-2 text-sm text-[#4A5B6D] leading-relaxed">
                Track revenue by department, appointment status, bed occupancy, and low-stock alerts with formula-escaped CSV exports scoped to each role.
              </p>
            </article>
          </div>
        </section>

        {/* Visual Operations Showcase */}
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-14 sm:pb-16">
          <div className="grid md:grid-cols-2 gap-6 items-stretch">
            <article className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden flex flex-col">
              <MediaFrame
                src={labImg}
                alt="Hospital diagnostic and pathology laboratory analyzers"
                aspectClass="aspect-[4/3]"
                fallbackTitle="Laboratory & Radiology Workflows"
              />
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-[#5B6B7C]">Diagnostics · Laboratory &amp; Radiology</p>
                  <h3 className="mt-1.5 text-lg font-bold text-[#102A43]">From doctor order to verified result and invoice</h3>
                  <p className="mt-2 text-sm text-[#4A5B6D] leading-relaxed">
                    Manage specimen collection, processing, rejections, result entry, verification, and approval. Approving a lab or imaging report alerts the ordering doctor immediately and posts the charge to billing.
                  </p>
                </div>
                <p className="mt-4 pt-3 border-t border-[#EAF0F5] text-xs text-[#5B6B7C]">
                  PACS/DICOM live viewer integration is optional and remains unconfigured until facility credentials are supplied.
                </p>
              </div>
            </article>

            <article className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden flex flex-col">
              <MediaFrame
                src={pharmacyImg}
                alt="Hospital nursing station and organized pharmacy dispensary"
                aspectClass="aspect-[4/3]"
                fallbackTitle="Pharmacy, Nursing & Inpatient Care"
              />
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-[#5B6B7C]">Patient care · Pharmacy, Nursing &amp; IPD</p>
                  <h3 className="mt-1.5 text-lg font-bold text-[#102A43]">Live bed maps, vitals logs, and stock-aware dispensing</h3>
                  <p className="mt-2 text-sm text-[#4A5B6D] leading-relaxed">
                    Dispensing a prescription automatically decrements medicine batch quantities, triggers low-stock alerts to procurement, and generates a pharmacy invoice. Discharging an inpatient releases the bed and notifies billing.
                  </p>
                </div>
                <p className="mt-4 pt-3 border-t border-[#EAF0F5] text-xs text-[#5B6B7C]">
                  Controlled medicines tracking and batch expiry sorting built into the pharmacy workspace.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* Connected Patient Journey */}
        <section id="workflow" className="bg-white border-y border-[#DCE4EC]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-16">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#167D89]">Connected workflow</p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#102A43]">
                  One patient record moves cleanly through every department
                </h2>
              </div>
              <button
                type="button"
                onClick={openHms}
                className="self-start md:self-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#167D89] hover:text-[#102A43] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try the live workflow
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-9 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {JOURNEY_STEPS.map((step) => (
                <div key={step.index} className="pt-4 border-t border-[#DCE4EC]">
                  <p className="font-mono text-xs font-semibold text-[#167D89] tabular-nums">{step.index}</p>
                  <h3 className="mt-2 text-base font-bold text-[#102A43]">{step.title}</h3>
                  <p className="mt-2 text-sm text-[#4A5B6D] leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive 29-Department Directory */}
        <section id="departments" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#167D89]">Department directory</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#102A43]">
                14 core units and 15 toggleable specialty dashboards
              </h2>
              <p className="mt-2 text-sm text-[#4A5B6D]">
                Super Admin can enable or disable specialty modules per hospital profile without code redeployment.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter departments by category"
              className="flex flex-wrap items-center gap-1 p-1 bg-[#E9EFF4] rounded-lg self-start lg:self-auto"
            >
              {CATEGORY_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={category === t.key}
                  onClick={() => setCategory(t.key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === t.key
                      ? 'bg-white text-[#102A43] shadow-xs'
                      : 'text-[#5B6B7C] hover:text-[#102A43]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredDepartments.map((dept) => (
              <button
                key={dept.code}
                type="button"
                onClick={openHms}
                className="text-left bg-white border border-[#DCE4EC] hover:border-[#167D89] rounded-xl p-4 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#5B6B7C]">
                  <span className="font-mono font-semibold text-[#102A43] tabular-nums">{dept.code}</span>
                  <span>
                    <span className="capitalize">{dept.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{dept.enabledDefault ? 'Active' : 'Toggleable'}</span>
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-bold text-[#102A43] group-hover:text-[#167D89] transition-colors">
                  {dept.name}
                </h3>
                <p className="mt-1 text-xs text-[#5B6B7C] leading-relaxed">{dept.scope}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Demo / Implementation Inquiry Form */}
        <section id="contact" className="bg-[#102A43] text-white">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-16 grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#9FE0D7]">Deployment &amp; onboarding</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight leading-snug">
                Request a tailored walkthrough for your facility
              </h2>
              <p className="mt-4 text-sm text-slate-300 leading-relaxed">
                Every clinic and hospital configures a different mix of departments, catalogs, and approval workflows. Share your facility type and our team will prepare the matching department configuration.
              </p>
              <div className="mt-8 pt-6 border-t border-white/15 space-y-2 text-xs text-slate-300">
                <p>Region: Rawalpindi &amp; Islamabad, Pakistan</p>
                <p>Optional integrations: WhatsApp MCP &amp; PACS/DICOM (configured on request)</p>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={openHms}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#102A43] bg-[#9FE0D7] hover:bg-white rounded-lg transition-colors cursor-pointer"
                >
                  Open Live HMS Sandbox
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white text-[#243447] rounded-xl p-6 sm:p-7">
              {submittedRef ? (
                <div className="py-8 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-[#159B78] mx-auto" />
                  <h3 className="text-lg font-bold text-[#102A43]">Walkthrough request received</h3>
                  <p className="text-sm text-[#4A5B6D] max-w-md mx-auto">
                    Reference <span className="font-mono font-semibold text-[#102A43]">{submittedRef}</span> logged for <strong>{facilityName}</strong> ({facilityType}, {city}). We will reach out to <strong>{email}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedRef(null);
                      setFacilityName('');
                      setContactName('');
                      setEmail('');
                      setPhone('');
                    }}
                    className="mt-2 px-4 py-2 text-xs font-semibold text-[#102A43] border border-[#DCE4EC] rounded-lg hover:bg-[#F5F7FA] cursor-pointer"
                  >
                    Submit another request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-[#102A43]">Hospital assessment form</h3>
                    <p className="text-xs text-[#5B6B7C] mt-0.5">All fields validated before submission.</p>
                  </div>

                  {formError && (
                    <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                      {formError}
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="text-xs font-medium text-[#243447]">Hospital or clinic name</span>
                      <input
                        type="text"
                        required
                        value={facilityName}
                        onChange={(e) => setFacilityName(e.target.value)}
                        placeholder="e.g. Margalla Medical Center"
                        className="mt-1 w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#167D89]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[#243447]">Contact person</span>
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Full name & role"
                        className="mt-1 w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#167D89]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[#243447]">Work email</span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@facility.pk"
                        className="mt-1 w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#167D89]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[#243447]">Phone / WhatsApp</span>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+92 300 0000000"
                        className="mt-1 w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#167D89]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[#243447]">Facility type</span>
                      <select
                        value={facilityType}
                        onChange={(e) => setFacilityType(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#167D89]"
                      >
                        <option>Multi-specialty hospital</option>
                        <option>Private hospital</option>
                        <option>Diagnostic &amp; pathology lab</option>
                        <option>Dental / Dermatology clinic</option>
                        <option>Maternity / Gynecology center</option>
                        <option>General clinic / Daycare center</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[#243447]">City</span>
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#167D89]"
                      >
                        <option>Islamabad</option>
                        <option>Rawalpindi</option>
                        <option>Other city</option>
                      </select>
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold text-white bg-[#167D89] hover:bg-[#11626C] rounded-lg transition-colors cursor-pointer"
                  >
                    Request Walkthrough
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-[#DCE4EC]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5B6B7C]">
          <div>
            <p className="text-sm font-bold text-[#102A43]">GENCARE</p>
            <p className="mt-0.5">Interconnected Hospital Management System · All rights reserved</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <button type="button" onClick={openHms} className="hover:text-[#102A43] cursor-pointer">HMS Platform</button>
            <button type="button" onClick={openHub} className="hover:text-[#102A43] cursor-pointer">Dashboards Guide</button>
            <button type="button" onClick={() => { pushUrlPath('/admin'); setPortalTarget('admin_login'); }} className="hover:text-[#102A43] cursor-pointer">Admin Sign In</button>
            <button type="button" onClick={() => { pushUrlPath('/doctor'); setPortalTarget('doctor_login'); }} className="hover:text-[#102A43] cursor-pointer">Doctor Sign In</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
