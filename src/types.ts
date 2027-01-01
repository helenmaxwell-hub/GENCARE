export type UserRole =
  | 'super_admin'
  | 'doctor'
  | 'geneticist'
  | 'counselor'
  | 'receptionist'
  | 'patient';

export type StaffRole = 'super_admin' | 'doctor';

export type PortalTarget = 'public' | 'admin_login' | 'doctor_login' | 'dashboards' | 'hms';

export type Language = 'en' | 'ur';

export interface StaffSession {
  uid: string;
  email: string;
  name: string;
  role: StaffRole;
  doctorId?: string;
}

export type AppointmentType =
  | 'initial'
  | 'counseling'
  | 'report_review'
  | 'follow_up';

export type AppointmentStatus =
  | 'scheduled'
  | 'pending'
  | 'confirmed'
  | 'reschedule_requested'
  | 'rescheduled'
  | 'cancelled'
  | 'checked_in'
  | 'in_consultation'
  | 'completed'
  | 'no_show';

export type PriorityLevel = 'routine' | 'priority' | 'urgent_review';

export type ReportCategory =
  | 'molecular'
  | 'chromosomal'
  | 'carrier_screening'
  | 'lab_result'
  | 'referral'
  | 'prior_investigation';

export type PedigreeGeneration = 'I' | 'II' | 'III' | 'IV';
export type PedigreeSex = 'M' | 'F' | 'U';
export type PedigreeStatus = 'affected' | 'unaffected' | 'carrier' | 'unknown';
export type PedigreeBranch = 'maternal' | 'paternal' | 'proband' | 'spouse' | 'descendant';

// -----------------------------------------------------------------------------
// v3.0 Server-Backed Public Booking & Staff Portal Types
// -----------------------------------------------------------------------------
export interface DoctorProfile {
  id: string;
  email?: string;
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
  createdAt?: string;
  updatedAt?: string;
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
  defaultDurationMin?: number;
  defaultBufferMin?: number;
  workingStartHour: string;
  workingEndHour: string;
  workingDays?: string[];
  holidays: string[];
  reminderHoursBefore?: number;
  defaultLanguage: Language;
  retentionDays?: number;
  updatedAt?: string;
}

export interface SlotOption {
  time: string;
  endTime: string;
  available: boolean;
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
  preferredLanguage: Language;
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

export interface AttachedReportRef {
  storageRef: string;
  fileName: string;
  mimeType: string;
  uploadedAt?: string;
}

export interface PublicAppointment {
  id: string;
  referenceNumber: string;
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
  attachedReportRefs: AttachedReportRef[];
  whatsappConsent: boolean;
  requestedNewDate?: string;
  requestedNewTime?: string;
  history: AppointmentHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export type NotificationEventType =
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

export interface NotificationTemplate {
  id: string;
  eventType: NotificationEventType;
  labelEn: string;
  enabled: boolean;
  bodyEn: string;
  bodyUr: string;
}

export interface NotificationLog {
  id: string;
  dedupeKey: string;
  eventType: NotificationEventType;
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

// -----------------------------------------------------------------------------
// Existing Firestore Clinical Records Types (Preserved for Pedigree/Consults)
// -----------------------------------------------------------------------------
export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: 'active' | 'suspended';
  preferredLanguage: Language;
  phone?: string;
  photoURL?: string;
  linkedPatientId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Clinician {
  id: string;
  userId?: string;
  fullName: string;
  fullNameUr?: string;
  role: 'geneticist' | 'counselor';
  specialty: string;
  specialtyUr?: string;
  credentials?: string;
  bio?: string;
  feePkr: number;
  consultationDurationMin: number;
  bufferMin: number;
  photoUrl?: string;
  workingDays?: string[];
  startHour: string;
  endHour: string;
  leaveDates?: string[];
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClinicSettings {
  clinicName: string;
  clinicNameUr?: string;
  timezone: string;
  currency: string;
  address?: string;
  phone?: string;
  email?: string;
  minAdvanceBookingHours: number;
  maxAdvanceBookingDays: number;
  defaultDurationMin: number;
  defaultBufferMin: number;
  workingStartHour: string;
  workingEndHour: string;
  workingDays?: string[];
  holidays?: string[];
  requireApproval?: boolean;
  emailEnabled?: boolean;
  smsEnabled?: boolean;
  whatsappEnabled?: boolean;
  reminderHoursBefore?: number;
  updatedAt?: unknown;
}

export interface Patient {
  id: string;
  mrn: string;
  ownerUserId?: string;
  fullName: string;
  dateOfBirth: string;
  gender: 'female' | 'male' | 'other' | 'undisclosed';
  phone: string;
  email?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  preferredLanguage: Language;
  referralSource?: string;
  assignedClinicianId?: string;
  consentSigned: boolean;
  consentVersion?: string;
  bloodGroup?: string;
  medicalSummary?: string;
  priority: PriorityLevel;
  missingDocuments?: string[];
  duplicateReviewFlag?: boolean;
  mergedIntoPatientId?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  patientUserId?: string;
  clinicianId: string;
  clinicianName: string;
  type: AppointmentType;
  date: string;
  startTime: string;
  endTime: string;
  durationMin: number;
  slotKey: string;
  status: AppointmentStatus;
  priority: PriorityLevel;
  feePkr: number;
  reason?: string;
  preConsultSummary?: string;
  missingDocsFlag?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WaitlistEntry {
  id: string;
  patientId: string;
  patientName: string;
  patientUserId?: string;
  clinicianId: string;
  clinicianName: string;
  appointmentType: AppointmentType;
  preferredDate?: string;
  priority: 'routine' | 'priority';
  status: 'waiting' | 'offered' | 'accepted' | 'expired' | 'removed';
  offeredSlotDate?: string;
  offeredSlotTime?: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyMember {
  id: string;
  patientId: string;
  patientUserId?: string;
  name: string;
  relation: string;
  generation: PedigreeGeneration;
  sex: PedigreeSex;
  status: PedigreeStatus;
  deceased: boolean;
  birthYear?: string;
  condition?: string;
  branch: PedigreeBranch;
  consanguineous: boolean;
  isProband: boolean;
  verificationSource: 'patient_reported' | 'clinically_verified';
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GeneticReport {
  id: string;
  patientId: string;
  patientName: string;
  patientUserId?: string;
  title: string;
  category: ReportCategory;
  laboratoryName?: string;
  reportDate?: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  storageRef?: string;
  verificationStatus: 'pending_review' | 'clinician_reviewed';
  clinicalNotes?: string;
  reviewedBy?: string;
  uploadedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Consultation {
  id: string;
  patientId: string;
  patientName: string;
  patientUserId?: string;
  appointmentId?: string;
  clinicianId?: string;
  clinicianName: string;
  consultationDate: string;
  chiefComplaint: string;
  presentingHistory?: string;
  medicalHistory?: string;
  familyHistorySummary?: string;
  clinicalExamination?: string;
  investigations?: string;
  clinicalAssessment?: string;
  counselingNotes?: string;
  managementPlan?: string;
  referralInfo?: string;
  followUpInstructionsEn?: string;
  followUpInstructionsUr?: string;
  status: 'draft' | 'signed' | 'amended';
  amendmentLog?: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FollowUpTask {
  id: string;
  patientId: string;
  patientName: string;
  patientUserId?: string;
  assignedToName: string;
  title: string;
  taskType: 'report_review' | 'investigation' | 'appointment' | 'counseling' | 'patient_instruction';
  dueDate: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClinicNotification {
  id: string;
  recipientUserId?: string;
  recipientName: string;
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp';
  eventType:
    | 'registration'
    | 'booking_confirmation'
    | 'reminder'
    | 'rescheduled'
    | 'cancelled'
    | 'missing_document'
    | 'follow_up'
    | 'instruction';
  title: string;
  message: string;
  status: 'queued' | 'sent' | 'read';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  patientUserId?: string;
  appointmentId?: string;
  serviceDescription: string;
  consultationFeePkr: number;
  additionalChargesPkr: number;
  discountPkr: number;
  totalPkr: number;
  paidPkr: number;
  paymentMethod: 'cash' | 'bank_transfer' | 'card_pos' | 'easypaisa' | 'jazzcash' | 'pending';
  status: 'unpaid' | 'partial' | 'paid' | 'refunded';
  refundAmountPkr?: number;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  createdAt?: unknown;
}

export type NavRoute =
  | 'dashboard'
  | 'appointments'
  | 'book'
  | 'patients'
  | 'pedigree'
  | 'reports'
  | 'consultations'
  | 'intake'
  | 'followups'
  | 'notifications'
  | 'analytics'
  | 'billing'
  | 'whatsapp'
  | 'staff'
  | 'settings'
  | 'availability'
  | 'leads'
  | 'dashboards';
