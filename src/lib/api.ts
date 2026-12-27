import { auth } from './firebase';
import type {
  AppointmentStatus,
  ClinicConfig,
  ClinicService,
  DoctorProfile,
  NotificationLog,
  NotificationTemplate,
  PublicAppointment,
  PublicPatientRecord,
  ServerAuditItem,
  SlotOption,
  StaffSession,
  WhatsAppConfig,
} from '../types';

let activeDemoToken: string | null = null;
const DEMO_TOKEN_KEY = 'gencare_demo_session';

export function setDemoSessionToken(token: string | null): void {
  activeDemoToken = token;
  try {
    if (token) sessionStorage.setItem(DEMO_TOKEN_KEY, token);
    else sessionStorage.removeItem(DEMO_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getDemoSessionToken(): string | null {
  if (activeDemoToken) return activeDemoToken;
  try {
    const stored = sessionStorage.getItem(DEMO_TOKEN_KEY);
    if (stored && stored.startsWith('demo.')) {
      activeDemoToken = stored;
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export async function demoLoginStaff(
  email: string,
  password: string,
  portal: 'admin_login' | 'doctor_login'
): Promise<{ token: string; staff: StaffSession; demo: boolean }> {
  const res = await fetch('/api/staff/demo-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, portal }),
  });
  return parseJsonOrThrow(res);
}

async function getStaffHeaders(): Promise<Record<string, string>> {
  const demoTok = getDemoSessionToken();
  if (demoTok) {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${demoTok}`,
    };
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Staff authentication required.');
  }
  const idToken = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `Request failed (${res.status})`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return data as T;
}

// -----------------------------------------------------------------------------
// Public Patient API (NO Account / NO Login Required)
// -----------------------------------------------------------------------------
export async function fetchPublicClinic(): Promise<{
  config: ClinicConfig;
  services: ClinicService[];
  doctors: DoctorProfile[];
}> {
  const res = await fetch('/api/public/clinic');
  return parseJsonOrThrow(res);
}

export async function fetchPublicSlots(
  doctorId: string,
  date: string,
  serviceId: string
): Promise<{ slots: SlotOption[]; durationMin?: number; closedReason?: string }> {
  const qs = new URLSearchParams({ doctorId, date, serviceId }).toString();
  const res = await fetch(`/api/public/slots?${qs}`);
  return parseJsonOrThrow(res);
}

export async function holdPublicSlot(params: {
  doctorId: string;
  date: string;
  startTime: string;
}): Promise<{ holdToken: string; expiresAt: string }> {
  const res = await fetch('/api/public/holds', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow(res);
}

export async function createPublicBooking(payload: {
  fullName: string;
  mobile: string;
  email?: string;
  dateOfBirth?: string;
  sex?: 'female' | 'male' | 'other' | 'undisclosed';
  doctorId: string;
  serviceId: string;
  date: string;
  startTime: string;
  holdToken?: string;
  reason?: string;
  medicalHistory?: string;
  familyHistory?: string;
  priorGeneticTesting?: string;
  referralSource?: string;
  preferredLanguage?: 'en' | 'ur';
  whatsappConsent: boolean;
  privacyConsent: true;
  attachedReport?: { storageRef: string; fileName: string; mimeType: string };
}): Promise<{
  appointment: PublicAppointment;
  accessToken: string;
  manageUrl: string;
  notificationStatus: string;
  notificationNote: string;
}> {
  const res = await fetch('/api/public/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function lookupPublicAppointment(
  referenceNumber: string,
  token: string
): Promise<{
  appointment: PublicAppointment;
  patientInfo: {
    medicalHistory: string;
    familyHistory: string;
    priorGeneticTesting: string;
  } | null;
}> {
  const res = await fetch('/api/public/appointments/lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ referenceNumber, token }),
  });
  return parseJsonOrThrow(res);
}

export async function updatePublicAppointment(payload: {
  referenceNumber: string;
  token: string;
  action: 'cancel' | 'request_reschedule' | 'update_info';
  note?: string;
  newDate?: string;
  newTime?: string;
  additionalInfo?: string;
  attachedReport?: { storageRef: string; fileName: string; mimeType: string };
}): Promise<{ appointment: PublicAppointment }> {
  const res = await fetch('/api/public/appointments/update', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function uploadReportFile(file: File): Promise<{
  storageRef: string;
  fileSizeBytes: number;
  mimeType: string;
  sha256: string;
}> {
  const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Only PDF, PNG, JPEG, and WEBP files are permitted.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('File must be 10 MB or smaller.');
  }
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
  const res = await fetch('/api/reports/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type,
      base64Data,
    }),
  });
  return parseJsonOrThrow(res);
}

export async function downloadProtectedReport(
  storageRef: string,
  downloadName?: string,
  patientAuth?: { ref: string; token: string }
): Promise<void> {
  const headers: Record<string, string> = {};
  let url = `/api/reports/${encodeURIComponent(storageRef)}/download`;
  if (patientAuth) {
    const qs = new URLSearchParams({ ref: patientAuth.ref, token: patientAuth.token }).toString();
    url = `${url}?${qs}`;
  } else {
    const demoTok = getDemoSessionToken();
    if (demoTok) {
      headers.Authorization = `Bearer ${demoTok}`;
    } else if (auth.currentUser) {
      headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
    }
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Download denied.' }));
    throw new Error(err.error || 'Unable to download report.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = downloadName || storageRef;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

// -----------------------------------------------------------------------------
// Protected Staff API (Super Admin & Doctor Only)
// -----------------------------------------------------------------------------
export async function fetchStaffMe(): Promise<{ staff: StaffSession }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/me', { headers });
  return parseJsonOrThrow(res);
}

export async function fetchStaffBookings(): Promise<{ appointments: PublicAppointment[] }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/bookings', { headers });
  return parseJsonOrThrow(res);
}

export async function updateStaffBooking(
  id: string,
  payload: { status?: AppointmentStatus; date?: string; startTime?: string; note?: string }
): Promise<{ appointment: PublicAppointment; whatsappStatus?: string }> {
  const headers = await getStaffHeaders();
  const res = await fetch(`/api/staff/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchStaffPatients(): Promise<{ patients: PublicPatientRecord[] }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/patients', { headers });
  return parseJsonOrThrow(res);
}

export async function fetchStaffDoctors(): Promise<{ doctors: DoctorProfile[] }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/doctors', { headers });
  return parseJsonOrThrow(res);
}

export async function createStaffDoctor(payload: {
  email: string;
  fullName: string;
  fullNameUr?: string;
  specialty?: string;
  specialtyUr?: string;
  credentials?: string;
  bio?: string;
  feePkr?: number;
  consultationDurationMin?: number;
  bufferMin?: number;
  workingDays?: string[];
  startHour?: string;
  endHour?: string;
  breakStart?: string;
  breakEnd?: string;
}): Promise<{ doctor: DoctorProfile }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/doctors', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function updateStaffDoctor(
  id: string,
  payload: Partial<Pick<DoctorProfile, 'active' | 'feePkr' | 'specialty' | 'email' | 'canManageOwnAvailability' | 'startHour' | 'endHour' | 'leaveDates'>>
): Promise<{ doctor: DoctorProfile }> {
  const headers = await getStaffHeaders();
  const res = await fetch(`/api/staff/doctors/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchStaffConfig(): Promise<{ config: ClinicConfig; services: ClinicService[] }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/config', { headers });
  return parseJsonOrThrow(res);
}

export async function saveStaffConfig(config: Partial<ClinicConfig>): Promise<{ config: ClinicConfig }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/config', {
    method: 'PUT',
    headers,
    body: JSON.stringify({ config }),
  });
  return parseJsonOrThrow(res);
}

export async function fetchWhatsAppConfig(): Promise<{
  whatsappConfig: WhatsAppConfig;
  templates: NotificationTemplate[];
}> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/whatsapp/config', { headers });
  return parseJsonOrThrow(res);
}

export async function saveWhatsAppConfig(payload: {
  whatsappConfig?: Partial<Pick<WhatsAppConfig, 'enabled' | 'senderNumber' | 'adminAlertNumber' | 'reminderHoursBefore' | 'retryLimit'>>;
  templates?: NotificationTemplate[];
}): Promise<{ whatsappConfig: WhatsAppConfig; templates: NotificationTemplate[] }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/whatsapp/config', {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchWhatsAppLogs(): Promise<{ logs: NotificationLog[] }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/whatsapp/logs', { headers });
  return parseJsonOrThrow(res);
}

export async function retryWhatsAppLog(id: string): Promise<{ log: NotificationLog }> {
  const headers = await getStaffHeaders();
  const res = await fetch(`/api/staff/whatsapp/logs/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
    headers,
  });
  return parseJsonOrThrow(res);
}

export async function sendWhatsAppTest(destinationNumber: string): Promise<{ log: NotificationLog }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/whatsapp/test', {
    method: 'POST',
    headers,
    body: JSON.stringify({ destinationNumber }),
  });
  return parseJsonOrThrow(res);
}

export async function fetchServerAuditLogs(): Promise<{ logs: ServerAuditItem[] }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/staff/audit', { headers });
  return parseJsonOrThrow(res);
}

export async function askStaffAssistant(
  question: string,
  clinicSnapshot: string
): Promise<{ answer: string }> {
  const headers = await getStaffHeaders();
  const res = await fetch('/api/ai/admin-assistant', {
    method: 'POST',
    headers,
    body: JSON.stringify({ question, clinicSnapshot }),
  });
  return parseJsonOrThrow(res);
}
