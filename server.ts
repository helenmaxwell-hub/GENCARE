import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  addServerAudit,
  buildTimeSlots,
  computeEndTime,
  dispatchWhatsAppNotification,
  generateMrn,
  generateReference,
  hashToken,
  loadStore,
  makeSlotKey,
  pruneExpiredHolds,
  saveStore,
  verifyTokenHash,
  type AppointmentStatus,
  type DoctorProfile,
  type PublicAppointment,
} from './server/store.ts';
import { registerHmsRoutes } from './server/hmsRoutes.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const UPLOAD_DIR = path.resolve(process.cwd(), 'secure_uploads');
const SUPER_ADMIN_EMAIL = 'helenmaxwell802@gmail.com';
const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_REPORT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const EXT_BY_MIME: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

// -----------------------------------------------------------------------------
// Simple Sliding-Window Rate Limiter for Public Endpoints
// -----------------------------------------------------------------------------
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxHits: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'anon'}:${req.path}`;
    const now = Date.now();
    const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxHits) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    list.push(now);
    rateBuckets.set(key, list);
    next();
  };
}

// -----------------------------------------------------------------------------
// Firebase ID Token Cryptographic Verification (Google JWKS, Zero IAM Needed)
// -----------------------------------------------------------------------------
let cachedJwks: { keys: Array<{ kid: string; n: string; e: string; kty: string }>; fetchedAt: number } | null = null;

async function getGoogleJwks() {
  if (cachedJwks && Date.now() - cachedJwks.fetchedAt < 60 * 60 * 1000) {
    return cachedJwks.keys;
  }
  const resp = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!resp.ok) throw new Error('Unable to fetch Firebase public keys');
  const json = (await resp.json()) as { keys: Array<{ kid: string; n: string; e: string; kty: string }> };
  cachedJwks = { keys: json.keys || [], fetchedAt: Date.now() };
  return cachedJwks.keys;
}

interface VerifiedStaff {
  uid: string;
  email: string;
  name: string;
  role: 'super_admin' | 'doctor';
  doctorId?: string;
}

async function verifyFirebaseIdToken(token: string): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
}> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const [headerB64, payloadB64, sigB64] = parts;

  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as { kid?: string; alg?: string };
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Unsupported token algorithm');

  const keys = await getGoogleJwks();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('Signing key not found');

  const publicKey = crypto.createPublicKey({ key: jwk as crypto.JsonWebKey, format: 'jwk' });
  const data = Buffer.from(`${headerB64}.${payloadB64}`);
  const signature = Buffer.from(sigB64, 'base64url');
  const valid = crypto.verify('RSA-SHA256', data, publicKey, signature);
  if (!valid) throw new Error('Invalid token signature');

  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Record<string, unknown>;
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp < nowSec) throw new Error('Token expired');
  if (payload.aud !== FIREBASE_PROJECT_ID) throw new Error('Invalid token audience');
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) throw new Error('Invalid token issuer');

  return {
    uid: String(payload.user_id || payload.sub || ''),
    email: String(payload.email || '').toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
    name: String(payload.name || payload.email || 'Staff Member'),
  };
}

function resolveStaffRole(email: string, emailVerified: boolean): { role: 'super_admin' | 'doctor'; doctorId?: string } | null {
  if (!emailVerified || !email) return null;
  if (email === SUPER_ADMIN_EMAIL.toLowerCase()) {
    return { role: 'super_admin' };
  }
  const store = loadStore();
  const docMatch = store.doctors.find((d) => d.active && d.email.toLowerCase() === email);
  if (docMatch) {
    return { role: 'doctor', doctorId: docMatch.id };
  }
  return null;
}

// -----------------------------------------------------------------------------
// Optional Demo / Testing Credentials (disable in prod with ENABLE_DEMO_AUTH=false)
// -----------------------------------------------------------------------------
const ENABLE_DEMO_AUTH = String(process.env.ENABLE_DEMO_AUTH || 'true').trim().toLowerCase() !== 'false';
const DEMO_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

const DEMO_ACCOUNTS: Array<{
  email: string;
  passwordHash: string;
  staff: VerifiedStaff;
}> = [
  {
    email: 'admin.demo@gencare.pk',
    passwordHash: hashToken('GenCare@Admin2026'),
    staff: {
      uid: 'demo_super_admin',
      email: 'admin.demo@gencare.pk',
      name: 'Demo Super Admin',
      role: 'super_admin',
    },
  },
  {
    email: 'dr.ayesha@gencare.pk',
    passwordHash: hashToken('GenCare@Doctor2026'),
    staff: {
      uid: 'demo_dr_ayesha',
      email: 'dr.ayesha@gencare.pk',
      name: 'Dr. Ayesha Tariq (Demo)',
      role: 'doctor',
      doctorId: 'doc_ayesha_tariq',
    },
  },
];

function signDemoToken(staff: VerifiedStaff): string {
  const payload = {
    ...staff,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', DEMO_SESSION_SECRET).update(encoded).digest('base64url');
  return `demo.${encoded}.${sig}`;
}

function verifyDemoToken(token: string): VerifiedStaff | null {
  if (!ENABLE_DEMO_AUTH || !token.startsWith('demo.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', DEMO_SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as VerifiedStaff & { exp?: number };
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (payload.role !== 'super_admin' && payload.role !== 'doctor') return null;
    return {
      uid: payload.uid,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      doctorId: payload.doctorId,
    };
  } catch {
    return null;
  }
}

type AuthedRequest = Request & { staff?: VerifiedStaff };

async function requireStaff(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Staff authentication required.' });
      return;
    }
    const token = authHeader.slice(7).trim();

    if (token.startsWith('demo.')) {
      const demoStaff = verifyDemoToken(token);
      if (!demoStaff) {
        res.status(401).json({ error: 'Invalid or expired test session.' });
        return;
      }
      req.staff = demoStaff;
      next();
      return;
    }

    const verified = await verifyFirebaseIdToken(token);
    const resolved = resolveStaffRole(verified.email, verified.emailVerified);
    if (!resolved) {
      res.status(403).json({
        error: 'This account is not authorized for the staff portal. Contact the Super Admin to activate your doctor email.',
      });
      return;
    }
    req.staff = {
      uid: verified.uid,
      email: verified.email,
      name: verified.name,
      role: resolved.role,
      doctorId: resolved.doctorId,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired staff session.' });
  }
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.staff || req.staff.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin privileges required.' });
    return;
  }
  next();
}

function stripSensitiveApptFields(a: PublicAppointment) {
  const { accessTokenHash: _h, ...safe } = a;
  return safe;
}

// -----------------------------------------------------------------------------
// Zod Validation Schemas
// -----------------------------------------------------------------------------
const publicBookingSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  mobile: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(180).optional().or(z.literal('')),
  dateOfBirth: z.string().trim().max(20).optional().default(''),
  sex: z.enum(['female', 'male', 'other', 'undisclosed']).optional().default('undisclosed'),
  doctorId: z.string().trim().min(2).max(128),
  serviceId: z.string().trim().min(2).max(128),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  holdToken: z.string().max(120).optional(),
  reason: z.string().trim().max(600).optional().default(''),
  medicalHistory: z.string().trim().max(1500).optional().default(''),
  familyHistory: z.string().trim().max(1500).optional().default(''),
  priorGeneticTesting: z.string().trim().max(1000).optional().default(''),
  referralSource: z.string().trim().max(200).optional().default(''),
  preferredLanguage: z.enum(['en', 'ur']).optional().default('en'),
  whatsappConsent: z.boolean(),
  privacyConsent: z.literal(true),
  attachedReport: z
    .object({
      storageRef: z.string().regex(/^rep_[a-f0-9]{32}\.(pdf|png|jpg|webp)$/),
      fileName: z.string().max(180),
      mimeType: z.string().max(80),
    })
    .optional(),
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'gencare', version: '3.0' });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC PATIENT API (NO ACCOUNT, NO PASSWORD, NO LOGIN REQUIRED)
  // ---------------------------------------------------------------------------
  app.get('/api/public/clinic', (_req: Request, res: Response) => {
    const store = loadStore();
    const publicDoctors = store.doctors
      .filter((d) => d.active)
      .map(({ email: _e, ...safe }) => safe);
    res.json({
      config: {
        clinicName: store.config.clinicName,
        clinicNameUr: store.config.clinicNameUr,
        taglineEn: store.config.taglineEn,
        taglineUr: store.config.taglineUr,
        timezone: store.config.timezone,
        currency: store.config.currency,
        address: store.config.address,
        phone: store.config.phone,
        whatsappSenderNumber: store.config.whatsappSenderNumber,
        email: store.config.email,
        minAdvanceBookingHours: store.config.minAdvanceBookingHours,
        maxAdvanceBookingDays: store.config.maxAdvanceBookingDays,
        allowSameDayBooking: store.config.allowSameDayBooking,
        requireApproval: store.config.requireApproval,
        cancellationHoursBefore: store.config.cancellationHoursBefore,
        rescheduleHoursBefore: store.config.rescheduleHoursBefore,
        workingStartHour: store.config.workingStartHour,
        workingEndHour: store.config.workingEndHour,
        holidays: store.config.holidays,
        defaultLanguage: store.config.defaultLanguage,
      },
      services: store.services.filter((s) => s.active),
      doctors: publicDoctors,
    });
  });

  app.get('/api/public/slots', rateLimit(60, 60_000), (req: Request, res: Response) => {
    const doctorId = sanitizeString(req.query.doctorId, 128);
    const date = sanitizeString(req.query.date, 20);
    const serviceId = sanitizeString(req.query.serviceId, 128);

    if (!doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Valid doctorId and date (YYYY-MM-DD) are required.' });
      return;
    }

    const store = loadStore();
    pruneExpiredHolds(store);

    const doctor = store.doctors.find((d) => d.id === doctorId && d.active);
    if (!doctor) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }

    if (store.config.holidays.includes(date)) {
      res.json({ slots: [], closedReason: 'holiday' });
      return;
    }
    if (doctor.leaveDates.includes(date)) {
      res.json({ slots: [], closedReason: 'doctor_leave' });
      return;
    }

    const weekdayMap = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayName = weekdayMap[new Date(`${date}T12:00:00Z`).getUTCDay()];
    if (!doctor.workingDays.includes(dayName)) {
      res.json({ slots: [], closedReason: 'non_working_day' });
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (date < todayStr || (date === todayStr && !store.config.allowSameDayBooking)) {
      res.json({ slots: [], closedReason: 'booking_window' });
      return;
    }

    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + store.config.maxAdvanceBookingDays);
    if (date > maxDate.toISOString().slice(0, 10)) {
      res.json({ slots: [], closedReason: 'beyond_max_advance' });
      return;
    }

    const svc = store.services.find((s) => s.id === serviceId && s.active);
    const durationMin = svc?.durationMin || doctor.consultationDurationMin;
    const rawSlots = buildTimeSlots(
      doctor.startHour,
      doctor.endHour,
      durationMin,
      doctor.bufferMin,
      doctor.breakStart,
      doctor.breakEnd
    );

    const activeBooked = new Set(
      store.appointments
        .filter((a) => a.doctorId === doctorId && a.date === date && a.status !== 'cancelled')
        .map((a) => a.startTime)
    );
    const activeHolds = new Set(
      store.holds
        .filter((h) => h.doctorId === doctorId && h.date === date)
        .map((h) => h.startTime)
    );

    const slots = rawSlots.map((time) => ({
      time,
      endTime: computeEndTime(time, durationMin),
      available: !activeBooked.has(time) && !activeHolds.has(time),
    }));

    res.json({ slots, durationMin });
  });

  app.post('/api/public/holds', rateLimit(20, 60_000), (req: Request, res: Response) => {
    const doctorId = sanitizeString(req.body?.doctorId, 128);
    const date = sanitizeString(req.body?.date, 20);
    const startTime = sanitizeString(req.body?.startTime, 10);
    if (!doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startTime)) {
      res.status(400).json({ error: 'Invalid slot parameters.' });
      return;
    }

    const store = loadStore();
    pruneExpiredHolds(store);
    const slotKey = makeSlotKey(doctorId, date, startTime);

    const alreadyBooked = store.appointments.some(
      (a) => a.slotKey === slotKey && a.status !== 'cancelled'
    );
    if (alreadyBooked) {
      res.status(409).json({ error: 'This slot is already reserved.' });
      return;
    }
    const existingHold = store.holds.find((h) => h.slotKey === slotKey);
    if (existingHold) {
      res.status(409).json({ error: 'This slot is temporarily held by another patient.' });
      return;
    }

    const holdToken = crypto.randomBytes(12).toString('hex');
    const expiresAtMs = Date.now() + 5 * 60 * 1000;
    store.holds.push({ slotKey, doctorId, date, startTime, holdToken, expiresAtMs });
    saveStore(store);

    res.json({ holdToken, expiresAt: new Date(expiresAtMs).toISOString() });
  });

  app.post('/api/public/bookings', rateLimit(15, 60_000), async (req: Request, res: Response) => {
    const parsed = publicBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required booking fields.', details: parsed.error.flatten() });
      return;
    }

    const data = parsed.data;
    const store = loadStore();
    pruneExpiredHolds(store);

    const doctor = store.doctors.find((d) => d.id === data.doctorId && d.active);
    const service = store.services.find((s) => s.id === data.serviceId && s.active);
    if (!doctor || !service) {
      res.status(404).json({ error: 'Selected doctor or service is unavailable.' });
      return;
    }

    const slotKey = makeSlotKey(doctor.id, data.date, data.startTime);
    const slotTaken = store.appointments.some(
      (a) => a.slotKey === slotKey && a.status !== 'cancelled'
    );
    if (slotTaken) {
      res.status(409).json({ error: 'This appointment slot was just booked. Please choose another time.' });
      return;
    }

    const otherHold = store.holds.find((h) => h.slotKey === slotKey && h.holdToken !== data.holdToken);
    if (otherHold) {
      res.status(409).json({ error: 'This slot is currently held. Please select another time.' });
      return;
    }

    // Consume hold if provided
    store.holds = store.holds.filter((h) => h.slotKey !== slotKey);

    const now = new Date().toISOString();
    const normMobile = data.mobile.replace(/\D/g, '').slice(-9);
    const existingPatient = store.patients.find(
      (p) => p.mobile.replace(/\D/g, '').slice(-9) === normMobile && normMobile.length >= 7
    );
    const nameMatch = store.patients.find(
      (p) => p.fullName.toLowerCase() === data.fullName.toLowerCase()
    );
    const duplicateFlag = Boolean(nameMatch && (!existingPatient || existingPatient.id !== nameMatch.id));

    let patient = existingPatient;
    if (!patient) {
      patient = {
        id: `pt_${crypto.randomBytes(6).toString('hex')}`,
        mrn: generateMrn(),
        fullName: data.fullName,
        mobile: data.mobile,
        email: data.email || '',
        dateOfBirth: data.dateOfBirth,
        sex: data.sex,
        address: '',
        emergencyContact: '',
        referralSource: data.referralSource,
        presentingConcern: data.reason,
        medicalHistory: data.medicalHistory,
        familyHistory: data.familyHistory,
        priorGeneticTesting: data.priorGeneticTesting,
        preferredLanguage: data.preferredLanguage,
        whatsappConsent: data.whatsappConsent,
        privacyConsent: true,
        duplicateFlag,
        createdAt: now,
        updatedAt: now,
      };
      store.patients.unshift(patient);
    } else {
      patient.presentingConcern = data.reason || patient.presentingConcern;
      if (data.medicalHistory) patient.medicalHistory = data.medicalHistory;
      if (data.familyHistory) patient.familyHistory = data.familyHistory;
      if (data.priorGeneticTesting) patient.priorGeneticTesting = data.priorGeneticTesting;
      patient.whatsappConsent = data.whatsappConsent;
      patient.updatedAt = now;
    }

    const referenceNumber = generateReference();
    const accessToken = crypto.randomBytes(20).toString('hex');
    const expiresDate = new Date(`${data.date}T23:59:59Z`);
    expiresDate.setDate(expiresDate.getDate() + 14);

    const status: AppointmentStatus = store.config.requireApproval ? 'pending' : 'confirmed';
    const appointment: PublicAppointment = {
      id: `apt_${crypto.randomBytes(6).toString('hex')}`,
      referenceNumber,
      accessTokenHash: hashToken(accessToken),
      accessTokenExpiresAt: expiresDate.toISOString(),
      patientId: patient.id,
      patientName: patient.fullName,
      patientMobile: patient.mobile,
      patientEmail: patient.email,
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      serviceId: service.id,
      serviceName: service.nameEn,
      date: data.date,
      startTime: data.startTime,
      endTime: computeEndTime(data.startTime, service.durationMin),
      durationMin: service.durationMin,
      slotKey,
      status,
      feePkr: service.feePkr,
      reason: data.reason,
      additionalInfo: '',
      missingDocuments: data.attachedReport ? [] : ['Prior laboratory or referral report (optional if unavailable)'],
      attachedReportRefs: data.attachedReport
        ? [{ ...data.attachedReport, uploadedAt: now }]
        : [],
      whatsappConsent: data.whatsappConsent,
      history: [
        {
          timestamp: now,
          actor: 'Patient (Public Website)',
          action: status === 'pending' ? 'booking_requested' : 'booking_confirmed',
          note: `Booked ${service.nameEn} with ${doctor.fullName}`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    store.appointments.unshift(appointment);
    addServerAudit(
      store,
      'public-patient',
      'patient',
      'public_booking_created',
      'appointments',
      appointment.referenceNumber,
      `New public booking for ${doctor.fullName} on ${data.date} ${data.startTime}`
    );
    saveStore(store);

    // Queue WhatsApp MCP notification honestly
    let notificationLog = null;
    if (data.whatsappConsent) {
      notificationLog = await dispatchWhatsAppNotification(store, {
        dedupeKey: `${appointment.id}:booking_received`,
        eventType: status === 'confirmed' ? 'booking_confirmed' : 'booking_received',
        recipientRole: 'patient',
        recipientName: patient.fullName,
        destinationNumber: patient.mobile,
        lang: data.preferredLanguage,
        vars: {
          ref: referenceNumber,
          doctor: doctor.fullName,
          date: data.date,
          time: data.startTime,
        },
      });
    }

    res.status(201).json({
      appointment: stripSensitiveApptFields(appointment),
      accessToken,
      manageUrl: `${process.env.APP_URL || ''}/?ref=${encodeURIComponent(referenceNumber)}&token=${encodeURIComponent(accessToken)}#manage`,
      notificationStatus: notificationLog?.status || 'consent_not_given',
      notificationNote: notificationLog?.lastError || '',
    });
  });

  app.post('/api/public/appointments/lookup', rateLimit(20, 60_000), (req: Request, res: Response) => {
    const referenceNumber = sanitizeString(req.body?.referenceNumber, 40).toUpperCase();
    const token = sanitizeString(req.body?.token, 120);
    if (!referenceNumber || !token) {
      res.status(400).json({ error: 'Appointment reference number and secure access token are required.' });
      return;
    }

    const store = loadStore();
    const appt = store.appointments.find((a) => a.referenceNumber === referenceNumber);
    if (!appt || !verifyTokenHash(token, appt.accessTokenHash)) {
      res.status(403).json({ error: 'Invalid appointment reference or access token.' });
      return;
    }
    if (new Date(appt.accessTokenExpiresAt).getTime() < Date.now()) {
      res.status(410).json({ error: 'This secure appointment link has expired. Please call the clinic.' });
      return;
    }

    const patient = store.patients.find((p) => p.id === appt.patientId);
    res.json({
      appointment: stripSensitiveApptFields(appt),
      patientInfo: patient
        ? {
            medicalHistory: patient.medicalHistory,
            familyHistory: patient.familyHistory,
            priorGeneticTesting: patient.priorGeneticTesting,
          }
        : null,
    });
  });

  app.patch('/api/public/appointments/update', rateLimit(20, 60_000), async (req: Request, res: Response) => {
    const referenceNumber = sanitizeString(req.body?.referenceNumber, 40).toUpperCase();
    const token = sanitizeString(req.body?.token, 120);
    const action = sanitizeString(req.body?.action, 40);

    const store = loadStore();
    const appt = store.appointments.find((a) => a.referenceNumber === referenceNumber);
    if (!appt || !verifyTokenHash(token, appt.accessTokenHash)) {
      res.status(403).json({ error: 'Invalid appointment reference or access token.' });
      return;
    }

    const now = new Date().toISOString();
    if (action === 'cancel') {
      if (['completed', 'cancelled', 'no_show'].includes(appt.status)) {
        res.status(400).json({ error: 'This appointment cannot be cancelled in its current status.' });
        return;
      }
      appt.status = 'cancelled';
      appt.history.push({ timestamp: now, actor: 'Patient (Secure Link)', action: 'cancelled', note: sanitizeString(req.body?.note, 300) || 'Cancelled by patient' });
      appt.updatedAt = now;
      saveStore(store);

      if (appt.whatsappConsent) {
        await dispatchWhatsAppNotification(store, {
          dedupeKey: `${appt.id}:cancelled_patient`,
          eventType: 'booking_cancelled',
          recipientRole: 'patient',
          recipientName: appt.patientName,
          destinationNumber: appt.patientMobile,
          vars: { ref: appt.referenceNumber, doctor: appt.doctorName, date: appt.date, time: appt.startTime },
        });
      }
      res.json({ appointment: stripSensitiveApptFields(appt) });
      return;
    }

    if (action === 'request_reschedule') {
      const newDate = sanitizeString(req.body?.newDate, 20);
      const newTime = sanitizeString(req.body?.newTime, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !/^\d{2}:\d{2}$/.test(newTime)) {
        res.status(400).json({ error: 'Valid requested date and time are required.' });
        return;
      }
      appt.status = 'reschedule_requested';
      appt.requestedNewDate = newDate;
      appt.requestedNewTime = newTime;
      appt.history.push({ timestamp: now, actor: 'Patient (Secure Link)', action: 'reschedule_requested', note: `Requested ${newDate} at ${newTime}` });
      appt.updatedAt = now;
      saveStore(store);
      res.json({ appointment: stripSensitiveApptFields(appt) });
      return;
    }

    if (action === 'update_info') {
      const additionalInfo = sanitizeString(req.body?.additionalInfo, 1200);
      appt.additionalInfo = additionalInfo;
      if (req.body?.attachedReport?.storageRef) {
        const ref = sanitizeString(req.body.attachedReport.storageRef, 80);
        if (/^rep_[a-f0-9]{32}\.(pdf|png|jpg|webp)$/.test(ref)) {
          appt.attachedReportRefs.push({
            storageRef: ref,
            fileName: sanitizeString(req.body.attachedReport.fileName, 180) || ref,
            mimeType: sanitizeString(req.body.attachedReport.mimeType, 80) || 'application/pdf',
            uploadedAt: now,
          });
          appt.missingDocuments = [];
        }
      }
      appt.history.push({ timestamp: now, actor: 'Patient (Secure Link)', action: 'info_updated', note: 'Updated pre-visit notes or report attachment' });
      appt.updatedAt = now;
      saveStore(store);
      res.json({ appointment: stripSensitiveApptFields(appt) });
      return;
    }

    res.status(400).json({ error: 'Unsupported action.' });
  });

  // ---------------------------------------------------------------------------
  // PROTECTED STAFF API (SUPER ADMIN & DOCTOR ONLY — VERIFIED FIREBASE TOKEN)
  // ---------------------------------------------------------------------------
  app.post('/api/staff/demo-login', rateLimit(20, 60_000), (req: Request, res: Response) => {
    if (!ENABLE_DEMO_AUTH) {
      res.status(404).json({ error: 'Demo authentication is disabled.' });
      return;
    }
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const portal = sanitizeString(req.body?.portal, 30);

    const account = DEMO_ACCOUNTS.find((a) => a.email === email);
    if (!account || !password || !verifyTokenHash(password, account.passwordHash)) {
      res.status(401).json({ error: 'Invalid demo email or password.' });
      return;
    }
    if (portal === 'admin_login' && account.staff.role !== 'super_admin') {
      res.status(403).json({ error: 'This demo account is a Doctor. Sign in through the Doctor Portal.' });
      return;
    }
    if (portal === 'doctor_login' && account.staff.role !== 'doctor') {
      res.status(403).json({ error: 'This demo account is a Super Admin. Sign in through the Super Admin Portal.' });
      return;
    }

    const store = loadStore();
    addServerAudit(
      store,
      account.staff.email,
      account.staff.role,
      'demo_staff_login',
      'auth',
      account.staff.uid,
      'Signed in using testing/demo credentials'
    );
    saveStore(store);

    const token = signDemoToken(account.staff);
    res.json({ token, staff: account.staff, demo: true });
  });

  app.get('/api/staff/me', requireStaff, (req: AuthedRequest, res: Response) => {
    res.json({ staff: req.staff });
  });

  app.get('/api/staff/bookings', requireStaff, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const list =
      req.staff?.role === 'super_admin'
        ? store.appointments
        : store.appointments.filter((a) => a.doctorId === req.staff?.doctorId);
    res.json({ appointments: list.map(stripSensitiveApptFields) });
  });

  app.patch('/api/staff/bookings/:id', requireStaff, async (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const appt = store.appointments.find((a) => a.id === req.params.id);
    if (!appt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    if (req.staff?.role === 'doctor' && appt.doctorId !== req.staff.doctorId) {
      res.status(403).json({ error: 'Doctors may only manage their own assigned appointments.' });
      return;
    }

    const now = new Date().toISOString();
    const nextStatus = sanitizeString(req.body?.status, 40) as AppointmentStatus;
    const allowed: AppointmentStatus[] = [
      'pending',
      'confirmed',
      'reschedule_requested',
      'rescheduled',
      'cancelled',
      'checked_in',
      'in_consultation',
      'completed',
      'no_show',
    ];
    if (nextStatus && allowed.includes(nextStatus)) {
      appt.status = nextStatus;
    }
    if (req.body?.date && req.body?.startTime && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date) && /^\d{2}:\d{2}$/.test(req.body.startTime)) {
      const nextKey = makeSlotKey(appt.doctorId, req.body.date, req.body.startTime);
      const conflict = store.appointments.some((other) => other.id !== appt.id && other.slotKey === nextKey && other.status !== 'cancelled');
      if (conflict) {
        res.status(409).json({ error: 'Target slot is already occupied.' });
        return;
      }
      appt.date = req.body.date;
      appt.startTime = req.body.startTime;
      appt.endTime = computeEndTime(req.body.startTime, appt.durationMin);
      appt.slotKey = nextKey;
    }
    appt.history.push({
      timestamp: now,
      actor: `${req.staff?.email} (${req.staff?.role})`,
      action: `status_${appt.status}`,
      note: sanitizeString(req.body?.note, 300) || `Updated status to ${appt.status}`,
    });
    appt.updatedAt = now;

    addServerAudit(store, req.staff!.email, req.staff!.role, 'update_booking', 'appointments', appt.referenceNumber, `Set status=${appt.status}`);
    saveStore(store);

    // Trigger WhatsApp MCP status update honestly
    let waStatus: string | undefined;
    if (appt.whatsappConsent && ['confirmed', 'cancelled', 'rescheduled'].includes(appt.status)) {
      const evt =
        appt.status === 'confirmed'
          ? 'booking_confirmed'
          : appt.status === 'cancelled'
            ? 'booking_cancelled'
            : 'booking_rescheduled';
      const log = await dispatchWhatsAppNotification(store, {
        dedupeKey: `${appt.id}:${evt}:${appt.date}_${appt.startTime}`,
        eventType: evt,
        recipientRole: 'patient',
        recipientName: appt.patientName,
        destinationNumber: appt.patientMobile,
        vars: { ref: appt.referenceNumber, doctor: appt.doctorName, date: appt.date, time: appt.startTime },
      });
      waStatus = log.status;
    }

    res.json({ appointment: stripSensitiveApptFields(appt), whatsappStatus: waStatus });
  });

  app.get('/api/staff/patients', requireStaff, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    if (req.staff?.role === 'super_admin') {
      res.json({ patients: store.patients });
      return;
    }
    const myPatIds = new Set(
      store.appointments.filter((a) => a.doctorId === req.staff?.doctorId).map((a) => a.patientId)
    );
    res.json({ patients: store.patients.filter((p) => myPatIds.has(p.id)) });
  });

  app.get('/api/staff/doctors', requireStaff, (_req: AuthedRequest, res: Response) => {
    const store = loadStore();
    res.json({ doctors: store.doctors });
  });

  app.post('/api/staff/doctors', requireStaff, requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const fullName = sanitizeString(req.body?.fullName, 120);
    if (!email || !fullName) {
      res.status(400).json({ error: 'Doctor email and full name are required.' });
      return;
    }
    const now = new Date().toISOString();
    const newDoc: DoctorProfile = {
      id: `doc_${crypto.randomBytes(5).toString('hex')}`,
      email,
      fullName,
      fullNameUr: sanitizeString(req.body?.fullNameUr, 140) || fullName,
      specialty: sanitizeString(req.body?.specialty, 140) || 'Clinical Genetics',
      specialtyUr: sanitizeString(req.body?.specialtyUr, 160) || 'کلینیکل جینیات',
      credentials: sanitizeString(req.body?.credentials, 180),
      bio: sanitizeString(req.body?.bio, 600),
      feePkr: Math.max(0, Number(req.body?.feePkr || 6000)),
      consultationDurationMin: Math.max(15, Math.min(120, Number(req.body?.consultationDurationMin || 30))),
      bufferMin: Math.max(0, Math.min(45, Number(req.body?.bufferMin || 10))),
      photoUrl: '',
      workingDays: Array.isArray(req.body?.workingDays) ? req.body.workingDays.slice(0, 7) : ['mon', 'tue', 'wed', 'thu', 'fri'],
      startHour: sanitizeString(req.body?.startHour, 10) || '09:00',
      endHour: sanitizeString(req.body?.endHour, 10) || '17:00',
      breakStart: sanitizeString(req.body?.breakStart, 10) || '13:00',
      breakEnd: sanitizeString(req.body?.breakEnd, 10) || '14:00',
      leaveDates: [],
      active: true,
      canManageOwnAvailability: true,
      createdAt: now,
      updatedAt: now,
    };
    store.doctors.push(newDoc);
    addServerAudit(store, req.staff!.email, 'super_admin', 'create_doctor', 'doctors', newDoc.id, `Added doctor account ${email}`);
    saveStore(store);
    res.status(201).json({ doctor: newDoc });
  });

  app.patch('/api/staff/doctors/:id', requireStaff, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const docItem = store.doctors.find((d) => d.id === req.params.id);
    if (!docItem) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }
    const isAdmin = req.staff?.role === 'super_admin';
    if (!isAdmin && (!docItem.canManageOwnAvailability || docItem.id !== req.staff?.doctorId)) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    if (isAdmin) {
      if (typeof req.body?.active === 'boolean') docItem.active = req.body.active;
      if (typeof req.body?.feePkr === 'number') docItem.feePkr = Math.max(0, req.body.feePkr);
      if (typeof req.body?.specialty === 'string') docItem.specialty = sanitizeString(req.body.specialty, 140);
      if (typeof req.body?.email === 'string') docItem.email = sanitizeString(req.body.email, 160).toLowerCase();
      if (typeof req.body?.canManageOwnAvailability === 'boolean') docItem.canManageOwnAvailability = req.body.canManageOwnAvailability;
    }
    if (typeof req.body?.startHour === 'string') docItem.startHour = sanitizeString(req.body.startHour, 10);
    if (typeof req.body?.endHour === 'string') docItem.endHour = sanitizeString(req.body.endHour, 10);
    if (Array.isArray(req.body?.leaveDates)) docItem.leaveDates = req.body.leaveDates.slice(0, 40).map((s: unknown) => sanitizeString(s, 20));
    docItem.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ doctor: docItem });
  });

  app.get('/api/staff/config', requireStaff, requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
    const store = loadStore();
    res.json({ config: store.config, services: store.services });
  });

  app.put('/api/staff/config', requireStaff, requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const b = req.body?.config || req.body || {};
    store.config = {
      ...store.config,
      clinicName: sanitizeString(b.clinicName, 120) || store.config.clinicName,
      clinicNameUr: sanitizeString(b.clinicNameUr, 140) || store.config.clinicNameUr,
      phone: sanitizeString(b.phone, 40),
      email: sanitizeString(b.email, 160),
      address: sanitizeString(b.address, 300),
      timezone: sanitizeString(b.timezone, 64) || 'Asia/Karachi',
      currency: sanitizeString(b.currency, 10) || 'PKR',
      minAdvanceBookingHours: Math.max(0, Math.min(168, Number(b.minAdvanceBookingHours ?? store.config.minAdvanceBookingHours))),
      maxAdvanceBookingDays: Math.max(1, Math.min(365, Number(b.maxAdvanceBookingDays ?? store.config.maxAdvanceBookingDays))),
      allowSameDayBooking: Boolean(b.allowSameDayBooking ?? store.config.allowSameDayBooking),
      requireApproval: Boolean(b.requireApproval ?? store.config.requireApproval),
      cancellationHoursBefore: Math.max(0, Math.min(72, Number(b.cancellationHoursBefore ?? store.config.cancellationHoursBefore))),
      rescheduleHoursBefore: Math.max(0, Math.min(72, Number(b.rescheduleHoursBefore ?? store.config.rescheduleHoursBefore))),
      defaultDurationMin: Math.max(15, Math.min(120, Number(b.defaultDurationMin ?? store.config.defaultDurationMin))),
      defaultBufferMin: Math.max(0, Math.min(60, Number(b.defaultBufferMin ?? store.config.defaultBufferMin))),
      holidays: Array.isArray(b.holidays) ? b.holidays.slice(0, 40).map((s: unknown) => sanitizeString(s, 20)) : store.config.holidays,
      reminderHoursBefore: Math.max(1, Math.min(168, Number(b.reminderHoursBefore ?? store.config.reminderHoursBefore))),
      updatedAt: new Date().toISOString(),
    };
    addServerAudit(store, req.staff!.email, 'super_admin', 'update_config', 'clinicConfig', 'default', 'Updated clinic booking rules and settings');
    saveStore(store);
    res.json({ config: store.config });
  });

  // ---------------------------------------------------------------------------
  // WHATSAPP MCP INTEGRATION ADMIN ROUTES (SUPER ADMIN ONLY)
  // ---------------------------------------------------------------------------
  app.get('/api/staff/whatsapp/config', requireStaff, requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
    const store = loadStore();
    store.whatsappConfig.mcpEndpointConfigured = Boolean(process.env.WHATSAPP_MCP_URL);
    store.whatsappConfig.apiTokenConfigured = Boolean(process.env.WHATSAPP_API_TOKEN);
    res.json({
      whatsappConfig: store.whatsappConfig,
      templates: store.templates,
    });
  });

  app.put('/api/staff/whatsapp/config', requireStaff, requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const wc = req.body?.whatsappConfig;
    if (wc) {
      store.whatsappConfig.enabled = Boolean(wc.enabled);
      store.whatsappConfig.senderNumber = sanitizeString(wc.senderNumber, 30);
      store.whatsappConfig.adminAlertNumber = sanitizeString(wc.adminAlertNumber, 30);
      store.whatsappConfig.reminderHoursBefore = Math.max(1, Math.min(168, Number(wc.reminderHoursBefore || 24)));
      store.whatsappConfig.retryLimit = Math.max(1, Math.min(5, Number(wc.retryLimit || 3)));
      store.whatsappConfig.providerMode = process.env.WHATSAPP_MCP_URL ? 'mcp_webhook' : 'unconfigured';
      store.whatsappConfig.updatedAt = new Date().toISOString();
      store.config.whatsappSenderNumber = store.whatsappConfig.senderNumber;
    }
    if (Array.isArray(req.body?.templates)) {
      for (const incomingTpl of req.body.templates) {
        const match = store.templates.find((t) => t.id === incomingTpl.id);
        if (match) {
          match.enabled = Boolean(incomingTpl.enabled);
          match.bodyEn = sanitizeString(incomingTpl.bodyEn, 600);
          match.bodyUr = sanitizeString(incomingTpl.bodyUr, 600);
        }
      }
    }
    addServerAudit(store, req.staff!.email, 'super_admin', 'update_whatsapp_config', 'whatsapp', 'default', 'Updated WhatsApp sender & templates');
    saveStore(store);
    res.json({ whatsappConfig: store.whatsappConfig, templates: store.templates });
  });

  app.get('/api/staff/whatsapp/logs', requireStaff, requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
    const store = loadStore();
    res.json({ logs: store.notificationLogs.slice(0, 120) });
  });

  app.post('/api/staff/whatsapp/logs/:id/retry', requireStaff, requireSuperAdmin, async (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const existing = store.notificationLogs.find((l) => l.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Notification log not found.' });
      return;
    }
    const updated = await dispatchWhatsAppNotification(store, {
      dedupeKey: existing.dedupeKey,
      eventType: existing.eventType,
      recipientRole: existing.recipientRole,
      recipientName: existing.recipientName,
      destinationNumber: existing.destinationNumber,
      vars: { ref: 'RETRY', doctor: 'Clinic', date: '', time: '' },
      forceRetryLogId: existing.id,
    });
    res.json({ log: updated });
  });

  app.post('/api/staff/whatsapp/test', requireStaff, requireSuperAdmin, async (req: AuthedRequest, res: Response) => {
    const to = sanitizeString(req.body?.destinationNumber, 30);
    if (!to) {
      res.status(400).json({ error: 'Provide a destination test mobile number.' });
      return;
    }
    const store = loadStore();
    const log = await dispatchWhatsAppNotification(store, {
      dedupeKey: `test_${Date.now()}`,
      eventType: 'admin_alert',
      recipientRole: 'super_admin',
      recipientName: 'WhatsApp MCP Test',
      destinationNumber: to,
      vars: { ref: 'TEST-CHECK', date: new Date().toISOString().slice(0, 10), time: 'PKT' },
    });
    res.json({ log });
  });

  app.get('/api/staff/audit', requireStaff, requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
    const store = loadStore();
    res.json({ logs: store.auditLogs.slice(0, 150) });
  });

  // ---------------------------------------------------------------------------
  // Server-Side Genetic Report Vault (PDF / Images only, path-confined)
  // ---------------------------------------------------------------------------
  app.post('/api/reports/upload', rateLimit(20, 60_000), (req: Request, res: Response) => {
    try {
      const fileName = sanitizeString(req.body?.fileName, 180);
      const mimeType = sanitizeString(req.body?.mimeType, 80);
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';

      if (!fileName || !ALLOWED_REPORT_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Only PDF, PNG, JPEG, and WEBP files are permitted.' });
        return;
      }

      const rawBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
      const buffer = Buffer.from(rawBase64, 'base64');

      if (!buffer.length || buffer.length > 10 * 1024 * 1024) {
        res.status(400).json({ error: 'File must be between 1 byte and 10 MB.' });
        return;
      }

      const ext = EXT_BY_MIME[mimeType] || '.bin';
      const storageRef = `rep_${crypto.randomBytes(16).toString('hex')}${ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, storageRef);

      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file destination.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

      res.json({ storageRef, fileSizeBytes: buffer.length, mimeType, sha256 });
    } catch (err) {
      console.error('Report upload error:', err);
      res.status(500).json({ error: 'Unable to store report file.' });
    }
  });

  app.get('/api/reports/:storageRef/download', async (req: Request, res: Response) => {
    try {
      const storageRef = sanitizeString(req.params.storageRef, 80);
      if (!/^rep_[a-f0-9]{32}\.(pdf|png|jpg|webp)$/.test(storageRef)) {
        res.status(400).json({ error: 'Invalid report reference.' });
        return;
      }

      // Require either valid staff bearer token OR matching patient ref+token
      let authorized = false;
      const authHeader = req.headers.authorization || '';
      if (authHeader.startsWith('Bearer ')) {
        const bearerToken = authHeader.slice(7).trim();
        if (bearerToken.startsWith('demo.')) {
          authorized = Boolean(verifyDemoToken(bearerToken));
        } else {
          try {
            const verified = await verifyFirebaseIdToken(bearerToken);
            authorized = Boolean(resolveStaffRole(verified.email, verified.emailVerified));
          } catch {
            authorized = false;
          }
        }
      }
      if (!authorized) {
        const ref = sanitizeString(req.query.ref, 40).toUpperCase();
        const tok = sanitizeString(req.query.token, 120);
        if (ref && tok) {
          const store = loadStore();
          const appt = store.appointments.find((a) => a.referenceNumber === ref);
          if (
            appt &&
            verifyTokenHash(tok, appt.accessTokenHash) &&
            appt.attachedReportRefs.some((r) => r.storageRef === storageRef)
          ) {
            authorized = true;
          }
        }
      }

      if (!authorized) {
        res.status(403).json({ error: 'Authorized staff session or valid appointment link required.' });
        return;
      }

      const targetPath = path.resolve(UPLOAD_DIR, storageRef);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'Report file not found.' });
        return;
      }

      const ext = path.extname(storageRef).toLowerCase();
      const mime =
        ext === '.pdf' ? 'application/pdf' : ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Disposition', `attachment; filename="${storageRef}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(targetPath);
    } catch (err) {
      console.error('Report download error:', err);
      res.status(500).json({ error: 'Unable to retrieve report file.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Server-Side Clinical Draft Assistants (Non-Diagnostic Guardrails)
  // ---------------------------------------------------------------------------
  app.post('/api/ai/preconsult-summary', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'AI summary service is not configured yet.' });
        return;
      }
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a clinical intake documentation formatter for a clinical genetics clinic. ' +
          'Format patient-reported information into a neutral clinician draft labeled "DRAFT — REQUIRES CLINICIAN REVIEW". ' +
          'Never diagnose, never interpret genetic variants, never estimate numerical risk, and never recommend tests or medications.',
        input: JSON.stringify(req.body || {}),
      });
      res.json({ summary: interaction.output_text ?? '' });
    } catch (err) {
      console.error('Pre-consult AI error:', err);
      res.status(500).json({ error: 'Unable to generate structured intake draft.' });
    }
  });

  app.post('/api/ai/plain-instructions', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Instruction simplification service is not configured yet.' });
        return;
      }
      const approvedInstructions = sanitizeString(req.body?.instructions, 1800);
      if (!approvedInstructions) {
        res.status(400).json({ error: 'Please provide clinician-approved instructions.' });
        return;
      }
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'Rewrite clinician-approved instructions in calm plain language in BOTH English and Urdu without adding diagnoses, ' +
          'risk estimates, or unreviewed medical advice. Return JSON with keys "english" and "urdu".',
        input: approvedInstructions,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              english: { type: 'string' },
              urdu: { type: 'string' },
            },
            required: ['english', 'urdu'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({
        english: typeof parsed.english === 'string' ? parsed.english : approvedInstructions,
        urdu: typeof parsed.urdu === 'string' ? parsed.urdu : '',
      });
    } catch (err) {
      console.error('Plain instructions AI error:', err);
      res.status(500).json({ error: 'Unable to draft bilingual instructions.' });
    }
  });

  app.post('/api/ai/admin-assistant', requireStaff, async (req: AuthedRequest, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Administrative assistant is not configured yet.' });
        return;
      }
      const question = sanitizeString(req.body?.question, 800);
      const clinicSnapshot = sanitizeString(req.body?.clinicSnapshot, 3000);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are GENCARE Operational Assistant for authorized staff. Answer strictly using the non-clinical snapshot provided. ' +
          'Never diagnose, prescribe, interpret genetic results, or put medical details in reminder drafts.',
        input: `Question: ${question}\n\nSnapshot:\n${clinicSnapshot}`,
      });
      res.json({ answer: interaction.output_text ?? '' });
    } catch (err) {
      console.error('Admin assistant AI error:', err);
      res.status(500).json({ error: 'Unable to process administrative query.' });
    }
  });

  // Interconnected Multi-Department HMS Platform API
  registerHmsRoutes(app);

  // Ensure unmatched API routes always return JSON 404 instead of SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GENCARE v3.0 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GENCARE server:', err);
  process.exit(1);
});
