import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CreditCard,
  FlaskConical,
  Globe,
  HeartPulse,
  LayoutGrid,
  Lock,
  Pill,
  Search,
  Shield,
  Stethoscope,
  UserCheck,
  BedDouble,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getTranslations } from '../lib/i18n';
import {
  DASHBOARD_GUIDES,
  HUB_USP,
  type DashboardCategory,
  type DashboardGuideItem,
} from '../data/dashboardsGuide';
import type { NavRoute } from '../types';
import { BrandMark } from './BrandMark';

const DASHBOARD_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  super_admin: Shield,
  doctor: Stethoscope,
  reception: UserCheck,
  nursing: HeartPulse,
  laboratory: FlaskConical,
  pharmacy: Pill,
  billing: CreditCard,
  ward: BedDouble,
  administration: Building2,
};

export function DashboardsHubPage({
  embedded = false,
  onNavigateInApp,
}: {
  embedded?: boolean;
  onNavigateInApp?: (route: NavRoute) => void;
}) {
  const { lang, setLang, setPortalTarget, staffSession } = useAuth();
  const t = getTranslations(lang);
  const [category, setCategory] = useState<'all' | DashboardCategory>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('super_admin');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DASHBOARD_GUIDES.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.nameEn.toLowerCase().includes(q) ||
        item.nameUr.toLowerCase().includes(q) ||
        item.roleEn.toLowerCase().includes(q) ||
        item.shortDescEn.toLowerCase().includes(q) ||
        item.tasksEn.some((tItem) => tItem.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const activeItem: DashboardGuideItem =
    filtered.find((i) => i.id === selectedId) || filtered[0] || DASHBOARD_GUIDES[0];
  const ActiveIcon = DASHBOARD_ICONS[activeItem.id] || LayoutGrid;

  const isDoctorOnly = staffSession?.role === 'doctor';
  const canOpenDirectly = (item: DashboardGuideItem) => {
    if (!staffSession) return false;
    if (staffSession.role === 'super_admin') return item.availableInAppNow;
    return item.id === 'doctor';
  };

  const handleOpenDashboard = (item: DashboardGuideItem) => {
    if (staffSession && onNavigateInApp && canOpenDirectly(item)) {
      onNavigateInApp(item.inAppRoute);
      return;
    }
    setPortalTarget(item.accessTarget);
  };

  const content = (
    <div className="space-y-8">
      {/* USP Hero Banner */}
      <section className="bg-[#102A43] text-white rounded-2xl p-6 sm:p-8 lg:p-10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <p className="text-xs font-medium text-[#9FE0D7]">
              {lang === 'ur' ? 'تمام ڈیش بورڈز ایک ہی صفحے پر' : 'All Dashboards · Single-Page Guide & Hub'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-balance">
              {lang === 'ur'
                ? 'ہر شعبے کا ڈیش بورڈ آسان انداز میں سمجھیں اور استعمال کریں'
                : 'Understand and reach every department dashboard from one page'}
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">
              “{lang === 'ur' ? HUB_USP.ur : HUB_USP.en}”
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPortalTarget('hms')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#102A43] bg-[#9FE0D7] rounded-lg hover:bg-white transition-colors cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5" />
              {lang === 'ur' ? 'مکمل HMS کھولیں' : 'Open HMS Platform'}
            </button>
            {!staffSession && (
              <>
                <button
                  type="button"
                  onClick={() => setPortalTarget('admin_login')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-white/15 border border-white/25 rounded-lg hover:bg-white/25 transition-colors cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" />
                  {t.landing.adminPortal}
                </button>
                <button
                  type="button"
                  onClick={() => setPortalTarget('doctor_login')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-white/15 border border-white/25 rounded-lg hover:bg-white/25 transition-colors cursor-pointer"
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  {t.landing.doctorPortal}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Simple 3-Step Connected Flow */}
        <div className="grid md:grid-cols-3 gap-4 pt-5 border-t border-white/15 text-xs">
          <div className="space-y-1">
            <p className="font-mono font-semibold text-[#9FE0D7]">01</p>
            <p className="font-semibold text-white">
              {lang === 'ur' ? 'استقبالیہ اور رجسٹریشن' : 'Reception & Front Desk'}
            </p>
            <p className="text-white/75 leading-relaxed">
              {lang === 'ur'
                ? 'مریض کی بنیادی معلومات اور ملاقات کا وقت ایک ہی منسلک سسٹم میں درج ہوتا ہے۔'
                : 'Patient registration and bookings enter the same connected platform used by the whole hospital.'}
            </p>
          </div>
          <div className="space-y-1 md:border-s md:border-white/15 md:ps-4">
            <p className="font-mono font-semibold text-[#9FE0D7]">02</p>
            <p className="font-semibold text-white">
              {lang === 'ur' ? 'طبی اور تشخیصی شعبے' : 'Clinical & Support Departments'}
            </p>
            <p className="text-white/75 leading-relaxed">
              {lang === 'ur'
                ? 'ڈاکٹر، نرسنگ، لیبارٹری، فارمیسی اور وارڈ اپنے متعلقہ ڈیش بورڈ سے کام مکمل کرتے ہیں۔'
                : 'Doctor, Nursing, Laboratory, Pharmacy, and Ward teams each work in their dedicated dashboard.'}
            </p>
          </div>
          <div className="space-y-1 md:border-s md:border-white/15 md:ps-4">
            <p className="font-mono font-semibold text-[#9FE0D7]">03</p>
            <p className="font-semibold text-white">
              {lang === 'ur' ? 'بلنگ اور مرکزی سپر ایڈمن نگرانی' : 'Billing & Super Admin Control'}
            </p>
            <p className="text-white/75 leading-relaxed">
              {lang === 'ur'
                ? 'اکاؤنٹس، رپورٹس، اسٹاف رسائی اور تمام شعبہ جاتی سرگرمیوں کا انتظام ایک سپر ایڈمن کے پاس رہتا ہے۔'
                : 'Billing summaries, staff permissions, and overall monitoring stay centrally governed by one Super Admin.'}
            </p>
          </div>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={lang === 'ur' ? 'ڈیش بورڈ کی اقسام' : 'Dashboard categories'}
          className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#DCE4EC] rounded-lg w-fit"
        >
          {(
            [
              { id: 'all', labelEn: 'All (9)', labelUr: 'تمام (9)' },
              { id: 'central', labelEn: 'Central Control', labelUr: 'مرکزی کنٹرول' },
              { id: 'clinical', labelEn: 'Clinical Care', labelUr: 'طبی نگہداشت' },
              { id: 'operations', labelEn: 'Operations & Accounts', labelUr: 'آپریشنز اور اکاؤنٹس' },
            ] as const
          ).map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#102A43] text-white'
                    : 'text-[#5B6B7C] hover:text-[#102A43] hover:bg-[#EAF5F4]'
                }`}
              >
                {lang === 'ur' ? tab.labelUr : tab.labelEn}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#5B6B7C] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'ur' ? 'ڈیش بورڈ یا ذمہ داری تلاش کریں...' : 'Search dashboard or task...'}
            className="w-full ps-9 pe-3 py-2 text-xs bg-white border border-[#DCE4EC] rounded-lg focus:border-[#167D89] outline-none"
          />
        </div>
      </div>

      {/* Single-Page Split Guide: Selector Grid + Easy-to-Learn Detail Panel */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: All Dashboards Grid */}
        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const Icon = DASHBOARD_ICONS[item.id] || LayoutGrid;
            const isSelected = activeItem.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`text-start p-5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#EAF5F4] border-[#167D89]'
                    : 'bg-white border-[#DCE4EC] hover:border-[#167D89]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[#167D89] shrink-0" />
                      <span className="font-mono text-xs text-[#5B6B7C] tabular-nums">
                        {item.number}.
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-[#167D89]">
                      {item.category === 'central'
                        ? lang === 'ur'
                          ? 'مرکزی'
                          : 'Central'
                        : item.category === 'clinical'
                          ? lang === 'ur'
                            ? 'طبی'
                            : 'Clinical'
                          : lang === 'ur'
                            ? 'آپریشنز'
                            : 'Operations'}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-[#102A43] leading-snug">
                    {lang === 'ur' ? item.nameUr : item.nameEn}
                  </h2>
                  <p className="text-xs text-[#5B6B7C] leading-relaxed">
                    {lang === 'ur' ? item.shortDescUr : item.shortDescEn}
                  </p>
                </div>
                <p className="text-[11px] font-medium text-[#102A43] pt-2 border-t border-[#DCE4EC]/80">
                  {lang === 'ur' ? item.roleUr : item.roleEn}
                </p>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="sm:col-span-2 bg-white border border-[#DCE4EC] rounded-xl p-8 text-center text-sm text-[#5B6B7C]">
              {lang === 'ur'
                ? 'اس تلاش کے مطابق کوئی ڈیش بورڈ نہیں ملا۔'
                : 'No dashboards match your search.'}
            </div>
          )}
        </div>

        {/* Right: Selected Dashboard Quick-Learn Guide (Always Visible on Same Page) */}
        <aside className="lg:col-span-5 bg-white border border-[#DCE4EC] rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
          <div className="flex items-start gap-3 border-b border-[#DCE4EC] pb-4">
            <div className="w-10 h-10 rounded-xl bg-[#EAF5F4] border border-[#BBDCD8] flex items-center justify-center shrink-0">
              <ActiveIcon className="w-5 h-5 text-[#167D89]" />
            </div>
            <div>
              <p className="font-mono text-xs text-[#167D89]">
                {activeItem.number} · {lang === 'ur' ? 'آسان رہنمائی' : 'Quick-Learn Guide'}
              </p>
              <h3 className="text-lg font-bold text-[#102A43]">
                {lang === 'ur' ? activeItem.nameUr : activeItem.nameEn}
              </h3>
              <p className="text-xs text-[#5B6B7C] mt-0.5">
                {lang === 'ur' ? activeItem.roleUr : activeItem.roleEn}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-[#102A43]">
              {lang === 'ur' ? 'یہاں آپ کیا کر سکتے ہیں' : 'What you can do here'}
            </h4>
            <ul className="space-y-2 text-xs text-[#243447] leading-relaxed">
              {(lang === 'ur' ? activeItem.tasksUr : activeItem.tasksEn).map((task) => (
                <li key={task} className="flex items-start gap-2">
                  <span className="text-[#167D89] font-bold mt-px">•</span>
                  <span>{task}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F5F7FA] border border-[#DCE4EC] text-xs space-y-1">
            <p className="font-semibold text-[#102A43]">
              {lang === 'ur' ? 'باقی سسٹم کے ساتھ رابطہ' : 'How it connects to the platform'}
            </p>
            <p className="text-[#5B6B7C] leading-relaxed">
              {lang === 'ur' ? activeItem.connectsUr : activeItem.connectsEn}
            </p>
          </div>

          <div className="pt-1 space-y-2.5">
            <button
              type="button"
              onClick={() => handleOpenDashboard(activeItem)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] transition-colors cursor-pointer"
            >
              {staffSession && canOpenDirectly(activeItem) ? (
                <>
                  <span>{lang === 'ur' ? activeItem.inAppLabelUr : activeItem.inAppLabelEn}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {activeItem.accessTarget === 'doctor_login'
                      ? t.landing.doctorPortal
                      : t.landing.adminPortal}
                  </span>
                </>
              )}
            </button>

            <p className="text-[11px] text-[#5B6B7C] leading-relaxed text-center">
              {staffSession
                ? isDoctorOnly && activeItem.id !== 'doctor'
                  ? lang === 'ur'
                    ? 'یہ شعبہ سپر ایڈمن کے زیرِ انتظام ہے۔'
                    : 'Managed centrally under Super Admin access permissions.'
                  : activeItem.availableInAppNow
                    ? lang === 'ur'
                      ? 'آپ کا اکاؤنٹ اس ورک اسپیس کو براہِ راست کھول سکتا ہے۔'
                      : 'Your current session can open this workspace directly.'
                    : lang === 'ur'
                      ? 'یہ شعبہ جاتی ڈیش بورڈ سپر ایڈمن ترتیبات کے ذریعے ترتیب دیا جاتا ہے۔'
                      : 'Department workspace visibility and staff roles are managed in Super Admin settings.'
                : lang === 'ur'
                  ? 'یہ الگ آزاد سسٹم نہیں ہیں—تمام ڈیش بورڈز ایک ہی پلیٹ فارم سے جڑے ہوئے ہیں۔ لاگ ان صرف مجاز اسٹاف کے لیے ہے۔'
                  : 'These are connected workspaces within one platform, not separate systems. Sign-in is for authorized staff only.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#243447] flex flex-col">
      {/* Standalone Public Top Header matching Home Page */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-sm border-b border-[#DCE4EC] px-4 sm:px-8 flex items-center justify-between gap-4">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setPortalTarget('public');
          }}
          className="flex items-center gap-2.5 shrink-0"
        >
          <BrandMark variant="navy" size="sm" />
          <span className="font-bold text-[#102A43] tracking-tight text-base">{t.brand}</span>
        </a>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPortalTarget('public')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#EAF5F4] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
            <span>{lang === 'ur' ? 'ہوم پیج' : 'Home'}</span>
          </button>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#102A43] border border-[#DCE4EC] bg-white rounded-lg hover:bg-[#EAF5F4] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[#167D89]" />
            {t.common.language}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-10">{content}</main>
    </div>
  );
}
