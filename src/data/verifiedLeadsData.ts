export const LEAD_SHEET_HEADERS: string[] = [
  'Lead ID',
  'Business Name',
  'Business Category',
  'Specialty',
  'Owner / Doctor / Administrator',
  'Designation',
  'City',
  'Area',
  'Full Address',
  'Phone',
  'WhatsApp',
  'Email',
  'Website',
  'Google Maps',
  'Facebook',
  'Instagram',
  'LinkedIn',
  'YouTube',
  'Other Social Accounts',
  'Business Description',
  'Departments Identified',
  'Verified Observations',
  'Potential Challenges',
  'Discovery Questions',
  'Recommended Modules',
  'Recommended Forms',
  'Existing Features Relevant to Business',
  'Proposed New Features',
  'Integration Requirements',
  'Product Development Priority',
  'Lead Priority',
  'Decision-Maker Contact',
  'Research Sources',
  'Verification Status',
  'Research Date',
  'Outreach Status',
  'Last Contact Date',
  'Next Follow-up Date',
  'Notes',
];

export const ROADMAP_SHEET_HEADERS: string[] = [
  'Feature ID',
  'Feature Name',
  'Department',
  'Target Business Type',
  'Problem Addressed',
  'Proposed Functionality',
  'Related Forms',
  'Required Fields',
  'User Roles',
  'Workflow Description',
  'Integration Requirements',
  'Current Development Status',
  'Complexity',
  'Priority',
  'Research Sources',
  'Client Demand',
  'Suggested Next Action',
];

export type RecommendationClassification =
  | 'Existing feature'
  | 'Existing feature requiring configuration'
  | 'Additional customization'
  | 'New development'
  | 'External integration required';

export const CLASSIFICATION_LABELS: RecommendationClassification[] = [
  'Existing feature',
  'Existing feature requiring configuration',
  'Additional customization',
  'New development',
  'External integration required',
];

export const EXISTING_PLATFORM_ARCHITECTURE = {
  headline: 'Centralized Super Admin & Connected Department Dashboards',
  usp: 'Separate dashboards for every department, connected through one complete system and centrally managed by one Super Admin.',
  summary:
    'Already-developed healthcare platform combining multiple dedicated department dashboards within one connected management environment—eliminating the need for disconnected departmental applications. Department dashboards are connected workspaces, not independent systems.',
  superAdminControls: [
    'All department dashboards',
    'Staff accounts and user access',
    'Department creation and configuration (where supported)',
    'User roles and permissions',
    'System-wide settings',
    'Administrative records and reports',
    'Department activity and operational monitoring',
    'Overall platform management',
  ],
  departmentDashboards: [
    'Doctor dashboard',
    'Reception dashboard',
    'Nursing dashboard',
    'Laboratory dashboard',
    'Pharmacy dashboard',
    'Billing and accounts dashboard',
    'Ward and patient care dashboard',
    'Hospital administration dashboard',
  ],
};

export interface ResearchedLead {
  leadId: string;
  businessName: string;
  businessCategory: string;
  specialty: string;
  decisionMaker: string;
  designation: string;
  city: 'Islamabad' | 'Rawalpindi';
  area: string;
  fullAddress: string;
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  googleMaps: string;
  facebook: string;
  instagram: string;
  linkedin: string;
  youtube: string;
  otherSocial: string;
  businessDescription: string;
  departmentsIdentified: string;
  verifiedObservations: string;
  potentialChallenges: string;
  discoveryQuestions: string;
  recommendedModules: string;
  recommendedForms: string;
  existingFeatures: string;
  proposedNewFeatures: string;
  integrationRequirements: string;
  devPriority: 'High' | 'Medium' | 'Low';
  leadPriority: 'High' | 'Medium' | 'Low';
  decisionMakerContact: string;
  researchSources: string;
  verificationStatus: string;
  researchDate: string;
  outreachStatus: string;
  notes: string;
  outreachDraft: string;
}

export const VERIFIED_PUBLIC_LEADS: ResearchedLead[] = [
  {
    leadId: 'ISB-001',
    businessName: 'Family Dental Associates (FDA)',
    businessCategory: 'Dental clinic',
    specialty: 'Orthodontics, Oral Surgery, Endodontics, Periodontics, Pediatric & Cosmetic Dentistry',
    decisionMaker: 'Dr. Afeef Umar Zia, Dr. Adnan Aslam, Dr. Adil Shahnawaz',
    designation: 'Listed Specialists (Owner to verify)',
    city: 'Islamabad',
    area: 'F-10 Markaz',
    fullAddress: 'Gul Plaza, F-10 Markaz, Islamabad',
    phone: '+92 312 3010000',
    whatsapp: '+92 312 3010000 (wa.me/923123010000)',
    email: 'contact@familydentalassociates.pk',
    website: 'https://familydentalassociates.pk/',
    googleMaps: '',
    facebook: 'Linked on site footer (URL to capture)',
    instagram: 'Linked on site footer (URL to capture)',
    linkedin: 'Linked on site footer (URL to capture)',
    youtube: 'Linked on site footer (URL to capture)',
    otherSocial: 'TikTok linked on site footer',
    businessDescription:
      'Multi-specialty dental practice offering orthodontics, implants, oral surgery, root canals, gum care, pediatric dentistry, and cosmetic dentistry.',
    departmentsIdentified:
      'Reception & Front Desk, Doctor/Consultation (Orthodontics, Oral & Maxillofacial Surgery, Endodontics, Periodontics, Pediatric Dentistry, Prosthodontics), Billing & Accounts, Administration',
    verifiedObservations:
      'Official website advertises multi-specialist care and routes bookings to phone/WhatsApp (+92 312 3010000) rather than a publicly visible connected booking portal. Hours: Mon–Fri 10:30–14:00 & 16:30–20:30, Sat 10:30–15:00.',
    potentialChallenges:
      'Coordinating chair availability across multiple visiting specialists, multi-visit braces/implant plans, and billing follow-ups via phone/WhatsApp alone may increase front-desk workload.',
    discoveryQuestions:
      'How do receptionists coordinate multiple specialist chair calendars, multi-stage treatment installments, and missed-appointment follow-ups today?',
    recommendedModules:
      'Centralized Super Admin dashboard (Existing feature); Reception dashboard (Existing feature); Doctor dashboard (Existing feature); Billing and accounts dashboard (Existing feature); Hospital administration dashboard (Existing feature); Connected patient records & follow-up workflows (Existing feature)',
    recommendedForms:
      'New Patient Dental Registration (Existing feature requiring configuration); Follow-Up & Recall Form (Existing feature requiring configuration); Multi-Stage Treatment Plan & Cost Estimate (Additional customization); Surgical Extraction/Implant Consent (Additional customization)',
    existingFeatures:
      'Existing feature: Separate Reception, Doctor, Billing & Accounts, and Administration dashboards managed by Centralized Super Admin; connected patient records, consultation history, staff permissions, live scheduling, and bilingual EN/UR workflows. Existing feature requiring configuration: Dental specialty service catalog, doctor/chair timings, and clinic fee schedules.',
    proposedNewFeatures:
      'Additional customization: Dental-specific surgical/implant consent and multi-stage treatment estimate forms. New development: Interactive dental odontogram/tooth chart and CBCT/X-ray series tagging.',
    integrationRequirements:
      'External integration required: WhatsApp MCP/API webhook for automated appointment & recall reminders (optional).',
    devPriority: 'High',
    leadPriority: 'High',
    decisionMakerContact: 'Via contact@familydentalassociates.pk / +92 312 3010000',
    researchSources: 'familydentalassociates.pk; whatclinic.com; Google Search',
    verificationStatus: 'Website, phone, WhatsApp & email verified publicly',
    researchDate: '2026-12-31',
    outreachStatus: 'Draft ready — not sent',
    notes: 'Strong fit — activate Reception, Doctor, Billing & Super Admin dashboards; optional dental chart customization.',
    outreachDraft:
      'Hello Family Dental Associates team,\n\nI visited familydentalassociates.pk and saw your multi-specialist team in F-10 Markaz offering orthodontics, oral surgery, pediatric, and restorative dentistry, with bookings currently routed through phone and WhatsApp.\n\nWe offer an already-developed, complete multi-department Clinic & Hospital Management Platform—not just a booking website—with separate dashboards for Reception, Doctors, Billing & Accounts, and Administration, all connected under one centralized Super Admin dashboard with role-based permissions and full activity oversight.\n\nFor FDA, we can enable only the relevant existing dashboards immediately with your clinic branding, and optionally customize dental-specific treatment plans, surgical consents, or a tooth chart to match how your specialists work. There are no setup charges, and an initial configuration can go live within 24 hours once your details are ready (scope permitting), with flexible weekly, monthly, or annual maintenance.\n\nWould you be open to a short 15-minute demo this week?',
  },
  {
    leadId: 'RWP-001',
    businessName: 'The Teeth Clinic & Aesthetics',
    businessCategory: 'Dental clinic',
    specialty: 'General Dentistry, Orthodontics, Dental Aesthetics',
    decisionMaker: '',
    designation: 'Owner / Lead Dentist (to verify)',
    city: 'Rawalpindi',
    area: 'Bahria Town Phase 4',
    fullAddress: 'Plaza # 34, Shop # 4, Civic Centre, Phase 4, Bahria Town, Rawalpindi',
    phone: '+92 318 5285007',
    whatsapp: '',
    email: 'teethclinicofficial@gmail.com',
    website: 'https://theteethclinic.com',
    googleMaps: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
    otherSocial: '',
    businessDescription: 'Private dental and aesthetic clinic serving Bahria Town Phase 4.',
    departmentsIdentified: 'Reception, General Dentistry, Orthodontics, Aesthetics, Billing & Accounts, Administration',
    verifiedObservations:
      'Official website, direct mobile number (+92 318 5285007), and email (teethclinicofficial@gmail.com) are publicly listed.',
    potentialChallenges:
      'Compact dental and aesthetic practices can lose repeat hygiene or cosmetic recall visits when scheduling, billing, and follow-ups are handled manually across separate tools.',
    discoveryQuestions:
      'Do you currently manage appointments, patient records, and billing in separate systems? Would tailored cosmetic consent and hygiene recall workflows help?',
    recommendedModules:
      'Centralized Super Admin dashboard (Existing feature); Reception dashboard (Existing feature); Doctor dashboard (Existing feature); Billing and accounts dashboard (Existing feature); Connected patient records & follow-up reminders (Existing feature)',
    recommendedForms:
      'New Patient Dental Intake (Existing feature requiring configuration); Follow-Up & Recall Form (Existing feature requiring configuration); Cosmetic Procedure Consent (Additional customization)',
    existingFeatures:
      'Existing feature: Separate Reception, Doctor, and Billing & Accounts dashboards managed centrally by Super Admin; connected patient profiles, consultation history, billing, permissions, and reporting. Existing feature requiring configuration: Dental & aesthetic service list, clinic timings, and fee structures.',
    proposedNewFeatures:
      'Additional customization: Cosmetic procedure consent form and before/after photo tagging.',
    integrationRequirements:
      'External integration required: WhatsApp reminder integration (optional).',
    devPriority: 'Medium',
    leadPriority: 'High',
    decisionMakerContact: 'Via teethclinicofficial@gmail.com / +92 318 5285007',
    researchSources: 'theteethclinic.com; Google Search',
    verificationStatus: 'Website, phone & email verified publicly; WhatsApp/socials to verify',
    researchDate: '2026-12-31',
    outreachStatus: 'Draft ready — not sent',
    notes: 'Compact Bahria Town clinic — enable core Reception/Doctor/Billing/Super Admin setup within 24 hours.',
    outreachDraft:
      'Hello The Teeth Clinic & Aesthetics team,\n\nI came across theteethclinic.com and noted your dental and aesthetic services in Civic Centre, Bahria Town Phase 4.\n\nWe provide an already-built, connected Clinic & Hospital Management Platform with separate role-based dashboards for Reception, Doctors, and Billing & Accounts—all overseen from one centralized Super Admin dashboard. For a focused dental and aesthetic clinic, you get the exact dashboards you need (without clutter) plus the option to add custom consent forms or recall workflows later.\n\nSetup carries no upfront fee and initial configuration can go live within 24 hours after receiving your clinic details, with flexible weekly, monthly, or annual maintenance.\n\nWould you like a brief 15-minute walkthrough?',
  },
  {
    leadId: 'ISB-002',
    businessName: 'Islamabad Specialists Clinic (ISC)',
    businessCategory: 'Medical and surgical specialist practices',
    specialty: 'Multi-specialty OPD (Dermatology & Aesthetics, Gynecology & Obstetrics, Senior Consultants)',
    decisionMaker: 'Prof. Dr. Asher Ahmed Mashhood (listed consultant)',
    designation: 'Consultant Dermatologist (Clinic owner/admin to verify)',
    city: 'Islamabad',
    area: 'F-8 Markaz',
    fullAddress: 'F-8 Markaz, Islamabad',
    phone: '0343-0000433',
    whatsapp: '',
    email: 'info@islamabadspecialistsclinic.com',
    website: 'https://islamabadspecialistsclinic.com',
    googleMaps: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
    otherSocial: '',
    businessDescription:
      'Multi-specialty consultant clinic housing senior physicians including dermatology, aesthetics, and gynecology.',
    departmentsIdentified:
      'Reception & Front Desk, Dermatology & Aesthetics OPD, Gynecology & Obstetrics OPD, Billing & Accounts, Administration',
    verifiedObservations:
      'Website lists multiple senior specialists with central booking phone (0343-0000433) and general email (info@islamabadspecialistsclinic.com).',
    potentialChallenges:
      'Multi-consultant OPDs often face shifting clinic timings, patient queue congestion, and fragmented records across specialties if reception and doctors lack one connected platform.',
    discoveryQuestions:
      'How do visiting consultants manage schedules and leave dates today, and do dermatology and gynecology require separate intake forms?',
    recommendedModules:
      'Centralized Super Admin dashboard (Existing feature); Reception dashboard (Existing feature); Doctor dashboard (Existing feature); Billing and accounts dashboard (Existing feature); Hospital administration dashboard (Existing feature); Role & department access permissions (Existing feature)',
    recommendedForms:
      'OPD Registration Form (Existing feature requiring configuration); Referral Form (Existing feature requiring configuration); Dermatology Assessment & Consent (Additional customization); Antenatal/Gynae Intake Form (Additional customization)',
    existingFeatures:
      'Existing feature: Connected multi-department platform with separate Reception, Doctor, Billing & Accounts, and Administration dashboards controlled by Centralized Super Admin; staff permissions, activity monitoring, scheduling, patient history, and administrative reporting. Existing feature requiring configuration: Department setup for Dermatology & Gynecology and consultant schedules.',
    proposedNewFeatures:
      'Additional customization: Specialty-specific dermatology and gynecology intake/consent templates. New development: Dynamic no-code form builder across departments (if admin self-authoring is needed) and dedicated waiting-room TV token screen.',
    integrationRequirements:
      'External integration required: WhatsApp notification/reminder gateway (optional).',
    devPriority: 'High',
    leadPriority: 'High',
    decisionMakerContact: 'Via info@islamabadspecialistsclinic.com / 0343-0000433',
    researchSources: 'islamabadspecialistsclinic.com; Google Search',
    verificationStatus: 'Website, phone & email verified publicly; socials to verify',
    researchDate: '2026-12-31',
    outreachStatus: 'Draft ready — not sent',
    notes: 'High-value multi-consultant OPD; activate full clinic department suite with specialty intake customization.',
    outreachDraft:
      'Hello Islamabad Specialists Clinic team,\n\nI saw islamabadspecialistsclinic.com and noticed you host senior specialists across dermatology, aesthetics, and gynecology in F-8 Markaz.\n\nOur platform follows one core architecture: separate dashboards for every department, connected through one complete system and centrally managed by one Super Admin. Instead of giving every staff member the same screen or using disconnected applications, Reception, Doctors, Billing & Accounts, and Administration each use a dedicated workspace governed under centralized user permissions and administrative oversight.\n\nInitial configuration uses your existing branding with no setup charges and can be ready within 24 hours once consultant details are shared (scope permitting), and we can customize dermatology or gynecology intake forms around your workflows. Flexible weekly, monthly, or annual maintenance options are available.\n\nCould we schedule a short 15-minute demo this week?',
  },
  {
    leadId: 'ISB-003',
    businessName: 'Medicsi Hospital / Clinics',
    businessCategory: 'Gynecology and maternity centers',
    specialty: 'Obstetrics, Gynecology, Infertility (ICSI), Diagnostics',
    decisionMaker: '',
    designation: 'Hospital Administration / Medical Director (to verify)',
    city: 'Islamabad',
    area: 'F-7 Markaz / Blue Area',
    fullAddress: 'Plot 13-Y, Bhitai Road, Jinnah Super Market, F-7 Markaz, Islamabad',
    phone: '(051) 111-111-128',
    whatsapp: '',
    email: 'feedback@medicsi.com',
    website: 'https://medicsi.com',
    googleMaps: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
    otherSocial: '',
    businessDescription:
      'Established obstetrics, gynecology, infertility (ICSI), and diagnostic facility with two Islamabad locations.',
    departmentsIdentified:
      'Reception, Obstetrics & Gynecology, Infertility/IVF-ICSI Unit, Nursing, Laboratory/Diagnostics, Pharmacy (verify), Billing & Accounts, Ward & Patient Care (verify inpatient scope), Administration',
    verifiedObservations:
      'Public site lists UAN (051) 111-111-128, feedback email feedback@medicsi.com, F-7 Markaz and Saudi-Pak Tower Blue Area locations.',
    potentialChallenges:
      'Longitudinal antenatal and fertility cycles generate high volumes of sensitive lab reports, coordinated nursing/doctor handoffs, and multi-branch privacy governance.',
    discoveryQuestions:
      'Are F-7 Markaz and Blue Area currently connected on one hospital platform across Reception, Doctors, Nursing, Lab, Billing, and Wards?',
    recommendedModules:
      'Centralized Super Admin dashboard (Existing feature); Reception, Doctor, Nursing, Laboratory, Billing & Accounts, Ward & Patient Care, and Hospital Administration dashboards (Existing feature); Role-based access & operational monitoring (Existing feature)',
    recommendedForms:
      'Patient Feedback & Complaint Form (Existing feature requiring configuration); Antenatal Visit Tracker (Additional customization); Confidential Fertility Cycle Consent & Intake (Additional customization)',
    existingFeatures:
      'Existing feature: Full connected hospital platform with separate dashboards for Reception, Doctors, Nursing, Laboratory, Pharmacy, Billing & Accounts, Ward & Patient Care, and Hospital Administration under Centralized Super Admin governance and access policies. Existing feature requiring configuration: Department permissions, branch labeling, and privacy access controls.',
    proposedNewFeatures:
      'Additional customization: Antenatal timeline sheet and confidential IVF/ICSI cycle tracking forms. New development: Unified multi-branch HQ analytics switcher (if separate branch ledgers are required).',
    integrationRequirements:
      'External integration required: Diagnostic analyzer/LIS bridge or legacy HMS sync (only if keeping an existing analyzer/system); WhatsApp alert gateway (optional).',
    devPriority: 'High',
    leadPriority: 'Medium',
    decisionMakerContact: 'Via feedback@medicsi.com / (051) 111-111-128',
    researchSources: 'medicsi.com; Google Search',
    verificationStatus: 'Website, phone & email verified publicly',
    researchDate: '2026-12-31',
    outreachStatus: 'Draft ready — not sent',
    notes: 'Two locations; confirm existing HMS scope before positioning full platform vs. department deployment.',
    outreachDraft:
      'Hello Medicsi team,\n\nI reviewed medicsi.com and noted your specialized obstetrics, gynecology, infertility, and diagnostic services across F-7 Markaz and Blue Area.\n\nWe provide an already-developed, connected Clinic & Hospital Management Platform with separate department dashboards—Reception, Doctors, Nursing, Laboratory, Pharmacy, Billing & Accounts, Ward & Patient Care, and Administration—all governed from a single Centralized Super Admin dashboard with strict role-based access policies and operational monitoring.\n\nFor specialized women’s health workflows, we can configure the relevant existing dashboards and add customized antenatal or fertility-cycle forms if needed, with no setup charges and flexible weekly, monthly, or annual maintenance.\n\nWould your operations team be open to a brief 15-minute call to explore how this could support or complement Medicsi’s current setup?',
  },
  {
    leadId: 'ISB-004',
    businessName: 'Omer Diagnostics & Specialist Clinics (ODC)',
    businessCategory: 'Diagnostic and pathology laboratories',
    specialty: 'Medical Laboratory, Diagnostic Services & Specialist Gynecology Consultations',
    decisionMaker: '',
    designation: 'Director / Lab Manager (to verify)',
    city: 'Islamabad',
    area: 'G-8 Markaz',
    fullAddress: '12-A, LG Floor, CBC Plaza, G-8 Markaz, Islamabad',
    phone: '(051) 2322222 / 0339-0655507',
    whatsapp: '',
    email: 'info@odc.com.pk',
    website: 'https://www.odc.com.pk',
    googleMaps: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
    otherSocial: '',
    businessDescription:
      'Combined diagnostic laboratory and specialist consultation clinic in G-8 Markaz.',
    departmentsIdentified:
      'Reception & Front Desk, Diagnostic Laboratory, Specialist Clinics (Gynecology), Billing & Accounts, Administration',
    verifiedObservations:
      'Public site lists phone lines (051) 2322222 and 0339-0655507, email info@odc.com.pk, and CBC Plaza G-8 Markaz address.',
    potentialChallenges:
      'Dual lab + specialist clinic operations need Reception, Laboratory, Doctor consultations, and Billing connected smoothly so reports flow directly to clinicians without manual re-entry.',
    discoveryQuestions:
      'Are your Laboratory workflows, specialist doctor consultations, and billing currently operating inside one connected system or separate tools?',
    recommendedModules:
      'Centralized Super Admin dashboard (Existing feature); Laboratory dashboard (Existing feature); Doctor dashboard (Existing feature); Reception dashboard (Existing feature); Billing and accounts dashboard (Existing feature); Hospital administration dashboard (Existing feature)',
    recommendedForms:
      'Clinic Booking & Registration Form (Existing feature); Lab Test Request & Report Entry (Existing feature requiring configuration); Sample Chain-of-Custody & Barcode Sticker Workflow (Additional customization)',
    existingFeatures:
      'Existing feature: Separate Laboratory, Reception, Doctor, Billing & Accounts, and Administration dashboards connected on one platform under Centralized Super Admin oversight—connecting lab workflows, specialist consultations, patient records, billing, and administrative reporting. Existing feature requiring configuration: ODC diagnostic test panels, fee schedules, and gynecology clinic timings.',
    proposedNewFeatures:
      'Additional customization: Sample barcode label layout and pathology sign-off fields matching ODC stationery.',
    integrationRequirements:
      'External integration required: Direct LIS/diagnostic analyzer machine feed (if automated result import is needed); WhatsApp notification gateway for report-ready alerts (optional).',
    devPriority: 'High',
    leadPriority: 'High',
    decisionMakerContact: 'Via info@odc.com.pk / 0339-0655507',
    researchSources: 'odc.com.pk; saniagynaeobs.com; Google Search',
    verificationStatus: 'Website, phones & email verified publicly',
    researchDate: '2026-12-31',
    outreachStatus: 'Draft ready — not sent',
    notes: 'Hybrid lab + clinic — ideal match for connected Laboratory + Doctor + Reception + Billing + Super Admin dashboards.',
    outreachDraft:
      'Hello Omer Diagnostics & Specialist Clinics team,\n\nI saw odc.com.pk and noticed you combine diagnostic laboratory testing with specialist consultations at CBC Plaza in G-8 Markaz.\n\nWe offer an already-developed, connected Clinic & Hospital Management Platform with separate dashboards for Laboratory, Reception, Doctors, Billing & Accounts, and Administration—all centrally managed by a Super Admin dashboard. Instead of disconnected lab and clinic software, your authorized teams work inside one connected system with role-based permissions and unified reporting.\n\nWe can configure your test panels and specialist schedules with no setup charges, going live within 24 hours once your details are confirmed (scope permitting), and add custom barcode formats or analyzer integrations if needed.\n\nWould you be available for a 15-minute demo this week?',
  },
  {
    leadId: 'RWP-002',
    businessName: 'Aesthetic Dentistry Centre',
    businessCategory: 'Dental clinic',
    specialty: 'Cosmetic & General Dentistry',
    decisionMaker: '',
    designation: 'Owner / Principal Dentist (to verify)',
    city: 'Rawalpindi',
    area: 'Bahria Town Phase 7',
    fullAddress: 'Bahria Town Phase 7, Rawalpindi',
    phone: '051-8749920 / 0324-5072197',
    whatsapp: '',
    email: '',
    website: 'https://aestheticdentistrycentre.com',
    googleMaps: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
    otherSocial: '',
    businessDescription: 'Private dental clinic offering cosmetic and general dental procedures.',
    departmentsIdentified: 'Reception, General Dentistry, Cosmetic Dentistry, Billing & Accounts, Administration',
    verifiedObservations:
      'Website and two phone numbers (051-8749920, 0324-5072197) publicly verified. No official email found in initial search.',
    potentialChallenges:
      'Patients browsing cosmetic treatments after clinic hours may drop off without streamlined intake, while manual quote and recall tracking can create missed follow-ups.',
    discoveryQuestions: 'Do you manage appointments, patient records, cosmetic treatment quotes, and billing inside one system today?',
    recommendedModules:
      'Centralized Super Admin dashboard (Existing feature); Reception dashboard (Existing feature); Doctor dashboard (Existing feature); Billing and accounts dashboard (Existing feature)',
    recommendedForms:
      'Dental Patient History Form (Existing feature requiring configuration); Cosmetic Consent & Quote Form (Additional customization)',
    existingFeatures:
      'Existing feature: Connected Reception, Doctor, Billing & Accounts, and Super Admin dashboards with patient records, scheduling, billing, and activity reporting. Existing feature requiring configuration: Cosmetic & general dental procedure list and clinic fees.',
    proposedNewFeatures:
      'Additional customization: Cosmetic quote & treatment-stage summary form.',
    integrationRequirements:
      'External integration required: WhatsApp reminder integration (optional).',
    devPriority: 'Medium',
    leadPriority: 'Medium',
    decisionMakerContact: 'Call 051-8749920 / 0324-5072197 (email not publicly verified)',
    researchSources: 'aestheticdentistrycentre.com; Google Search',
    verificationStatus: 'Website & phones verified; email & socials pending',
    researchDate: '2026-12-31',
    outreachStatus: 'Needs email/WhatsApp verification',
    notes: 'Phone contact only — verify WhatsApp & exact plaza address before outreach.',
    outreachDraft:
      'Hello Aesthetic Dentistry Centre team,\n\nI visited aestheticdentistrycentre.com and noticed your dental and cosmetic practice in Bahria Town Phase 7.\n\nWe offer an already-developed Clinic & Hospital Management Platform with separate dashboards for Reception, Doctors, and Billing & Accounts—centrally controlled by a Super Admin dashboard—so your whole practice runs in one connected system instead of scattered spreadsheets or messages.\n\nThere are no setup charges, initial setup can go live within 24 hours after onboarding details are shared, and custom cosmetic consent or quote forms can be added if needed.\n\nWould you like a short 15-minute demo?',
  },
  {
    leadId: 'RWP-003',
    businessName: 'Dental Land Aesthetic Center',
    businessCategory: 'Dermatology and aesthetic clinics',
    specialty: 'Combined Dental, Skin Care, Botox, Dermal Fillers & Laser Treatments',
    decisionMaker: '',
    designation: 'Clinic Owner / Lead Aesthetic Practitioner (to verify)',
    city: 'Rawalpindi',
    area: 'Shamsabad / Satellite Town',
    fullAddress: 'Shamsabad (near Satellite Town), Rawalpindi',
    phone: '0333-4855247',
    whatsapp: '',
    email: '',
    website: 'https://dentallands.com',
    googleMaps: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
    otherSocial: '',
    businessDescription: 'Dual-specialty clinic combining dental procedures and non-surgical skin/laser aesthetics.',
    departmentsIdentified: 'Reception, Dental Unit, Dermatology & Laser/Aesthetics Unit, Pharmacy/Consumables (verify), Billing & Accounts, Administration',
    verifiedObservations:
      'Public site lists dental, skin care, Botox, dermal fillers, and laser services with phone 0333-4855247.',
    potentialChallenges:
      'Running two distinct specialties (dental and laser/injectables) with multi-session packages requires clear department permissions, consent tracking, and consumable/stock oversight.',
    discoveryQuestions: 'Do dental and skin/laser teams share reception, and how are multi-session laser packages and consumable stocks tracked today?',
    recommendedModules:
      'Centralized Super Admin dashboard (Existing feature); Reception dashboard (Existing feature); Doctor dashboard (Existing feature); Pharmacy dashboard for aesthetic/dental consumables (Existing feature requiring configuration); Billing and accounts dashboard (Existing feature)',
    recommendedForms:
      'Patient Registration (Existing feature requiring configuration); Skin & Laser Assessment Form (Additional customization); Aesthetic Informed Consent (Additional customization); Multi-Session Package Counter (Additional customization)',
    existingFeatures:
      'Existing feature: Separate Reception, Doctor, Pharmacy, Billing & Accounts, and Administration dashboards governed by Centralized Super Admin—supporting role permissions, department separation, stock oversight, and connected records. Existing feature requiring configuration: Separate service catalogs for Dental vs. Skin/Laser and consumable stock categories.',
    proposedNewFeatures:
      'Additional customization: Multi-session laser/Botox package balance tracker and aesthetic consent templates.',
    integrationRequirements:
      'External integration required: WhatsApp reminder gateway (optional).',
    devPriority: 'Medium',
    leadPriority: 'Medium',
    decisionMakerContact: 'Call 0333-4855247 (email not publicly verified)',
    researchSources: 'dentallands.com; Google Search',
    verificationStatus: 'Website & phone verified; email & exact address pending',
    researchDate: '2026-12-31',
    outreachStatus: 'Needs email/WhatsApp verification',
    notes: 'Verify whether dual dental + laser teams share reception and whether they stock aesthetic consumables in-house.',
    outreachDraft:
      'Hello Dental Land Aesthetic Center team,\n\nI saw dentallands.com and noticed you run both dental and skin/laser aesthetic services in Shamsabad.\n\nWe provide an already-built, connected multi-department Clinic & Hospital Management Platform with separate dashboards for Reception, Doctors, Pharmacy/Stock, Billing & Accounts, and Administration under one Centralized Super Admin dashboard. You can cleanly separate dental and aesthetic permissions while managing patient records, billing, and follow-ups in one place—plus add custom laser consent or package-tracking forms.\n\nInitial configuration carries no setup charges and can be live within 24 hours after details are shared.\n\nWould you like to see a quick 15-minute demo?',
  },
  {
    leadId: 'ISB-005',
    businessName: 'Kulsum International Hospital (KIH)',
    businessCategory: 'Multi-specialty hospitals',
    specialty: 'Cardiology, Cardiac Surgery, Robotic Surgery, Emergency, Radiology, Pediatrics, Orthopedics',
    decisionMaker: '',
    designation: 'Hospital IT / Operations Director (to verify)',
    city: 'Islamabad',
    area: 'Blue Area',
    fullAddress: 'Kulsum Plaza, 2020 Blue Area, Jinnah Avenue, Islamabad',
    phone: '+92 51 8446666',
    whatsapp: '+92 312 5444621 (Home Care / WhatsApp support)',
    email: 'info@kih.com.pk (Patient: ped@kih.com.pk)',
    website: 'https://kih.com.pk',
    googleMaps: '',
    facebook: 'Via Linktree hub (kulsuminthospital)',
    instagram: 'Via Linktree hub (kulsuminthospital)',
    linkedin: 'Via Linktree hub (kulsuminthospital)',
    youtube: '',
    otherSocial: 'TikTok via Linktree hub',
    businessDescription:
      'Full-scale multi-specialty hospital with existing online appointment booking, patient portal, emergency/ambulance, and imaging.',
    departmentsIdentified:
      'Emergency, Ambulance, Cardiology, Robotic Surgery, Gastroenterology, Pulmonology, Orthopedics, Pediatrics, Ophthalmology, ENT, Radiology (MRI/CT/Ultrasound), Urology, Nephrology, Nursing, Laboratory, Pharmacy, Billing, Inpatient Wards, Administration',
    verifiedObservations:
      'Already operates an online booking page (kih.com.pk/patients/book-appointment), patient portal (kih.com.pk/patient-portal), and dedicated WhatsApp home-care coordination (+92 312 5444621).',
    potentialChallenges:
      'Already operates a mature hospital portal; any realistic engagement requires evaluating whether specific departments, home-care coordination, or custom bilingual workflows have gaps outside the core HMS.',
    discoveryQuestions:
      'Are there specialty clinics, home-care coordination workflows, or department dashboards outside the main HMS that need customized modules or companion tools?',
    recommendedModules:
      'Full multi-department hospital platform available (Existing feature: Super Admin, Doctor, Reception, Nursing, Laboratory, Pharmacy, Billing & Accounts, Ward & Patient Care, Administration) — position targeted dashboards or custom modules only where KIH has gaps',
    recommendedForms:
      'Patient Satisfaction & Complaint Form (Existing feature requiring configuration); Home Care Coordination Dispatch Form (Additional customization)',
    existingFeatures:
      'Existing feature: Complete connected multi-department hospital platform with separate Doctor, Reception, Nursing, Laboratory, Pharmacy, Billing & Accounts, Ward & Patient Care, and Administration dashboards under Centralized Super Admin governance.',
    proposedNewFeatures:
      'Additional customization: Home-care visit dispatch tracking and specialized clinic intake forms.',
    integrationRequirements:
      'External integration required: Existing HMS/HL7/FHIR API bridge if deployed alongside current enterprise software.',
    devPriority: 'Low',
    leadPriority: 'Low',
    decisionMakerContact: 'Via info@kih.com.pk / ped@kih.com.pk',
    researchSources: 'kih.com.pk; Linktree hub; Google Search',
    verificationStatus: 'Website, phone, WhatsApp, email & social hub verified publicly',
    researchDate: '2026-12-31',
    outreachStatus: 'Low priority — already has portal',
    notes: 'Enterprise benchmark — confirm any unserved specialty workflow or home-care need before pitching full replacement.',
    outreachDraft:
      'Hello Kulsum International Hospital operations team,\n\nI saw your patient portal and WhatsApp home-care coordination line on kih.com.pk. We develop a complete connected multi-department Clinic & Hospital Management Platform with separate dashboards for Doctors, Reception, Nursing, Lab, Pharmacy, Billing, Wards, and Administration under centralized Super Admin control.\n\nSince KIH already operates an established hospital portal, I am reaching out only in case any specialty department, home-care coordination workflow, or custom bilingual intake requirement needs a tailored, connected module alongside your current system.\n\nIf relevant, I would be happy to share a brief 10-minute overview.',
  },
  {
    leadId: 'ISB-006',
    businessName: 'Maroof International Hospital',
    businessCategory: 'Multi-specialty hospitals',
    specialty: '24/7 Emergency, Cardiology, Internal Medicine, Obs/Gynae, Pediatrics/NICU, ENT, Dental, Dermatology, Radiology',
    decisionMaker: '',
    designation: 'Administration / IT Lead (to verify)',
    city: 'Islamabad',
    area: 'F-10 Markaz',
    fullAddress: 'F-10 Markaz, Islamabad',
    phone: '+92 51 111-644-911',
    whatsapp: '',
    email: 'info@maroof.com.pk',
    website: 'https://maroof.com.pk',
    googleMaps: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
    otherSocial: '',
    businessDescription: 'Large multi-specialty hospital in F-10 Markaz with 24/7 emergency, cardiac, maternity/NICU, dental, dermatology, and imaging units.',
    departmentsIdentified:
      'Emergency (24/7), Cardiovascular, Internal Medicine, General Surgery, Obs/Gynae, Pediatrics & NICU, Orthopedics, ENT, Dermatology, Dental, Radiology, Nursing, Lab, Pharmacy, Billing, Wards, Administration',
    verifiedObservations: 'Public site lists UAN +92 51 111-644-911, info@maroof.com.pk, and F-10 Markaz location.',
    potentialChallenges: 'Large hospital likely maintains an enterprise HMS; realistic entry is assessing any standalone outpatient specialty units or department reporting gaps.',
    discoveryQuestions: 'Are all outpatient specialty departments (e.g., dental, dermatology, outreach) integrated cleanly into your main HMS and Super Admin reporting?',
    recommendedModules:
      'Full connected multi-department hospital suite available (Existing feature: Super Admin + all 8 department dashboards) — confirm whether targeted department dashboards or full evaluation fits best',
    recommendedForms:
      'Patient Feedback & Complaint Form (Existing feature requiring configuration); Custom Specialty Department Intake (Additional customization)',
    existingFeatures:
      'Existing feature: Complete multi-department hospital platform with separate Doctor, Reception, Nursing, Laboratory, Pharmacy, Billing & Accounts, Ward & Patient Care, and Hospital Administration dashboards controlled by Centralized Super Admin.',
    proposedNewFeatures:
      'Additional customization: Niche specialty clinic forms tailored to outpatient units. New development: Custom enterprise BI connectors if requested.',
    integrationRequirements:
      'External integration required: Existing HMS API bridge if operating alongside a legacy enterprise system.',
    devPriority: 'Low',
    leadPriority: 'Low',
    decisionMakerContact: 'Via info@maroof.com.pk / +92 51 111-644-911',
    researchSources: 'maroof.com.pk; Google Search',
    verificationStatus: 'Website, phone & email verified publicly',
    researchDate: '2026-12-31',
    outreachStatus: 'Low priority — enterprise hospital',
    notes: 'Focus primary outreach on independent clinics/labs first; keep Maroof as secondary enterprise opportunity.',
    outreachDraft:
      'Hello Maroof International Hospital team,\n\nI noticed your comprehensive multi-specialty departments in F-10 Markaz on maroof.com.pk. Our platform provides separate dashboards for every department—Doctors, Reception, Nursing, Laboratory, Pharmacy, Billing & Accounts, Ward & Patient Care, and Administration—connected through one complete system and centrally managed by one Super Admin.\n\nWhile larger hospitals often maintain an existing core HMS, we can evaluate where connected department dashboards, bilingual workflows, or custom specialty forms could simplify oversight and reduce reliance on disconnected tools—with no setup charges.\n\nIf your team ever evaluates platform upgrades or connected departmental modules, I would be glad to arrange a short overview.',
  },
  {
    leadId: 'RWP-004',
    businessName: 'Al-Shifa Trust Eye Hospital',
    businessCategory: 'Eye hospitals and clinics',
    specialty: 'Ophthalmology & Tertiary Eye Care',
    decisionMaker: '',
    designation: 'Hospital Administration / IT (to verify)',
    city: 'Rawalpindi',
    area: 'Jhelum Road',
    fullAddress: 'Jhelum Road, Rawalpindi (Satellite Clinic: 26-D, Jinnah Avenue, Blue Area, Islamabad)',
    phone: '+92-51-5487821-5 (Appt Desk Ext. 263)',
    whatsapp: '',
    email: 'donation@alshifaeye.org (Admin email to verify)',
    website: 'https://alshifaeye.org',
    googleMaps: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
    otherSocial: '',
    businessDescription: 'Major tertiary eye hospital in Rawalpindi with a satellite clinic in Blue Area, Islamabad.',
    departmentsIdentified: 'Ophthalmology OPD, Nursing, Pharmacy, Laboratory/Diagnostics, Emergency Eye Care (+92-335-1527300), Appointment Desk, Ward & Surgical Care, Satellite Clinic (Islamabad), Administration',
    verifiedObservations:
      'Public site lists Jhelum Road Rawalpindi main hospital, Blue Area satellite clinic, exchange +92-51-5487821-5 (Ext. 263), and emergency mobile +92-335-1527300.',
    potentialChallenges:
      'High outpatient volume and main-hospital/satellite coordination; listed public email is for donations, so an operations/IT contact must be verified first.',
    discoveryQuestions: 'Is there an administrative email for IT/operations, and do satellite clinics or outreach eye camps share unified operational reporting?',
    recommendedModules:
      'Full connected multi-department hospital platform available (Existing feature: Super Admin, Doctor, Reception, Nursing, Lab, Pharmacy, Billing, Ward, Administration) — verify satellite/outreach scope before pitching',
    recommendedForms:
      'Eye Camp Screening Intake (Additional customization); Ophthalmology Surgical Follow-Up Checklist (Additional customization)',
    existingFeatures:
      'Existing feature: Complete multi-department hospital management platform with separate department dashboards and Centralized Super Admin control over users, permissions, records, and hospital-wide reporting.',
    proposedNewFeatures:
      'New development: Specialized ophthalmology visual acuity/refraction charting and high-volume outreach eye-camp batch registration.',
    integrationRequirements:
      'External integration required: Institutional HMS/approvals check before any integration.',
    devPriority: 'Low',
    leadPriority: 'Low',
    decisionMakerContact: 'Verify admin contact via +92-51-5487821-5 (do NOT pitch donation email)',
    researchSources: 'alshifaeye.org; Google Search',
    verificationStatus: 'Website & phones verified; operations email pending (listed email is donation@)',
    researchDate: '2026-12-31',
    outreachStatus: 'Hold — verify non-donation contact',
    notes: 'Never send sales emails to donation@alshifaeye.org.',
    outreachDraft:
      'Note: Hold outreach until an official administrative/IT contact is obtained via the hospital exchange (+92-51-5487821-5). Do not send B2B product outreach to donation@alshifaeye.org.',
  },
];

export interface RoadmapSuggestion {
  featureId: string;
  featureName: string;
  department: string;
  targetBusinessType: string;
  problemAddressed: string;
  proposedFunctionality: string;
  relatedForms: string;
  requiredFields: string;
  userRoles: string;
  workflowDescription: string;
  integrationRequirements: string;
  status: RecommendationClassification;
  complexity: 'Low' | 'Medium' | 'High';
  priority: 'Essential' | 'Recommended' | 'Optional';
  researchSources: string;
  clientDemand: string;
  nextAction: string;
}

export const PRODUCT_ROADMAP_ITEMS: RoadmapSuggestion[] = [
  {
    featureId: 'CORE-001',
    featureName: 'Centralized Super Admin Control Center',
    department: 'Hospital Administration / Platform Governance',
    targetBusinessType: 'All clinics, diagnostic centers & hospitals',
    problemAddressed: 'Disconnected staff accounts, uncontrolled permissions, and lack of hospital-wide operational visibility',
    proposedFunctionality:
      'Central management of all department dashboards, staff accounts & user access, department creation and configuration (where supported), user roles & permissions, system-wide settings, administrative records & reports, and operational monitoring',
    relatedForms: 'Staff Account & Permission Setup, System Configuration Form',
    requiredFields: 'Department, user role, permissions matrix, access policies, facility branding',
    userRoles: 'Super Admin',
    workflowDescription: 'Super Admin configures departments & roles -> assigns authorized staff -> monitors connected activities & reports',
    integrationRequirements: 'None (built-in core platform)',
    status: 'Existing feature',
    complexity: 'Medium',
    priority: 'Essential',
    researchSources: 'Existing product architecture; all RWP & ISB leads',
    clientDemand: 'High',
    nextAction: 'Lead every demo and pitch with Centralized Super Admin governance',
  },
  {
    featureId: 'CORE-002',
    featureName: 'Separate Connected Department Dashboards (8 Suites)',
    department: 'Doctor, Reception, Nursing, Laboratory, Pharmacy, Billing, Ward & Patient Care, Administration',
    targetBusinessType: 'Multi-specialty clinics, labs, maternity centers & hospitals',
    problemAddressed: 'Generic single-screen software slowing down specialized hospital departments and fragmenting patient data',
    proposedFunctionality:
      'Dedicated, connected dashboards tailored to each department—Doctor, Reception, Nursing, Laboratory, Pharmacy, Billing & Accounts, Ward & Patient Care, and Hospital Administration—sharing authorized patient & workflow data',
    relatedForms: 'Department Registration, Consultation, Nursing Care, Lab Order/Report, Dispensing, Invoice, Admission/Discharge',
    requiredFields: 'Department ID, patient MRN, authorized role scope, workflow status, timestamps',
    userRoles: 'Doctor, Receptionist, Nurse, Lab Staff, Pharmacist, Billing Officer, Ward Staff, Hospital Admin, Super Admin',
    workflowDescription: 'Reception registers -> Doctor consults -> Lab/Pharmacy/Nursing/Ward act -> Billing invoices -> Super Admin monitors',
    integrationRequirements: 'None (built-in connected architecture)',
    status: 'Existing feature',
    complexity: 'High',
    priority: 'Essential',
    researchSources: 'Existing product architecture; ISC F-8, ODC G-8, Medicsi F-7, KIH, Maroof',
    clientDemand: 'High',
    nextAction: 'Activate only the departments relevant to each client during onboarding',
  },
  {
    featureId: 'CONF-001',
    featureName: 'Specialty Service Catalog, Schedules & Fee Configuration',
    department: 'Reception, Doctor & Billing',
    targetBusinessType: 'Dental, dermatology, gynecology & diagnostic facilities',
    problemAddressed: 'Every clinic and lab uses distinct consultant shifts, test panels, fee schedules, and branding',
    proposedFunctionality:
      'Configure facility branding, active department list, consultant shifts/leaves, diagnostic test panels, and billing tariff items using existing settings',
    relatedForms: 'Clinic Profile Setup, Schedule Rules, Fee Tariff Table',
    requiredFields: 'Clinic logo/name, active departments, consultant hours, service/test fees',
    userRoles: 'Super Admin, Hospital Administrator',
    workflowDescription: 'Onboarding team collects clinic details -> configures existing settings -> goes live within 24 hours (scope permitting)',
    integrationRequirements: 'None',
    status: 'Existing feature requiring configuration',
    complexity: 'Low',
    priority: 'Essential',
    researchSources: 'FDA F-10, Teeth Clinic Phase 4, ODC G-8, ISC F-8',
    clientDemand: 'High',
    nextAction: 'Use standardized onboarding checklist per business category',
  },
  {
    featureId: 'CUST-001',
    featureName: 'Specialty Intake, Consent & Package Tracking Forms',
    department: 'Dermatology, Gynecology, Dental & Aesthetics',
    targetBusinessType: 'Dental, aesthetic, laser & maternity clinics',
    problemAddressed: 'Standard hospital forms omit specialty fields like laser session counts, cosmetic consents, or IVF/antenatal cycles',
    proposedFunctionality:
      'Add tailored forms and consent sheets (Cosmetic/Surgical Consent, Antenatal Tracker, Laser Multi-Session Log, Home-Care Dispatch) plugged into existing department dashboards',
    relatedForms: 'Implant/Surgical Consent, Aesthetic Consent, Antenatal Tracker, Laser Package Counter',
    requiredFields: 'Procedure type, session #, consent signature/timestamp, clinical checklist fields',
    userRoles: 'Doctor, Reception, Super Admin',
    workflowDescription: 'Patient/staff completes specialty form -> saves inside connected patient record -> accessible to authorized department',
    integrationRequirements: 'None',
    status: 'Additional customization',
    complexity: 'Medium',
    priority: 'Recommended',
    researchSources: 'FDA F-10, ISC F-8, Dental Land Shamsabad, Medicsi F-7',
    clientDemand: 'High',
    nextAction: 'Scope exact custom fields during discovery calls before customizing',
  },
  {
    featureId: 'DEV-001',
    featureName: 'Dental Odontogram & Dynamic Self-Serve Form Builder',
    department: 'Dentistry / Hospital Administration',
    targetBusinessType: 'Multi-specialist dental clinics & multi-department hospitals',
    problemAddressed: 'Specialized visual tooth-charting and admin self-authoring of custom forms without engineering assistance',
    proposedFunctionality:
      'Interactive tooth-level odontogram linked to multi-stage treatment plans, plus an admin-facing JSON form builder for creating department forms dynamically',
    relatedForms: 'Odontogram Chart, Multi-Stage Treatment Plan, Form Builder Schema',
    requiredFields: 'Tooth/quadrant, procedure stage, installment amount, dynamic field definitions',
    userRoles: 'Dentist/Doctor, Billing, Super Admin',
    workflowDescription: 'Dentist charts tooth stages -> billing tracks installments; Super Admin designs new department form templates',
    integrationRequirements: 'None (optional X-ray viewer later)',
    status: 'New development',
    complexity: 'High',
    priority: 'Recommended',
    researchSources: 'FDA F-10, The Teeth Clinic Phase 4, Aesthetic Dentistry Phase 7, ISC F-8',
    clientDemand: 'High (3 of 10 leads are dental clinics)',
    nextAction: 'Validate odontogram layout during first dental clinic demo before building',
  },
  {
    featureId: 'INT-001',
    featureName: 'WhatsApp Gateway, LIS Analyzers & Legacy HMS Bridges',
    department: 'Patient Relations, Laboratory & IT',
    targetBusinessType: 'Clinics wanting automated reminders, labs with analyzers, enterprise hospitals',
    problemAddressed: 'External third-party communication channels, automated pathology analyzers, and existing legacy hospital systems',
    proposedFunctionality:
      'Connect verified WhatsApp API/MCP webhooks for reminders, LIS/analyzer interfaces for automatic result ingestion, or HL7/FHIR API bridges for enterprise hospitals',
    relatedForms: 'Integration Credential Config, Consent Checkbox, Delivery Log View',
    requiredFields: 'Provider endpoint, API token, consent flag, analyzer protocol mapping',
    userRoles: 'Super Admin, IT / Lab Admin',
    workflowDescription: 'Platform event -> checks consent/policy -> dispatches or receives via verified external API -> logs delivery outcome',
    integrationRequirements: 'External WhatsApp MCP/API, LIS analyzer protocol, or legacy HMS API credentials',
    status: 'External integration required',
    complexity: 'High',
    priority: 'Optional',
    researchSources: 'FDA F-10, ODC G-8, Medicsi F-7, KIH, Maroof',
    clientDemand: 'Medium–High',
    nextAction: 'Confirm third-party hardware/API availability with each client during discovery',
  },
];

export function leadToRow(lead: ResearchedLead): string[] {
  return [
    lead.leadId,
    lead.businessName,
    lead.businessCategory,
    lead.specialty,
    lead.decisionMaker,
    lead.designation,
    lead.city,
    lead.area,
    lead.fullAddress,
    lead.phone,
    lead.whatsapp,
    lead.email,
    lead.website,
    lead.googleMaps,
    lead.facebook,
    lead.instagram,
    lead.linkedin,
    lead.youtube,
    lead.otherSocial,
    lead.businessDescription,
    lead.departmentsIdentified,
    lead.verifiedObservations,
    lead.potentialChallenges,
    lead.discoveryQuestions,
    lead.recommendedModules,
    lead.recommendedForms,
    lead.existingFeatures,
    lead.proposedNewFeatures,
    lead.integrationRequirements,
    lead.devPriority,
    lead.leadPriority,
    lead.decisionMakerContact,
    lead.researchSources,
    lead.verificationStatus,
    lead.researchDate,
    lead.outreachStatus,
    '',
    '',
    lead.notes,
  ];
}

export function roadmapToRow(item: RoadmapSuggestion): string[] {
  return [
    item.featureId,
    item.featureName,
    item.department,
    item.targetBusinessType,
    item.problemAddressed,
    item.proposedFunctionality,
    item.relatedForms,
    item.requiredFields,
    item.userRoles,
    item.workflowDescription,
    item.integrationRequirements,
    item.status,
    item.complexity,
    item.priority,
    item.researchSources,
    item.clientDemand,
    item.nextAction,
  ];
}
