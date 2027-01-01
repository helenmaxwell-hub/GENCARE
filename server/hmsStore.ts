import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  HmsDepartment,
  HmsPermissionAction,
  HmsPublicUser,
  HmsRole,
  HmsStore,
  HmsUser,
} from './hmsTypes.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const HMS_STORE_PATH = path.join(DATA_DIR, 'hms_store.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const ALL_ACTIONS: HmsPermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'export',
  'manage',
];

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function stripPassword(user: HmsUser): HmsPublicUser {
  const { passwordSalt: _s, passwordHash: _h, ...safe } = user;
  return safe;
}

export function nextId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

export function addHmsAudit(
  store: HmsStore,
  actor: { id: string; fullName: string; roleKey: string },
  action: string,
  resource: string,
  resourceId: string,
  summary: string
): void {
  store.auditLogs.unshift({
    id: nextId('aud'),
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleKey,
    action,
    resource,
    resourceId,
    summary: summary.slice(0, 400),
    timestamp: new Date().toISOString(),
  });
  if (store.auditLogs.length > 600) {
    store.auditLogs = store.auditLogs.slice(0, 600);
  }
}

export function pushHmsNotification(
  store: HmsStore,
  targetDepartmentId: string,
  title: string,
  message: string,
  severity: 'info' | 'warning' | 'urgent' = 'info'
): void {
  store.notifications.unshift({
    id: nextId('ntf'),
    targetDepartmentId,
    title: title.slice(0, 140),
    message: message.slice(0, 400),
    severity,
    createdAt: new Date().toISOString(),
    readBy: [],
  });
  if (store.notifications.length > 300) {
    store.notifications = store.notifications.slice(0, 300);
  }
}

function buildDepartments(now: string): HmsDepartment[] {
  const mk = (
    id: string,
    code: string,
    name: string,
    category: HmsDepartment['category'],
    enabled: boolean,
    headName: string,
    description: string,
    location: string
  ): HmsDepartment => ({ id, code, name, category, enabled, headName, description, location, updatedAt: now });

  return [
    mk('super_admin', 'ADM', 'Super Administration', 'core', true, 'Hospital Director', 'Centralized platform governance, roles, catalogs, and hospital oversight.', 'Admin Block · L3'),
    mk('reception', 'RCP', 'Reception & Front Desk', 'core', true, 'Sana Malik', 'Patient registration, scheduling, walk-ins, check-in, tokens, and waiting queue.', 'Main Lobby · GF'),
    mk('doctor', 'DOC', 'Doctors & OPD', 'clinical', true, 'Dr. Ayesha Tariq', 'Outpatient consultations, diagnoses, prescriptions, lab & radiology orders.', 'OPD Wing · L1'),
    mk('nursing', 'NUR', 'Nursing & Patient Care', 'clinical', true, 'Nurse Sara Bibi', 'Assessments, vitals, nursing notes, care plans, medication & shift handover.', 'All Wards'),
    mk('laboratory', 'LAB', 'Laboratory & Pathology', 'diagnostic', true, 'Dr. Tariq Mehmood', 'Diagnostic test catalog, sample tracking, processing, verification & approval.', 'Diagnostics · L1'),
    mk('radiology', 'RAD', 'Radiology & Imaging', 'diagnostic', true, 'Dr. Kamran Siddiqui', 'X-ray, Ultrasound, CT, MRI, ECG, Echo workflows & reporting archive.', 'Imaging Wing · GF'),
    mk('pharmacy', 'PHM', 'Pharmacy & Medications', 'support', true, 'Ali Raza, PharmD', 'Medicine catalog, prescriptions, batch/expiry stock, dispensing & controlled drugs.', 'Ground Floor'),
    mk('emergency', 'EMR', 'Emergency Department', 'clinical', true, 'Dr. Usman Farooq', '24/7 triage, acute care, stabilization, transfers & admissions.', 'ER Entrance · GF'),
    mk('ipd', 'IPD', 'IPD & Wards', 'clinical', true, 'Dr. Nadia Hussain', 'Admissions, ward & bed allocation, doctor rounds & discharge summaries.', 'Inpatient Tower'),
    mk('ot', 'OTR', 'Operation Theatre', 'clinical', true, 'Dr. Bilal Ahmed', 'Surgical scheduling, consent, safety checklist, anesthesia & recovery notes.', 'Surgical Wing · L2'),
    mk('billing', 'FIN', 'Billing & Finance', 'support', true, 'Farhan Iqbal', 'Departmental invoices, receipts, payments, balances, discounts & refunds.', 'Accounts · GF'),
    mk('inventory', 'INV', 'Inventory & Procurement', 'support', true, 'Zainab Noor', 'Medical/surgical supplies, equipment maintenance, suppliers & purchase orders.', 'Stores · B1'),
    mk('hr', 'HRM', 'Human Resources', 'support', true, 'Hira Khan', 'Employee profiles, attendance, shifts, leaves & payroll management.', 'Admin Block · L2'),
    mk('medical_records', 'MRD', 'Medical Records (MRD)', 'support', true, 'Salman Haider', 'Centralized longitudinal clinical history, reports archive & record requests.', 'Admin Block · L1'),
    // Toggleable specialty departments (Super Admin can enable/disable live)
    mk('cardiology', 'CRD', 'Cardiology', 'specialty', true, 'Dr. Imran Qureshi', 'Cardiac consultations, ECG/Echo follow-ups & procedures.', 'Specialty Wing · L2'),
    mk('gynecology', 'GYN', 'Gynecology & Maternity', 'specialty', true, 'Dr. Saima Tariq', 'Antenatal tracking, pregnancy follow-ups & maternity care.', 'Women Care · L2'),
    mk('pediatrics', 'PED', 'Pediatrics', 'specialty', true, 'Dr. Amna Waqas', 'Child consultations, growth records & vaccinations.', 'Child Health · L1'),
    mk('dental', 'DEN', 'Dental Clinic', 'specialty', true, 'Dr. Afeef Zia', 'Dental charts, treatment plans, procedures & recalls.', 'OPD Wing · Annex'),
    mk('physiotherapy', 'PHY', 'Physiotherapy & Rehab', 'specialty', false, 'Unassigned', 'Assessments, therapy plans, sessions & progress notes.', 'Rehab Center'),
    mk('icu', 'ICU', 'Intensive Care Unit', 'specialty', true, 'Dr. Hassan Raza', 'Critical-care patient monitoring, observations & treatment notes.', 'Tower · L3'),
    mk('blood_bank', 'BLD', 'Blood Bank', 'specialty', false, 'Unassigned', 'Donor registry, blood inventory, cross-matching & transfusion logs.', 'Diagnostics · B1'),
    mk('dialysis', 'DLY', 'Dialysis Unit', 'specialty', false, 'Unassigned', 'Dialysis scheduling, session documentation & reports.', 'Tower · L1'),
    mk('dermatology', 'DRM', 'Dermatology & Aesthetics', 'specialty', false, 'Unassigned', 'Skin consultations, procedures & treatment plans.', 'OPD Wing · L2'),
    mk('ophthalmology', 'OPH', 'Ophthalmology', 'specialty', false, 'Unassigned', 'Eye examinations, procedures & post-op follow-ups.', 'OPD Wing · L2'),
    mk('ent', 'ENT', 'ENT', 'specialty', false, 'Unassigned', 'Ear, nose & throat consultations and procedures.', 'OPD Wing · L1'),
    mk('oncology', 'ONC', 'Oncology', 'specialty', false, 'Unassigned', 'Cancer-care coordination, therapy plans & follow-ups.', 'Specialty Wing · L3'),
    mk('nutrition', 'NUT', 'Clinical Nutrition', 'specialty', false, 'Unassigned', 'Dietary assessments, nutrition plans & progress.', 'OPD Wing · L1'),
    mk('ambulance', 'AMB', 'Ambulance & Dispatch', 'specialty', false, 'Unassigned', 'Ambulance requests, dispatch, fleet records & trip logs.', 'ER Bay'),
    mk('cssd', 'CSS', 'CSSD Sterilization', 'specialty', false, 'Unassigned', 'Sterilization requests, instrument tracking & issue records.', 'Surgical Wing · B1'),
  ];
}

function buildRoles(): HmsRole[] {
  const full = (): HmsPermissionAction[] => [...ALL_ACTIONS];
  const rwe: HmsPermissionAction[] = ['view', 'create', 'edit'];
  const rw: HmsPermissionAction[] = ['view', 'create'];
  const ro: HmsPermissionAction[] = ['view'];
  const rwea: HmsPermissionAction[] = ['view', 'create', 'edit', 'approve', 'export'];

  return [
    {
      key: 'super_admin',
      label: 'Super Admin',
      description: 'Highest administrative authority across the entire connected hospital platform.',
      defaultDepartmentId: 'super_admin',
      system: true,
      permissions: { '*': full() },
    },
    {
      key: 'reception',
      label: 'Reception Staff',
      description: 'Patient registration, scheduling, walk-ins, check-ins, tokens, and waiting queue.',
      defaultDepartmentId: 'reception',
      system: true,
      permissions: {
        dashboard: ro,
        patients: rwe,
        appointments: rwe,
        reception: rwea,
        billing: rw,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'doctor',
      label: 'Doctor / Consultant',
      description: 'Assigned consultations, diagnoses, prescriptions, lab & radiology orders, and referrals.',
      defaultDepartmentId: 'doctor',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        appointments: rwe,
        doctor: rwea,
        consultations: rwea,
        prescriptions: rwea,
        lab_orders: rw,
        radiology_orders: rw,
        medical_records: ro,
        specialty: rwe,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'nursing',
      label: 'Nursing Staff',
      description: 'Vitals, nursing assessments, care plans, medication administration & shift handovers.',
      defaultDepartmentId: 'nursing',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        nursing: rwe,
        ipd: ro,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'laboratory',
      label: 'Laboratory Staff',
      description: 'Lab test catalog, sample collection/tracking, processing, result verification & approval.',
      defaultDepartmentId: 'laboratory',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        laboratory: rwea,
        lab_orders: rwea,
        inventory: rw,
        billing: rw,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'radiology',
      label: 'Radiology Staff',
      description: 'Imaging catalog, procedure queues, radiologist reporting, verification & approval.',
      defaultDepartmentId: 'radiology',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        radiology: rwea,
        radiology_orders: rwea,
        billing: rw,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'pharmacy',
      label: 'Pharmacy Staff',
      description: 'Medicine catalog, prescriptions dispensing, batches, expiry & controlled stock.',
      defaultDepartmentId: 'pharmacy',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        pharmacy: rwea,
        prescriptions: ['view', 'edit', 'approve'],
        inventory: rwe,
        billing: rw,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'emergency',
      label: 'Emergency Staff',
      description: 'Emergency triage, acute treatment, vitals, transfers & admission requests.',
      defaultDepartmentId: 'emergency',
      system: true,
      permissions: {
        dashboard: ro,
        patients: rwe,
        emergency: rwea,
        lab_orders: rw,
        radiology_orders: rw,
        nursing: rw,
        ipd: rw,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'ipd',
      label: 'IPD & Ward Coordinator',
      description: 'Inpatient admissions, ward/bed management, transfers & discharge summaries.',
      defaultDepartmentId: 'ipd',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        ipd: rwea,
        nursing: ro,
        billing: ro,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'ot',
      label: 'OT Manager',
      description: 'Operation theatre rooms, surgery scheduling, checklists & surgical documentation.',
      defaultDepartmentId: 'ot',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        ot: rwea,
        inventory: rw,
        billing: rw,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'billing',
      label: 'Billing & Finance Staff',
      description: 'Departmental invoices, receipts, payments, balances, discounts & refunds.',
      defaultDepartmentId: 'billing',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        billing: [...rwea, 'manage'],
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'inventory',
      label: 'Inventory & Procurement Officer',
      description: 'Medical/surgical supplies, equipment, suppliers, POs & stock receiving.',
      defaultDepartmentId: 'inventory',
      system: true,
      permissions: {
        dashboard: ro,
        inventory: rwea,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'hr',
      label: 'HR Manager',
      description: 'Employees, attendance, shifts, leave approvals & payroll.',
      defaultDepartmentId: 'hr',
      system: true,
      permissions: {
        dashboard: ro,
        hr: rwea,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
    {
      key: 'medical_records',
      label: 'Medical Records Officer',
      description: 'Centralized clinical history, reports archive, uploads & record requests.',
      defaultDepartmentId: 'medical_records',
      system: true,
      permissions: {
        dashboard: ro,
        patients: ro,
        medical_records: rwea,
        complaints: rwe,
        notifications: ro,
        reports: ['view', 'export'],
      },
    },
  ];
}

function mkUser(
  id: string,
  username: string,
  email: string,
  fullName: string,
  roleKey: string,
  departmentId: string,
  designation: string,
  phone: string,
  rawPassword: string,
  now: string
): HmsUser {
  const { salt, hash } = hashPassword(rawPassword);
  return {
    id,
    username,
    email,
    fullName,
    roleKey,
    departmentId,
    designation,
    phone,
    passwordSalt: salt,
    passwordHash: hash,
    active: true,
    mfaEnabled: false,
    mustChangePassword: false,
    lastLoginAt: '',
    createdAt: now,
    updatedAt: now,
  };
}

function createInitialHmsStore(): HmsStore {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  return {
    hospitalProfile: {
      name: 'GENCARE Multi-Specialty Hospital',
      logoUrl: '/gencare-logo.svg',
      phone: '+92 51 844 6100',
      email: 'admin@gencare-hms.pk',
      address: 'Blue Area Medical District, Islamabad, Pakistan',
      city: 'Islamabad',
      country: 'Pakistan',
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      operatingHours: '24/7 Emergency & IPD · OPD Mon–Sat 09:00–17:00',
      branches: [
        { id: 'br_main', name: 'Main Campus (Islamabad)', address: 'Blue Area Medical District, Islamabad', phone: '+92 51 844 6100', active: true },
        { id: 'br_rwp', name: 'Rawalpindi Satellite Clinic', address: 'Bahria Town Phase 4, Rawalpindi', phone: '+92 51 573 2200', active: true },
      ],
      pacsDicomConfigured: false,
      whatsappConfigured: Boolean(process.env.WHATSAPP_MCP_URL && process.env.WHATSAPP_API_TOKEN),
      updatedAt: now,
    },
    departments: buildDepartments(now),
    roles: buildRoles(),
    users: [
      mkUser('usr_admin', 'superadmin', 'admin.demo@gencare.pk', 'Super Administrator', 'super_admin', 'super_admin', 'System Director', '+92 300 0000001', 'Admin@2026', now),
      mkUser('usr_rec', 'reception1', 'reception1@gencare.pk', 'Sana Malik', 'reception', 'reception', 'Front Desk Coordinator', '+92 300 0000002', 'Recept@2026', now),
      mkUser('usr_doc', 'dr.ayesha', 'dr.ayesha@gencare.pk', 'Dr. Ayesha Tariq', 'doctor', 'doctor', 'Senior Consultant Physician', '+92 300 0000003', 'Doctor@2026', now),
      mkUser('usr_nur', 'nurse.sara', 'nurse.sara@gencare.pk', 'Sara Bibi, RN', 'nursing', 'nursing', 'Head Ward Nurse', '+92 300 0000004', 'Nurse@2026', now),
      mkUser('usr_lab', 'lab.tech1', 'lab.tech1@gencare.pk', 'Tariq Mehmood', 'laboratory', 'laboratory', 'Lead Lab Technologist', '+92 300 0000005', 'Lab@2026', now),
      mkUser('usr_rad', 'rad.tech1', 'rad.tech1@gencare.pk', 'Dr. Kamran Siddiqui', 'radiology', 'radiology', 'Consultant Radiologist', '+92 300 0000006', 'Radio@2026', now),
      mkUser('usr_phm', 'pharm.ali', 'pharm.ali@gencare.pk', 'Ali Raza, PharmD', 'pharmacy', 'pharmacy', 'Chief Pharmacist', '+92 300 0000007', 'Pharm@2026', now),
      mkUser('usr_er', 'er.doc1', 'er.doc1@gencare.pk', 'Dr. Usman Farooq', 'emergency', 'emergency', 'Emergency Medical Officer', '+92 300 0000008', 'Emerg@2026', now),
      mkUser('usr_ipd', 'ipd.coord1', 'ipd.coord1@gencare.pk', 'Dr. Nadia Hussain', 'ipd', 'ipd', 'Inpatient Coordinator', '+92 300 0000009', 'Ipd@2026', now),
      mkUser('usr_ot', 'ot.mgr1', 'ot.mgr1@gencare.pk', 'Dr. Bilal Ahmed', 'ot', 'ot', 'OT Lead Surgeon', '+92 300 0000010', 'Ot@2026', now),
      mkUser('usr_fin', 'finance1', 'finance1@gencare.pk', 'Farhan Iqbal', 'billing', 'billing', 'Finance Officer', '+92 300 0000011', 'Finance@2026', now),
      mkUser('usr_inv', 'inv.mgr1', 'inv.mgr1@gencare.pk', 'Zainab Noor', 'inventory', 'inventory', 'Procurement Officer', '+92 300 0000012', 'Inv@2026', now),
      mkUser('usr_hr', 'hr.mgr1', 'hr.mgr1@gencare.pk', 'Hira Khan', 'hr', 'hr', 'HR Manager', '+92 300 0000013', 'Hr@2026', now),
      mkUser('usr_mrd', 'mrd.off1', 'mrd.off1@gencare.pk', 'Salman Haider', 'medical_records', 'medical_records', 'Medical Records Officer', '+92 300 0000014', 'Mrd@2026', now),
    ],
    catalogServices: [
      { id: 'cs_1', code: 'OPD-GEN', name: 'General Specialist Consultation', departmentId: 'doctor', price: 3500 },
      { id: 'cs_2', code: 'OPD-FU', name: 'Follow-up Consultation', departmentId: 'doctor', price: 2000 },
      { id: 'cs_3', code: 'ER-TRI', name: 'Emergency Triage & Assessment', departmentId: 'emergency', price: 2500 },
      { id: 'cs_4', code: 'DEN-CHK', name: 'Dental Evaluation & Charting', departmentId: 'dental', price: 2500 },
    ],
    catalogDiagnoses: [
      { id: 'dx_1', code: 'I10', label: 'Essential Hypertension', category: 'Cardiology' },
      { id: 'dx_2', code: 'E11', label: 'Type 2 Diabetes Mellitus', category: 'Endocrine' },
      { id: 'dx_3', code: 'J06.9', label: 'Acute Upper Respiratory Infection', category: 'General' },
      { id: 'dx_4', code: 'D56.1', label: 'Beta Thalassemia Trait/Review', category: 'Hematology' },
    ],
    catalogOtProcedures: [
      { id: 'ot_p1', code: 'SUR-APP', name: 'Laparoscopic Appendectomy', specialty: 'General Surgery', fee: 65000 },
      { id: 'ot_p2', code: 'SUR-CSEC', name: 'Elective Cesarean Section', specialty: 'Gynecology', fee: 85000 },
      { id: 'ot_p3', code: 'SUR-CAT', name: 'Phaco Cataract Extraction', specialty: 'Ophthalmology', fee: 45000 },
    ],
    catalogDesignations: [
      { id: 'dsg_1', title: 'Senior Consultant', departmentId: 'doctor' },
      { id: 'dsg_2', title: 'Registered Nurse (RN)', departmentId: 'nursing' },
      { id: 'dsg_3', title: 'Lab Technologist', departmentId: 'laboratory' },
      { id: 'dsg_4', title: 'Clinical Pharmacist', departmentId: 'pharmacy' },
      { id: 'dsg_5', title: 'Reception Coordinator', departmentId: 'reception' },
    ],
    labCatalog: [
      {
        id: 'lt_cbc',
        code: 'LAB-CBC',
        name: 'Complete Blood Count (CBC)',
        category: 'Hematology',
        specimenType: 'EDTA Whole Blood',
        collectionInstructions: '2–3 mL venous blood, invert gently.',
        method: 'Automated Hematology Analyzer',
        resultFormat: 'Numeric',
        unit: 'g/dL (Hb)',
        referenceRange: '12.0–17.0',
        turnaroundTime: '4 hours',
        price: 1200,
        requiresVerification: true,
        active: true,
      },
      {
        id: 'lt_hba1c',
        code: 'LAB-A1C',
        name: 'HbA1c (Glycated Hemoglobin)',
        category: 'Biochemistry',
        specimenType: 'EDTA Whole Blood',
        collectionInstructions: 'No fasting required.',
        method: 'HPLC',
        resultFormat: 'Numeric',
        unit: '%',
        referenceRange: '4.0–5.6',
        turnaroundTime: '6 hours',
        price: 2200,
        requiresVerification: true,
        active: true,
      },
      {
        id: 'lt_lft',
        code: 'LAB-LFT',
        name: 'Liver Function Tests (LFTs)',
        category: 'Biochemistry',
        specimenType: 'Serum (Clot Activator)',
        collectionInstructions: '3 mL serum, avoid hemolysis.',
        method: 'Photometric Chemistry',
        resultFormat: 'Text',
        unit: 'Panel',
        referenceRange: 'ALT < 40 U/L; Bilirubin < 1.2 mg/dL',
        turnaroundTime: '6 hours',
        price: 2400,
        requiresVerification: true,
        active: true,
      },
    ],
    imagingCatalog: [
      { id: 'img_xr', code: 'RAD-CXR', name: 'Chest X-Ray (PA View)', modality: 'X-ray', prepInstructions: 'Remove metallic accessories.', turnaroundTime: '2 hours', price: 1800, active: true },
      { id: 'img_us', code: 'RAD-USA', name: 'Ultrasound Abdomen & Pelvis', modality: 'Ultrasound', prepInstructions: 'Full bladder preferred; 4 hr light fast.', turnaroundTime: '2 hours', price: 3200, active: true },
      { id: 'img_ct', code: 'RAD-CTB', name: 'CT Brain (Plain)', modality: 'CT Scan', prepInstructions: 'Remove earrings/clips; verify pregnancy status.', turnaroundTime: '4 hours', price: 9500, active: true },
      { id: 'img_mri', code: 'RAD-MRIL', name: 'MRI Lumbar Spine', modality: 'MRI', prepInstructions: 'Complete metallic/implant safety screening.', turnaroundTime: '24 hours', price: 18500, active: true },
      { id: 'img_ecg', code: 'RAD-ECG', name: '12-Lead ECG', modality: 'ECG', prepInstructions: 'Rest quietly for 5 minutes prior.', turnaroundTime: '30 mins', price: 1200, active: true },
      { id: 'img_echo', code: 'RAD-ECH', name: '2D Echocardiography', modality: 'Echocardiography', prepInstructions: 'No special fasting required.', turnaroundTime: '2 hours', price: 6500, active: true },
    ],
    medicines: [
      {
        id: 'med_1',
        code: 'MED-PAR500',
        genericName: 'Paracetamol',
        brandName: 'Panadol',
        category: 'Analgesic',
        strength: '500 mg',
        dosageForm: 'Tablet',
        route: 'Oral',
        manufacturer: 'Haleon',
        batchNumber: 'PN-2604A',
        expiryDate: '2028-04-30',
        purchasePrice: 3,
        salePrice: 5,
        stockQty: 420,
        reorderLevel: 100,
        controlled: false,
        active: true,
      },
      {
        id: 'med_2',
        code: 'MED-AMX500',
        genericName: 'Amoxicillin / Clavulanate',
        brandName: 'Augmentin',
        category: 'Antibiotic',
        strength: '625 mg',
        dosageForm: 'Tablet',
        route: 'Oral',
        manufacturer: 'GSK',
        batchNumber: 'AG-2611C',
        expiryDate: '2027-11-30',
        purchasePrice: 42,
        salePrice: 58,
        stockQty: 38,
        reorderLevel: 50,
        controlled: false,
        active: true,
      },
      {
        id: 'med_3',
        code: 'MED-MOR10',
        genericName: 'Morphine Sulfate',
        brandName: 'Morphin-IV',
        category: 'Controlled Opioid',
        strength: '10 mg/mL',
        dosageForm: 'Ampoule',
        route: 'IV/IM',
        manufacturer: 'PharmaCare',
        batchNumber: 'MR-2609X',
        expiryDate: '2027-09-15',
        purchasePrice: 220,
        salePrice: 350,
        stockQty: 18,
        reorderLevel: 15,
        controlled: true,
        active: true,
      },
    ],
    suppliers: [
      { id: 'sup_1', name: 'Margalla Pharma Distributors', category: 'Medicines', contactPerson: 'Imran Shah', phone: '+92 51 224 1190', email: 'orders@margallapharma.pk' },
      { id: 'sup_2', name: 'Potohar Medical Supplies', category: 'Surgical & Lab', contactPerson: 'Noman Ali', phone: '+92 51 442 8820', email: 'sales@potoharmed.pk' },
    ],
    wards: [
      {
        id: 'wrd_med',
        name: 'Medical Ward A',
        departmentId: 'ipd',
        floor: 'Floor 2',
        beds: [
          { id: 'bed_a1', number: 'A-101', type: 'General', dailyRate: 5000, status: 'Occupied', patientId: 'pat_1', patientName: 'Ahmed Raza' },
          { id: 'bed_a2', number: 'A-102', type: 'General', dailyRate: 5000, status: 'Available', patientId: '', patientName: '' },
          { id: 'bed_a3', number: 'A-103', type: 'Private', dailyRate: 12000, status: 'Available', patientId: '', patientName: '' },
        ],
      },
      {
        id: 'wrd_icu',
        name: 'Intensive Care Unit (ICU)',
        departmentId: 'icu',
        floor: 'Floor 3',
        beds: [
          { id: 'bed_i1', number: 'ICU-01', type: 'ICU', dailyRate: 25000, status: 'Available', patientId: '', patientName: '' },
          { id: 'bed_i2', number: 'ICU-02', type: 'ICU', dailyRate: 25000, status: 'Maintenance', patientId: '', patientName: '' },
        ],
      },
    ],
    patients: [
      {
        id: 'pat_1',
        mrn: 'HMS-2027-1001',
        fullName: 'Ahmed Raza',
        cnicOrId: '61101-1234567-1',
        dateOfBirth: '1984-06-12',
        gender: 'Male',
        phone: '+92 300 5551101',
        email: 'ahmed.raza@example.pk',
        address: 'F-10/2, Islamabad',
        bloodGroup: 'B+',
        allergies: 'None reported',
        emergencyContact: 'Fatima Raza (+92 300 5551102)',
        status: 'Admitted',
        registeredBy: 'Sana Malik',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'pat_2',
        mrn: 'HMS-2027-1002',
        fullName: 'Mariam Tariq',
        cnicOrId: '61101-7654321-2',
        dateOfBirth: '1993-11-03',
        gender: 'Female',
        phone: '+92 321 5552204',
        email: 'mariam.t@example.pk',
        address: 'Bahria Town Phase 4, Rawalpindi',
        bloodGroup: 'O+',
        allergies: 'Penicillin (mild rash)',
        emergencyContact: 'Usman Tariq (+92 321 5552205)',
        status: 'Active',
        registeredBy: 'Sana Malik',
        createdAt: now,
        updatedAt: now,
      },
    ],
    appointments: [
      {
        id: 'apt_1',
        tokenNumber: 'T-101',
        patientId: 'pat_2',
        patientName: 'Mariam Tariq',
        departmentId: 'doctor',
        departmentName: 'Doctors & OPD',
        doctorId: 'usr_doc',
        doctorName: 'Dr. Ayesha Tariq',
        visitType: 'OPD',
        date: today,
        time: '10:30',
        status: 'Waiting',
        referralTo: '',
        notes: 'Routine follow-up and blood sugar review',
        fee: 3500,
        createdBy: 'Sana Malik',
        createdAt: now,
        updatedAt: now,
      },
    ],
    consultations: [],
    prescriptions: [],
    labOrders: [
      {
        id: 'lo_1',
        orderNumber: 'LAB-1001',
        patientId: 'pat_1',
        patientName: 'Ahmed Raza',
        doctorId: 'usr_doc',
        doctorName: 'Dr. Ayesha Tariq',
        departmentId: 'ipd',
        testId: 'lt_cbc',
        testCode: 'LAB-CBC',
        testName: 'Complete Blood Count (CBC)',
        specimenType: 'EDTA Whole Blood',
        sampleId: 'SMP-1001',
        priority: 'Urgent',
        status: 'Sample Collected',
        rejectionReason: '',
        resultValue: '',
        unit: 'g/dL (Hb)',
        referenceRange: '12.0–17.0',
        qcNote: '',
        verifiedBy: '',
        approvedBy: '',
        price: 1200,
        billed: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    radiologyOrders: [
      {
        id: 'ro_1',
        orderNumber: 'RAD-1001',
        patientId: 'pat_1',
        patientName: 'Ahmed Raza',
        doctorId: 'usr_doc',
        doctorName: 'Dr. Ayesha Tariq',
        procedureId: 'img_xr',
        modality: 'X-ray',
        procedureName: 'Chest X-Ray (PA View)',
        scheduledDate: today,
        prepInstructions: 'Remove metallic accessories.',
        assignedRadiologist: 'Dr. Kamran Siddiqui',
        status: 'Requested',
        reportText: '',
        verifiedBy: '',
        approvedBy: '',
        price: 1800,
        billed: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    nursingRecords: [
      {
        id: 'nr_1',
        patientId: 'pat_1',
        patientName: 'Ahmed Raza',
        nurseId: 'usr_nur',
        nurseName: 'Sara Bibi, RN',
        recordType: 'Vital Signs',
        wardBed: 'Medical Ward A / A-101',
        bp: '128/82',
        temperature: '98.8°F',
        pulse: '78',
        spo2: '98%',
        shift: 'Morning',
        status: 'Completed',
        notes: 'Patient comfortable; awaiting morning CBC report.',
        createdAt: now,
      },
    ],
    emergencyCases: [],
    admissions: [
      {
        id: 'adm_1',
        admissionNumber: 'ADM-1001',
        patientId: 'pat_1',
        patientName: 'Ahmed Raza',
        wardId: 'wrd_med',
        wardName: 'Medical Ward A',
        bedId: 'bed_a1',
        bedNumber: 'A-101',
        admittingDoctor: 'Dr. Ayesha Tariq',
        reason: 'Observation for febrile illness and hydration support',
        status: 'Admitted',
        roundsNotes: 'Morning rounds completed. Stable.',
        dailyProgress: 'Oral intake improving.',
        treatmentSummary: 'IV fluids & symptomatic care.',
        dischargeSummary: '',
        admittedAt: now,
        dischargedAt: '',
      },
    ],
    otBookings: [],
    invoices: [
      {
        id: 'inv_1',
        invoiceNumber: 'INV-1001',
        patientId: 'pat_1',
        patientName: 'Ahmed Raza',
        department: 'IPD & Diagnostics',
        items: [
          { description: 'Complete Blood Count (CBC)', qty: 1, unitPrice: 1200, total: 1200 },
          { description: 'Chest X-Ray (PA View)', qty: 1, unitPrice: 1800, total: 1800 },
        ],
        discount: 0,
        total: 3000,
        paid: 1500,
        balance: 1500,
        status: 'Partial',
        payments: [{ id: 'pay_1', amount: 1500, method: 'Cash', date: today, receivedBy: 'Farhan Iqbal' }],
        refundAmount: 0,
        refundReason: '',
        createdAt: now,
        updatedAt: now,
      },
    ],
    inventoryItems: [
      { id: 'itm_1', sku: 'SUP-GLV', name: 'Nitrile Examination Gloves (Box)', category: 'Medical Supply', quantity: 14, unit: 'Box', reorderLevel: 20, supplierName: 'Potohar Medical Supplies', location: 'Central Store', maintenanceDue: '', status: 'Low Stock' },
      { id: 'itm_2', sku: 'EQP-MON1', name: 'Multiparameter Patient Monitor', category: 'Equipment', quantity: 6, unit: 'Unit', reorderLevel: 2, supplierName: 'Potohar Medical Supplies', location: 'ICU / Ward A', maintenanceDue: '2027-03-15', status: 'In Stock' },
    ],
    purchaseOrders: [],
    hrEmployees: [
      { id: 'emp_1', employeeCode: 'EMP-101', fullName: 'Dr. Ayesha Tariq', designation: 'Senior Consultant', departmentId: 'doctor', phone: '+92 300 0000003', email: 'dr.ayesha@gencare.pk', shift: 'Morning', baseSalary: 320000, status: 'Active', joinedDate: '2025-01-10' },
      { id: 'emp_2', employeeCode: 'EMP-102', fullName: 'Sara Bibi, RN', designation: 'Registered Nurse (RN)', departmentId: 'nursing', phone: '+92 300 0000004', email: 'nurse.sara@gencare.pk', shift: 'Morning', baseSalary: 95000, status: 'Active', joinedDate: '2025-03-01' },
    ],
    hrAttendance: [],
    hrLeaves: [],
    hrPayroll: [],
    specialtyRecords: [
      {
        id: 'sp_1',
        departmentId: 'cardiology',
        patientId: 'pat_1',
        patientName: 'Ahmed Raza',
        recordType: 'ECG Follow-up',
        title: 'Baseline Cardiac Review',
        summary: 'Normal sinus rhythm noted; routine annual check scheduled.',
        followUpDate: '',
        status: 'Completed',
        createdBy: 'Dr. Ayesha Tariq',
        createdAt: now,
      },
    ],
    customForms: [
      {
        id: 'frm_1',
        title: 'Pre-Procedure Patient Consent Form',
        departmentId: 'ot',
        description: 'Configurable consent checklist for outpatient or surgical procedures.',
        requiresApproval: true,
        active: true,
        fields: [
          { name: 'procedureName', label: 'Procedure Name', type: 'text', required: true },
          { name: 'allergiesConfirmed', label: 'Allergies Reviewed', type: 'checkbox', required: true },
          { name: 'risksExplained', label: 'Risks & Alternatives Explained', type: 'checkbox', required: true },
          { name: 'notes', label: 'Special Notes', type: 'textarea', required: false },
        ],
        createdBy: 'Super Administrator',
        createdAt: now,
      },
    ],
    formSubmissions: [],
    notifications: [
      {
        id: 'ntf_1',
        targetDepartmentId: 'pharmacy',
        title: 'Low stock alert: Augmentin 625 mg',
        message: 'Current quantity (38) is below reorder level (50).',
        severity: 'warning',
        createdAt: now,
        readBy: [],
      },
      {
        id: 'ntf_2',
        targetDepartmentId: 'laboratory',
        title: 'Urgent CBC awaiting processing',
        message: 'Order LAB-1001 for Ahmed Raza (Medical Ward A) has sample collected.',
        severity: 'urgent',
        createdAt: now,
        readBy: [],
      },
    ],
    complaints: [],
    auditLogs: [
      {
        id: 'aud_init',
        actorId: 'system',
        actorName: 'System Setup',
        actorRole: 'super_admin',
        action: 'hms_initialized',
        resource: 'platform',
        resourceId: 'hms',
        summary: 'Initialized interconnected HMS database with departments, catalogs, and individual RBAC accounts.',
        timestamp: now,
      },
    ],
    counters: { mrn: 1002, token: 101, lab: 1001, rad: 1001, er: 1000, adm: 1001, ot: 1000, inv: 1001, po: 1000 },
  };
}

let cachedHmsStore: HmsStore | null = null;

export function loadHmsStore(): HmsStore {
  if (cachedHmsStore) return cachedHmsStore;
  if (fs.existsSync(HMS_STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(HMS_STORE_PATH, 'utf8')) as HmsStore;
      if (parsed && Array.isArray(parsed.departments) && Array.isArray(parsed.users)) {
        parsed.hospitalProfile.whatsappConfigured = Boolean(
          process.env.WHATSAPP_MCP_URL && process.env.WHATSAPP_API_TOKEN
        );
        cachedHmsStore = parsed;
        return cachedHmsStore;
      }
    } catch (err) {
      console.error('Failed loading HMS store, reinitializing:', err);
    }
  }
  cachedHmsStore = createInitialHmsStore();
  saveHmsStore(cachedHmsStore);
  return cachedHmsStore;
}

export function saveHmsStore(store: HmsStore): void {
  const tmpPath = `${HMS_STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, HMS_STORE_PATH);
  cachedHmsStore = store;
}

export function hasPermission(
  store: HmsStore,
  roleKey: string,
  moduleKey: string,
  action: HmsPermissionAction
): boolean {
  if (roleKey === 'super_admin') return true;
  const role = store.roles.find((r) => r.key === roleKey);
  if (!role) return false;
  if (role.permissions['*']?.includes(action)) return true;
  if (role.permissions[moduleKey]?.includes(action)) return true;
  return false;
}
