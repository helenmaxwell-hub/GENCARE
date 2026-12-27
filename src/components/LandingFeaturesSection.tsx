import { useMemo, useState } from 'react';
import { getTranslations } from '../lib/i18n';
import type { Language } from '../types';

type FeatureCategory = 'all' | 'patients' | 'session' | 'operations';

interface FeatureItem {
  number: string;
  category: Exclude<FeatureCategory, 'all'>;
  categoryEn: string;
  categoryUr: string;
  titleEn: string;
  titleUr: string;
  descEn: string;
  descUr: string;
  wide?: boolean;
}

const LIVE_FEATURES: FeatureItem[] = [
  {
    number: '01',
    category: 'patients',
    categoryEn: 'For patients · Live',
    categoryUr: 'مریضوں کے لیے · دستیاب',
    titleEn: 'Account-free booking with live slot holds',
    titleUr: 'بغیر اکاؤنٹ آن لائن بکنگ اور لائیو سلاٹس',
    descEn:
      'Patients book directly with clinical geneticists in under two minutes with zero passwords. Selecting a slot places a 5-minute hold and prevents double bookings across doctor hours, leave dates, and clinic holidays.',
    descUr:
      'مریض بغیر کسی پاس ورڈ یا اکاؤنٹ کے صرف دو منٹ میں ماہرِ جینیات کے ساتھ وقت بک کر سکتے ہیں۔ وقت منتخب کرتے ہی پانچ منٹ کا عارضی ہولڈ لگ جاتا ہے تاکہ ڈبل بکنگ نہ ہو۔',
    wide: true,
  },
  {
    number: '02',
    category: 'patients',
    categoryEn: 'For patients · Live',
    categoryUr: 'مریضوں کے لیے · دستیاب',
    titleEn: 'Private reference & link visit management',
    titleUr: 'محفوظ ریفرنس نمبر اور لنک سے ملاقات کا انتظام',
    descEn:
      'Check booking status, add pre-visit notes, attach medical reports, request rescheduling, or cancel anytime using your unique reference number and private access token.',
    descUr:
      'اپنے منفرد ریفرنس نمبر اور محفوظ ٹوکن کے ذریعے کسی بھی وقت ملاقات کی صورتحال دیکھیں، اضافی رپورٹس اپلوڈ کریں یا وقت تبدیل کرنے کی درخواست دیں۔',
  },
  {
    number: '03',
    category: 'session',
    categoryEn: 'During consultations · Live',
    categoryUr: 'مشاورت کے دوران · دستیاب',
    titleEn: 'Family pedigree builder with SVG export',
    titleUr: 'خاندانی شجرہ نسب ساز اور SVG ایکسپورٹ',
    descEn:
      'Document multi-generation inheritance, affected relatives, carrier statuses, and consanguinity clearly during the visit, then print or export clean clinical SVG diagrams.',
    descUr:
      'مشاورت کے دوران متعدد نسلوں کا خاندانی شجرہ نسب، متاثرہ افراد اور کیریئر کیفیت واضح طور پر درج کریں اور کلینیکل SVG شکل میں ڈاؤن لوڈ یا پرنٹ کریں۔',
  },
  {
    number: '04',
    category: 'session',
    categoryEn: 'During consultations · Live',
    categoryUr: 'مشاورت کے دوران · دستیاب',
    titleEn: 'Confidential genetic report vault',
    titleUr: 'محفوظ جینیاتی رپورٹ والٹ',
    descEn:
      'Upload PDF, PNG, JPEG, or WEBP lab reports up to 10 MB. Files remain strictly private and accessible only to authorized clinic staff or the matching patient reference link.',
    descUr:
      '۱۰ ایم بی تک کی PDF یا تصویری لیب رپورٹس محفوظ طریقے سے اپلوڈ کریں۔ تمام فائلیں صرف مجاز کلینک اسٹاف یا متعلقہ مریض کے محفوظ لنک کے لیے کھلتی ہیں۔',
  },
  {
    number: '05',
    category: 'session',
    categoryEn: 'During consultations · Live',
    categoryUr: 'مشاورت کے دوران · دستیاب',
    titleEn: 'Structured consultation notes & follow-ups',
    titleUr: 'منظم طبی مشاورت نوٹس اور فالو اپ',
    descEn:
      'Draft and finalize clinical consultation summaries, manage priority follow-up tasks, and prepare plain-language bilingual care instructions for families.',
    descUr:
      'مشاورت کے خلاصے محفوظ کریں، اہم فالو اپ ٹاسک ٹریک کریں اور خاندانوں کے لیے سادہ اردو اور انگریزی ہدایات تیار کریں۔',
    wide: true,
  },
  {
    number: '06',
    category: 'patients',
    categoryEn: 'Accessibility · Live',
    categoryUr: 'زبان اور رسائی · دستیاب',
    titleEn: 'Full English & RTL Urdu interface',
    titleUr: 'مکمل انگریزی اور اردو (RTL) سہولت',
    descEn:
      'Switch effortlessly between English and right-to-left Urdu across public booking, visit management, clinic services, and staff workspaces.',
    descUr:
      'بکنگ، ملاقات کے انتظام اور کلینک ورک اسپیس میں کسی بھی وقت آسانی سے انگریزی اور دائیں سے بائیں اردو کے درمیان تبدیل کریں۔',
  },
  {
    number: '07',
    category: 'operations',
    categoryEn: 'Clinic operations · Live',
    categoryUr: 'کلینک انتظام · دستیاب',
    titleEn: 'Separate Super Admin & Doctor portals',
    titleUr: 'سپر ایڈمن اور ڈاکٹر کے علیحدہ محفوظ پورٹلز',
    descEn:
      'Role-based access keeps doctor profiles, schedules, leave dates, fees, booking rules, and patient records isolated to authorized clinic personnel.',
    descUr:
      'مخصوص کردار پر مبنی رسائی ڈاکٹرز کے شیڈول، چھٹیوں، فیس، بکنگ قواعد اور مریضوں کے ریکارڈ کو صرف مجاز اسٹاف تک محدود رکھتی ہے۔',
  },
  {
    number: '08',
    category: 'operations',
    categoryEn: 'Clinic operations · Live',
    categoryUr: 'کلینک انتظام · دستیاب',
    titleEn: 'WhatsApp MCP templates, delivery logs & audit trail',
    titleUr: 'واٹس ایپ MCP ٹیمپلیٹس، لاگز اور آڈٹ ٹریل',
    descEn:
      'Configure non-sensitive bilingual WhatsApp reminder templates, monitor honest delivery status and retry failures, and inspect a complete clinic activity audit log.',
    descUr:
      'غیر حساس دو لسانی واٹس ایپ پیغامات ترتیب دیں، ترسیل کا مکمل حال اور ناکام پیغامات کا ری ٹرائی دیکھیں اور کلینک کی سرگرمیوں کا آڈٹ ریکارڈ محفوظ رکھیں۔',
    wide: true,
  },
];

const COMING_SOON_FEATURES = [
  {
    number: '01',
    titleEn: 'Direct genomic lab partner integrations',
    titleUr: 'جینیاتی لیبارٹریز کے ساتھ براہِ راست انضمام',
    descEn:
      'Automated intake of karyotype, microarray, and exome sequencing reports from accredited diagnostic laboratories directly into the clinic report vault.',
    descUr:
      'مستند لیبارٹریز سے کیریو ٹائپ، مائیکرو ارے اور ایکزوم سیکوئنسنگ رپورٹس کو براہِ راست محفوظ کلینک والٹ میں وصول کرنے کی سہولت۔',
    scopeEn: 'Lab connectivity',
    scopeUr: 'لیب رابطہ',
  },
  {
    number: '02',
    titleEn: 'Encrypted telegenetics video consultations',
    titleUr: 'محفوظ آن لائن ویڈیو جینیاتی مشاورت',
    descEn:
      'Browser-based video appointments built for remote families across Pakistan, linked directly with the consultation note, pedigree, and follow-up checklist.',
    descUr:
      'پاکستان بھر کے دور دراز علاقوں میں موجود خاندانوں کے لیے براؤزر پر مبنی محفوظ ویڈیو ملاقاتیں جو براہِ راست مشاورت اور شجرہ نسب سے منسلک ہوں گی۔',
    scopeEn: 'Remote care',
    scopeUr: 'آن لائن نگہداشت',
  },
  {
    number: '03',
    titleEn: 'Bilingual pre-visit education & prep guides',
    titleUr: 'مشاورت سے پہلے دو لسانی رہنمائی اور تیاری کے گائیڈز',
    descEn:
      'Condition-specific Urdu and English preparation checklists and consent explainers shared ahead of each visit so families arrive informed and calm.',
    descUr:
      'ہر ملاقات سے پہلے اردو اور انگریزی میں سادہ رہنمائی اور رضامندی کے وضاحتی نوٹس تاکہ خاندان مکمل تیاری کے ساتھ تشریف لائیں۔',
    scopeEn: 'Patient guidance',
    scopeUr: 'مریض کی رہنمائی',
  },
];

export function LandingFeaturesSection({
  lang,
  onBookClick,
}: {
  lang: Language;
  onBookClick: () => void;
}) {
  const t = getTranslations(lang);
  const [filter, setFilter] = useState<FeatureCategory>('all');

  const visibleFeatures = useMemo(() => {
    if (filter === 'all') return LIVE_FEATURES;
    return LIVE_FEATURES.filter((item) => item.category === filter);
  }, [filter]);

  const tabs: { id: FeatureCategory; label: string }[] = [
    { id: 'all', label: t.landing.filterAll },
    { id: 'patients', label: t.landing.filterPatients },
    { id: 'session', label: t.landing.filterSession },
    { id: 'operations', label: t.landing.filterOperations },
  ];

  return (
    <>
      {/* Complete Live Features Showcase */}
      <section id="features" className="bg-[#F5F7FA] border-b border-[#DCE4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 lg:py-20 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-wide text-[#167D89]">
                {t.landing.featuresEyebrow}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#102A43] tracking-tight text-balance">
                {t.landing.featuresTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#5B6B7C] leading-relaxed">
                {t.landing.featuresSubhead}
              </p>
            </div>

            {/* Interactive Category Filter Control */}
            <div
              role="tablist"
              aria-label={t.landing.featuresEyebrow}
              className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#DCE4EC] rounded-lg w-fit shrink-0"
            >
              {tabs.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#102A43] text-white'
                        : 'text-[#5B6B7C] hover:text-[#102A43] hover:bg-[#EAF5F4]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clear Role Distinction: What Is the Public Website vs. Staff Tool */}
          <div className="grid md:grid-cols-3 gap-6 border-y border-[#DCE4EC] py-6">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#167D89]">
                {lang === 'ur' ? 'عوامی ویب سائٹ · لاگ ان کے بغیر' : 'Public Website · No Login'}
              </p>
              <h3 className="text-sm font-semibold text-[#102A43]">
                {lang === 'ur' ? 'مریضوں اور خاندانوں کے لیے' : 'For patients & families'}
              </h3>
              <p className="text-xs text-[#5B6B7C] leading-relaxed">
                {lang === 'ur'
                  ? 'خدمات دیکھیں، وقت بک کریں، لیب رپورٹ منسلک کریں اور اپنے ریفرنس لنک سے ملاقات منظم کریں۔'
                  : 'Browse services, book live slots, attach prior reports, and manage visits with a private reference link.'}
              </p>
            </div>
            <div className="space-y-1.5 md:border-s md:border-[#DCE4EC] md:ps-6">
              <p className="text-xs font-semibold text-[#167D89]">
                {lang === 'ur' ? 'ڈاکٹر پورٹل · /doctor' : 'Doctor Portal · /doctor'}
              </p>
              <h3 className="text-sm font-semibold text-[#102A43]">
                {lang === 'ur' ? 'کلینیکل جینیٹسسٹس اور کونسلرز کے لیے' : 'For geneticists & counselors'}
              </h3>
              <p className="text-xs text-[#5B6B7C] leading-relaxed">
                {lang === 'ur'
                  ? 'ملاقاتیں دیکھیں، خاندانی شجرہ نسب بنائیں، رپورٹس کا جائزہ لیں اور مشاورت کے نوٹس و فالو اپ محفوظ کریں۔'
                  : 'Review assigned visits, build pedigrees, inspect private lab reports, record consultations, and track follow-ups.'}
              </p>
            </div>
            <div className="space-y-1.5 md:border-s md:border-[#DCE4EC] md:ps-6">
              <p className="text-xs font-semibold text-[#167D89]">
                {lang === 'ur' ? 'سپر ایڈمن پورٹل · /admin' : 'Super Admin Portal · /admin'}
              </p>
              <h3 className="text-sm font-semibold text-[#102A43]">
                {lang === 'ur' ? 'کلینک کے انتظامی سربراہ کے لیے' : 'For clinic administrators'}
              </h3>
              <p className="text-xs text-[#5B6B7C] leading-relaxed">
                {lang === 'ur'
                  ? 'ڈاکٹرز کے اکاؤنٹس، بکنگ قواعد، واٹس ایپ MCP ٹیمپلیٹس، ڈیلیوری لاگز اور سیکیورٹی آڈٹ ٹریل منظم کریں۔'
                  : 'Manage doctor accounts, booking policies, WhatsApp MCP templates, delivery logs, and full audit history.'}
              </p>
            </div>
          </div>

          {/* Highlighted In-Session Capability: Spotting Unusual Patterns */}
          <div className="bg-[#102A43] text-white rounded-2xl p-6 sm:p-8 lg:p-10 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-medium text-[#9FE0D7] tracking-wide">
                {t.landing.unusualEyebrow}
              </p>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight leading-snug text-balance">
                {t.landing.unusualTitle}
              </h3>
              <p className="text-sm text-white/85 leading-relaxed max-w-2xl">
                {t.landing.unusualDesc}
              </p>
              <p className="text-xs text-white/65 pt-1">
                {t.landing.unusualNote}
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col gap-3 border-t lg:border-t-0 lg:border-s border-white/15 pt-5 lg:pt-0 lg:ps-8 text-xs text-white/90">
              <div className="pb-2.5 border-b border-white/10">
                <p className="font-semibold text-white">
                  {lang === 'ur' ? 'شجرہ نسب اور موروثی نمونے' : 'Pedigree & inheritance cues'}
                </p>
                <p className="text-white/70 mt-0.5">
                  {lang === 'ur'
                    ? 'متعدد نسلوں میں مشترک علامات کا فوری جائزہ'
                    : 'Multi-generation patterns surfaced cleanly in session'}
                </p>
              </div>
              <div className="pb-2.5 border-b border-white/10">
                <p className="font-semibold text-white">
                  {lang === 'ur' ? 'نامکمل دستاویزات کی نشاندہی' : 'Missing report flags'}
                </p>
                <p className="text-white/70 mt-0.5">
                  {lang === 'ur'
                    ? 'مشاورت سے پہلے سابقہ لیب رپورٹس کی موجودگی چیک کریں'
                    : 'Spot absent prior tests before the consultation begins'}
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onBookClick}
                  className="text-xs font-semibold text-[#9FE0D7] hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
                >
                  {lang === 'ur' ? 'ماہرِ جینیات کے ساتھ ملاقات بک کریں →' : 'Book a specialist evaluation →'}
                </button>
              </div>
            </div>
          </div>

          {/* Asymmetric Bento Grid of All Live Features */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleFeatures.map((feat) => (
              <article
                key={feat.number}
                className={`bg-white border border-[#DCE4EC] rounded-xl p-6 flex flex-col justify-between gap-4 hover:border-[#167D89] transition-colors ${
                  filter === 'all' && feat.wide ? 'lg:col-span-2' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-4 text-xs text-[#5B6B7C]">
                    <span className="font-mono font-semibold text-[#167D89] tabular-nums">
                      {feat.number}.
                    </span>
                    <span>{lang === 'ur' ? feat.categoryUr : feat.categoryEn}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-semibold text-[#102A43] leading-snug">
                    {lang === 'ur' ? feat.titleUr : feat.titleEn}
                  </h3>
                  <p className="text-sm text-[#5B6B7C] leading-relaxed">
                    {lang === 'ur' ? feat.descUr : feat.descEn}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Three Planned / Coming Soon Features */}
      <section id="coming-soon" className="bg-white border-b border-[#DCE4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wide text-[#5B6B7C]">
              {t.landing.comingEyebrow}
            </p>
            <h2 className="text-2xl font-bold text-[#102A43] tracking-tight text-balance">
              {t.landing.comingTitle}
            </h2>
            <p className="text-sm text-[#5B6B7C] leading-relaxed">
              {t.landing.comingSubhead}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 border-t border-[#DCE4EC] pt-8">
            {COMING_SOON_FEATURES.map((item) => (
              <div
                key={item.number}
                className="flex flex-col justify-between gap-4 pb-6 md:pb-0 md:pe-6 border-b md:border-b-0 md:border-e last:border-0 border-[#DCE4EC]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-[#5B6B7C]">
                    <span className="font-mono font-semibold text-[#102A43] tabular-nums">
                      {item.number}.
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t.landing.plannedLabel}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#102A43] leading-snug">
                    {lang === 'ur' ? item.titleUr : item.titleEn}
                  </h3>
                  <p className="text-sm text-[#5B6B7C] leading-relaxed">
                    {lang === 'ur' ? item.descUr : item.descEn}
                  </p>
                </div>
                <p className="text-xs font-medium text-[#167D89]">
                  {lang === 'ur' ? item.scopeUr : item.scopeEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
