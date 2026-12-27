import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'reschedule_requested'
  | 'rescheduled'
  | 'cancelled'
  | 'checked_in'
  | 'in_consultation'
  | 'completed'
  | 'no_show';

export interface DoctorProfile {
  id: string;
  email: string;
  fullName: string;
  fullNameUr: string;
  specialty: string;
  specialtyUr: string;
  credentials: string;
  bio: string;
  feePkr: number;
  consultationDurationMin: number;
  bufferMin: number;
  photoUrl: string;
  workingDays: string[];
  startHour: string;
  endHour: string;
  breakStart: string;
  breakEnd: string;
  leaveDates: string[];
  active: boolean;
  canManageOwnAvailability: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicService {
  id: string;
  nameEn: string;
  nameUr: string;
  durationMin: number;
  feePkr: number;
  descriptionEn: string;
  descriptionUr: string;
  active: boolean;
}

export interface ClinicConfig {
  clinicName: string;
  clinicNameUr: string;
  taglineEn: string;
  taglineUr: string;
  timezone: string;
  currency: string;
  address: string;
  phone: string;
  whatsappSenderNumber: string;
  email: string;
  minAdvanceBookingHours: number;
  maxAdvanceBookingDays: number;
  allowSameDayBooking: boolean;
  requireApproval: boolean;
  cancellationHoursBefore: number;
  rescheduleHoursBefore: number;
  defaultDurationMin: number;
  defaultBufferMin: number;
  workingStartHour: string;
  workingEndHour: string;
  workingDays: string[];
  holidays: string[];
  reminderHoursBefore: number;
  defaultLanguage: 'en' | 'ur';
  retentionDays: number;
  updatedAt: string;
}

export interface PublicPatientRecord {
  id: string;
  mrn: string;
  fullName: string;
  mobile: string;
  email: string;
  dateOfBirth: string;
  sex: 'female' | 'male' | 'other' | 'undisclosed';
  address: string;
  emergencyContact: string;
  referralSource: string;
  presentingConcern: string;
  medicalHistory: string;
  familyHistory: string;
  priorGeneticTesting: string;
  preferredLanguage: 'en' | 'ur';
  whatsappConsent: boolean;
  privacyConsent: boolean;
  duplicateFlag: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentHistoryItem {
  timestamp: string;
  actor: string;
  action: string;
  note: string;
}

export interface PublicAppointment {
  id: string;
  referenceNumber: string;
  accessTokenHash: string;
  accessTokenExpiresAt: string;
  patientId: string;
  patientName: string;
  patientMobile: string;
  patientEmail: string;
  doctorId: string;
  doctorName: string;
  serviceId: string;
  serviceName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMin: number;
  slotKey: string;
  status: AppointmentStatus;
  feePkr: number;
  reason: string;
  additionalInfo: string;
  missingDocuments: string[];
  attachedReportRefs: Array<{
    storageRef: string;
    fileName: string;
    mimeType: string;
    uploadedAt: string;
  }>;
  whatsappConsent: boolean;
  requestedNewDate?: string;
  requestedNewTime?: string;
  history: AppointmentHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface BookingHold {
  slotKey: string;
  doctorId: string;
  date: string;
  startTime: string;
  holdToken: string;
  expiresAtMs: number;
}

export interface NotificationTemplate {
  id: string;
  eventType:
    | 'booking_received'
    | 'booking_confirmed'
    | 'booking_rejected'
    | 'booking_rescheduled'
    | 'booking_cancelled'
    | 'upcoming_reminder'
    | 'follow_up_reminder'
    | 'document_request'
    | 'instructions'
    | 'doctor_new_assignment'
    | 'admin_alert';
  labelEn: string;
  enabled: boolean;
  bodyEn: string;
  bodyUr: string;
}

export interface NotificationLog {
  id: string;
  dedupeKey: string;
  eventType: NotificationTemplate['eventType'];
  recipientRole: 'patient' | 'doctor' | 'super_admin';
  recipientName: string;
  senderNumber: string;
  destinationNumber: string;
  messagePreview: string;
  providerMode: 'unconfigured' | 'mcp_webhook' | 'meta_cloud';
  status: 'queued' | 'sent' | 'failed' | 'not_configured';
  attempts: number;
  lastError: string;
  providerResponse: string;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppConfig {
  enabled: boolean;
  providerMode: 'unconfigured' | 'mcp_webhook' | 'meta_cloud';
  mcpEndpointConfigured: boolean;
  apiTokenConfigured: boolean;
  senderNumber: string;
  adminAlertNumber: string;
  reminderHoursBefore: number;
  retryLimit: number;
  updatedAt: string;
}

export interface ServerAuditItem {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  createdAt: string;
}

export interface GencareStore {
  config: ClinicConfig;
  services: ClinicService[];
  doctors: DoctorProfile[];
  patients: PublicPatientRecord[];
  appointments: PublicAppointment[];
  holds: BookingHold[];
  whatsappConfig: WhatsAppConfig;
  templates: NotificationTemplate[];
  notificationLogs: NotificationLog[];
  auditLogs: ServerAuditItem[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'gencare_store.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function verifyTokenHash(raw: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashToken(raw), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function generateReference(): string {
  const year = new Date().getFullYear();
  const num = crypto.randomInt(10000, 99999);
  return `GC-${year}-${num}`;
}

export function generateMrn(): string {
  const year = new Date().getFullYear();
  const num = crypto.randomInt(1000, 9999);
  return `PT-${year}-${num}`;
}

export function makeSlotKey(doctorId: string, date: string, startTime: string): string {
  return `${doctorId}_${date}_${startTime.replace(':', '-')}`;
}

export function computeEndTime(startTime: string, durationMin: number): string {
  const [hStr, mStr] = startTime.split(':');
  const total = Number(hStr) * 60 + Number(mStr) + durationMin;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function defaultTemplates(): NotificationTemplate[] {
  return [
    {
      id: 'tpl_booking_received',
      eventType: 'booking_received',
      labelEn: 'Appointment Booking Received',
      enabled: true,
      bodyEn:
        'GENCARE: Your booking request ({{ref}}) with {{doctor}} on {{date}} at {{time}} (PKT) has been received. Manage your visit using your secure link.',
      bodyUr:
        'جین کیئر: آپ کی ملاقات کی درخواست ({{ref}}) {{doctor}} کے ساتھ مورخہ {{date}} بوقت {{time}} موصول ہو گئی ہے۔',
    },
    {
      id: 'tpl_booking_confirmed',
      eventType: 'booking_confirmed',
      labelEn: 'Appointment Confirmed',
      enabled: true,
      bodyEn:
        'GENCARE: Confirmed! Appointment {{ref}} with {{doctor}} is set for {{date}} at {{time}} (Asia/Karachi). Please bring prior lab reports if available.',
      bodyUr:
        'جین کیئر: تصدیق شدہ! ملاقات {{ref}} {{doctor}} کے ساتھ {{date}} بوقت {{time}} طے ہے۔',
    },
    {
      id: 'tpl_booking_rejected',
      eventType: 'booking_rejected',
      labelEn: 'Appointment Declined',
      enabled: true,
      bodyEn:
        'GENCARE: Your requested slot ({{ref}}) could not be confirmed. Please contact the clinic desk or choose another available time.',
      bodyUr:
        'جین کیئر: آپ کا منتخب وقت ({{ref}}) دستیاب نہیں ہو سکا۔ براہ کرم نیا وقت منتخب کریں۔',
    },
    {
      id: 'tpl_booking_rescheduled',
      eventType: 'booking_rescheduled',
      labelEn: 'Appointment Rescheduled',
      enabled: true,
      bodyEn:
        'GENCARE: Appointment {{ref}} has been rescheduled with {{doctor}} to {{date}} at {{time}} (PKT).',
      bodyUr:
        'جین کیئر: ملاقات {{ref}} کا نیا وقت {{date}} بوقت {{time}} مقرر کر دیا گیا ہے۔',
    },
    {
      id: 'tpl_booking_cancelled',
      eventType: 'booking_cancelled',
      labelEn: 'Appointment Cancelled',
      enabled: true,
      bodyEn: 'GENCARE: Appointment {{ref}} scheduled for {{date}} at {{time}} has been cancelled.',
      bodyUr: 'جین کیئر: ملاقات {{ref}} ({{date}} {{time}}) منسوخ کر دی گئی ہے۔',
    },
    {
      id: 'tpl_upcoming_reminder',
      eventType: 'upcoming_reminder',
      labelEn: 'Upcoming Appointment Reminder',
      enabled: true,
      bodyEn:
        'GENCARE Reminder: Appointment {{ref}} with {{doctor}} is tomorrow at {{time}} (PKT). Arrive 15 minutes early.',
      bodyUr: 'جین کیئر یاددہانی: کل {{time}} بجے {{doctor}} کے ساتھ آپ کی ملاقات ({{ref}}) ہے۔',
    },
    {
      id: 'tpl_follow_up_reminder',
      eventType: 'follow_up_reminder',
      labelEn: 'Follow-up Reminder',
      enabled: true,
      bodyEn: 'GENCARE: A follow-up check-in is due for reference {{ref}}. Please view your secure link for instructions.',
      bodyUr: 'جین کیئر: آپ کا فالو اپ ({{ref}}) زیر التوا ہے۔ تفصیلات کے لیے محفوظ لنک دیکھیں۔',
    },
    {
      id: 'tpl_document_request',
      eventType: 'document_request',
      labelEn: 'Additional Document Request',
      enabled: true,
      bodyEn: 'GENCARE: Please upload prior laboratory or referral documents before your visit ({{ref}}) via your secure link.',
      bodyUr: 'جین کیئر: براہ کرم ملاقات ({{ref}}) سے پہلے سابقہ لیب رپورٹس محفوظ لنک کے ذریعے اپلوڈ کریں۔',
    },
    {
      id: 'tpl_doctor_assignment',
      eventType: 'doctor_new_assignment',
      labelEn: 'Doctor New Appointment Alert',
      enabled: true,
      bodyEn: 'GENCARE Staff: New appointment {{ref}} assigned for {{date}} at {{time}}.',
      bodyUr: 'جین کیئر اسٹاف: نئی ملاقات {{ref}} مورخہ {{date}} بوقت {{time}} تفویض ہوئی ہے۔',
    },
    {
      id: 'tpl_admin_alert',
      eventType: 'admin_alert',
      labelEn: 'Super Admin Operational Alert',
      enabled: true,
      bodyEn: 'GENCARE Admin: Update recorded for appointment {{ref}} ({{date}} {{time}}).',
      bodyUr: 'جین کیئر ایڈمن: ملاقات {{ref}} میں اپڈیٹ ریکارڈ ہوئی ہے۔',
    },
  ];
}

function createInitialStore(): GencareStore {
  const now = new Date().toISOString();
  const envSender = process.env.WHATSAPP_SENDER_NUMBER || '';
  const envMcp = Boolean(process.env.WHATSAPP_MCP_URL);
  const envToken = Boolean(process.env.WHATSAPP_API_TOKEN);

  return {
    config: {
      clinicName: 'GENCARE Clinical Genetics Centre',
      clinicNameUr: 'جین کیئر کلینیکل جینیات سینٹر',
      taglineEn: 'Specialist genetic evaluation, counseling, and family pedigree care.',
      taglineUr: 'ماہرانہ جینیاتی تشخیص، کونسلنگ اور خاندانی شجرہ نسب کی نگہداشت۔',
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      address: 'Clifton Medical District, Block 4, Karachi, Pakistan',
      phone: '+92 21 3580 4100',
      whatsappSenderNumber: envSender,
      email: 'appointments@gencare.pk',
      minAdvanceBookingHours: 2,
      maxAdvanceBookingDays: 60,
      allowSameDayBooking: true,
      requireApproval: true,
      cancellationHoursBefore: 6,
      rescheduleHoursBefore: 6,
      defaultDurationMin: 30,
      defaultBufferMin: 10,
      workingStartHour: '09:00',
      workingEndHour: '17:00',
      workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
      holidays: ['2026-03-23', '2026-08-14', '2026-12-25'],
      reminderHoursBefore: 24,
      defaultLanguage: 'en',
      retentionDays: 365,
      updatedAt: now,
    },
    services: [
      {
        id: 'srv_initial',
        nameEn: 'Initial Clinical Genetics Consultation',
        nameUr: 'ابتدائی کلینیکل جینیات مشاورت',
        durationMin: 40,
        feePkr: 6500,
        descriptionEn: 'Comprehensive personal and family history evaluation with clinical assessment.',
        descriptionUr: 'ذاتی اور خاندانی طبی تاریخ کا تفصیلی جائزہ اور کلینیکل مشاورت۔',
        active: true,
      },
      {
        id: 'srv_counseling',
        nameEn: 'Genetic & Carrier Counseling',
        nameUr: 'جینیاتی اور کیریئر کونسلنگ',
        durationMin: 45,
        feePkr: 4000,
        descriptionEn: 'Bilingual pre-marital, prenatal, and inherited condition counseling sessions.',
        descriptionUr: 'انگریزی اور اردو میں شادی سے پہلے، پری نیٹل اور موروثی امراض کی کونسلنگ۔',
        active: true,
      },
      {
        id: 'srv_report_review',
        nameEn: 'Genetic Lab Report Review',
        nameUr: 'جینیاتی لیب رپورٹ کا جائزہ',
        durationMin: 30,
        feePkr: 5000,
        descriptionEn: 'Clinician review of karyotype, microarray, exome, or molecular genetic reports.',
        descriptionUr: 'کیریوٹائپ، مائیکرو ارے، ایگزوم یا مالیکیولر رپورٹس کا ڈاکٹر سے جائزہ۔',
        active: true,
      },
      {
        id: 'srv_follow_up',
        nameEn: 'Follow-up Consultation',
        nameUr: 'فالو اپ ملاقات',
        durationMin: 20,
        feePkr: 3500,
        descriptionEn: 'Review ongoing investigation results and clinician-approved next steps.',
        descriptionUr: 'زیر التوا ٹیسٹ کے نتائج اور اگلے مراحل پر تبادلہ خیال۔',
        active: true,
      },
    ],
    doctors: [
      {
        id: 'doc_ayesha_tariq',
        email: 'dr.ayesha@gencare.pk',
        fullName: 'Dr. Ayesha Tariq',
        fullNameUr: 'ڈاکٹر عائشہ طارق',
        specialty: 'Clinical Genetics & Dysmorphology',
        specialtyUr: 'کلینیکل جینیات اور بچوں کے موروثی امراض',
        credentials: 'MBBS, FCPS, Fellowship Clinical Genetics',
        bio: 'Leads hereditary pediatric evaluations, metabolic disorders, and three-generation pedigree reviews.',
        feePkr: 6500,
        consultationDurationMin: 40,
        bufferMin: 10,
        photoUrl: '/src/assets/images/doctor_portrait_1_1798368678616.jpg',
        workingDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
        startHour: '09:30',
        endHour: '16:30',
        breakStart: '13:00',
        breakEnd: '14:00',
        leaveDates: [],
        active: true,
        canManageOwnAvailability: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'doc_salman_qureshi',
        email: 'dr.salman@gencare.pk',
        fullName: 'Dr. Salman Qureshi',
        fullNameUr: 'ڈاکٹر سلمان قریشی',
        specialty: 'Molecular & Cancer Genetics',
        specialtyUr: 'مالیکیولر اور کینسر جینیات',
        credentials: 'MBBS, PhD Molecular Genetics, ABMG',
        bio: 'Specializes in hereditary cancer syndromes, carrier screening, and molecular report interpretation.',
        feePkr: 7500,
        consultationDurationMin: 30,
        bufferMin: 10,
        photoUrl: '/src/assets/images/doctor_portrait_2_1798368678396.jpg',
        workingDays: ['mon', 'wed', 'thu', 'fri', 'sat'],
        startHour: '10:00',
        endHour: '17:00',
        breakStart: '13:30',
        breakEnd: '14:15',
        leaveDates: [],
        active: true,
        canManageOwnAvailability: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'doc_hina_raza',
        email: 'hina.raza@gencare.pk',
        fullName: 'Dr. Hina Raza',
        fullNameUr: 'ڈاکٹر حنا رضا',
        specialty: 'Prenatal & Reproductive Genetics',
        specialtyUr: 'پری نیٹل اور تولیدی جینیات',
        credentials: 'MSc Genetic Counseling, Certified Specialist',
        bio: 'Provides compassionate bilingual counseling, consanguinity education, and family follow-up care.',
        feePkr: 4000,
        consultationDurationMin: 45,
        bufferMin: 10,
        photoUrl: '/src/assets/images/counselor_portrait_1_1798368679050.jpg',
        workingDays: ['mon', 'tue', 'wed', 'thu', 'sat'],
        startHour: '09:00',
        endHour: '16:00',
        breakStart: '13:00',
        breakEnd: '13:45',
        leaveDates: [],
        active: true,
        canManageOwnAvailability: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    patients: [],
    appointments: [],
    holds: [],
    whatsappConfig: {
      enabled: envMcp && envToken && Boolean(envSender),
      providerMode: envMcp ? 'mcp_webhook' : 'unconfigured',
      mcpEndpointConfigured: envMcp,
      apiTokenConfigured: envToken,
      senderNumber: envSender,
      adminAlertNumber: '',
      reminderHoursBefore: 24,
      retryLimit: 3,
      updatedAt: now,
    },
    templates: defaultTemplates(),
    notificationLogs: [],
    auditLogs: [],
  };
}

let cachedStore: GencareStore | null = null;

export function loadStore(): GencareStore {
  if (cachedStore) return cachedStore;
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      cachedStore = JSON.parse(raw) as GencareStore;
      // Sync live env presence flags without exposing secrets
      cachedStore.whatsappConfig.mcpEndpointConfigured = Boolean(process.env.WHATSAPP_MCP_URL);
      cachedStore.whatsappConfig.apiTokenConfigured = Boolean(process.env.WHATSAPP_API_TOKEN);
      if (process.env.WHATSAPP_SENDER_NUMBER && !cachedStore.whatsappConfig.senderNumber) {
        cachedStore.whatsappConfig.senderNumber = process.env.WHATSAPP_SENDER_NUMBER;
      }
      return cachedStore;
    } catch (err) {
      console.error('Failed parsing store file, reinitializing:', err);
    }
  }
  cachedStore = createInitialStore();
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: GencareStore): void {
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
  cachedStore = store;
}

export function pruneExpiredHolds(store: GencareStore): void {
  const nowMs = Date.now();
  store.holds = store.holds.filter((h) => h.expiresAtMs > nowMs);
}

export function addServerAudit(
  store: GencareStore,
  actorEmail: string,
  actorRole: string,
  action: string,
  resourceType: string,
  resourceId: string,
  summary: string
): void {
  store.auditLogs.unshift({
    id: `aud_${crypto.randomBytes(6).toString('hex')}`,
    actorEmail,
    actorRole,
    action,
    resourceType,
    resourceId,
    summary: summary.slice(0, 400),
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 500) {
    store.auditLogs = store.auditLogs.slice(0, 500);
  }
}

export function buildTimeSlots(
  startHour: string,
  endHour: string,
  durationMin: number,
  bufferMin: number,
  breakStart?: string,
  breakEnd?: string
): string[] {
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const start = toMin(startHour);
  const end = toMin(endHour);
  const bStart = breakStart ? toMin(breakStart) : -1;
  const bEnd = breakEnd ? toMin(breakEnd) : -1;
  const step = Math.max(15, durationMin + bufferMin);
  const slots: string[] = [];

  for (let t = start; t + durationMin <= end; t += step) {
    const slotEnd = t + durationMin;
    if (bStart >= 0 && bEnd > bStart && t < bEnd && slotEnd > bStart) {
      continue; // Skip break period
    }
    slots.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  }
  return slots;
}

export function renderTemplate(
  template: string,
  vars: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
}

/**
 * Real WhatsApp MCP / Cloud API notification adapter.
 * NEVER fabricates successful delivery! If no real provider URL & token are
 * configured in server environment variables, logs status='not_configured' honestly.
 */
export async function dispatchWhatsAppNotification(
  store: GencareStore,
  params: {
    dedupeKey: string;
    eventType: NotificationTemplate['eventType'];
    recipientRole: 'patient' | 'doctor' | 'super_admin';
    recipientName: string;
    destinationNumber: string;
    lang?: 'en' | 'ur';
    vars: Record<string, string>;
    forceRetryLogId?: string;
  }
): Promise<NotificationLog> {
  const now = new Date().toISOString();

  // Duplicate notification prevention (unless explicit manual retry)
  if (!params.forceRetryLogId) {
    const existing = store.notificationLogs.find((l) => l.dedupeKey === params.dedupeKey);
    if (existing) return existing;
  }

  const tpl = store.templates.find((t) => t.eventType === params.eventType);
  const messagePreview = tpl
    ? renderTemplate(params.lang === 'ur' ? tpl.bodyUr : tpl.bodyEn, params.vars)
    : `GENCARE: Appointment ${params.vars.ref || ''} update.`;

  const mcpUrl = (process.env.WHATSAPP_MCP_URL || '').trim();
  const apiToken = (process.env.WHATSAPP_API_TOKEN || '').trim();
  const senderNumber = (store.whatsappConfig.senderNumber || process.env.WHATSAPP_SENDER_NUMBER || '').trim();

  let logEntry: NotificationLog;
  if (params.forceRetryLogId) {
    const found = store.notificationLogs.find((l) => l.id === params.forceRetryLogId);
    if (found) {
      found.attempts += 1;
      found.updatedAt = now;
      logEntry = found;
    } else {
      logEntry = {
        id: `wa_${crypto.randomBytes(6).toString('hex')}`,
        dedupeKey: params.dedupeKey,
        eventType: params.eventType,
        recipientRole: params.recipientRole,
        recipientName: params.recipientName,
        senderNumber,
        destinationNumber: params.destinationNumber,
        messagePreview,
        providerMode: store.whatsappConfig.providerMode,
        status: 'queued',
        attempts: 1,
        lastError: '',
        providerResponse: '',
        createdAt: now,
        updatedAt: now,
      };
      store.notificationLogs.unshift(logEntry);
    }
  } else {
    logEntry = {
      id: `wa_${crypto.randomBytes(6).toString('hex')}`,
      dedupeKey: params.dedupeKey,
      eventType: params.eventType,
      recipientRole: params.recipientRole,
      recipientName: params.recipientName,
      senderNumber,
      destinationNumber: params.destinationNumber,
      messagePreview,
      providerMode: store.whatsappConfig.providerMode,
      status: 'queued',
      attempts: 1,
      lastError: '',
      providerResponse: '',
      createdAt: now,
      updatedAt: now,
    };
    store.notificationLogs.unshift(logEntry);
  }

  // Honest check: template disabled?
  if (tpl && !tpl.enabled) {
    logEntry.status = 'not_configured';
    logEntry.lastError = 'Template is disabled in Super Admin settings.';
    saveStore(store);
    return logEntry;
  }

  // Honest check: WhatsApp MCP endpoint & credentials missing?
  if (!mcpUrl || !apiToken || !senderNumber) {
    logEntry.status = 'not_configured';
    logEntry.providerMode = 'unconfigured';
    logEntry.lastError =
      'WhatsApp MCP provider not configured. Set WHATSAPP_MCP_URL, WHATSAPP_API_TOKEN, and WHATSAPP_SENDER_NUMBER in server secrets.';
    saveStore(store);
    return logEntry;
  }

  if (!params.destinationNumber) {
    logEntry.status = 'failed';
    logEntry.lastError = 'Destination WhatsApp number is missing.';
    saveStore(store);
    return logEntry;
  }

  try {
    const parsedUrl = new URL(mcpUrl);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      throw new Error('Invalid WHATSAPP_MCP_URL protocol');
    }
    const resp = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      body: JSON.stringify({
        sender: senderNumber,
        to: params.destinationNumber,
        eventType: params.eventType,
        language: params.lang || 'en',
        text: messagePreview,
        reference: params.vars.ref || '',
      }),
      signal: AbortSignal.timeout(8000),
    });

    const bodyText = (await resp.text()).slice(0, 400);
    if (!resp.ok) {
      logEntry.status = 'failed';
      logEntry.lastError = `Provider HTTP ${resp.status}`;
      logEntry.providerResponse = bodyText;
    } else {
      logEntry.status = 'sent';
      logEntry.lastError = '';
      logEntry.providerResponse = bodyText || 'Accepted by provider';
    }
  } catch (err) {
    logEntry.status = 'failed';
    logEntry.lastError = err instanceof Error ? err.message : 'Network error calling WhatsApp MCP';
  }

  logEntry.updatedAt = new Date().toISOString();
  if (store.notificationLogs.length > 500) {
    store.notificationLogs = store.notificationLogs.slice(0, 500);
  }
  saveStore(store);
  return logEntry;
}
