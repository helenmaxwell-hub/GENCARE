import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import type {
  Appointment,
  AppointmentStatus,
  AppointmentType,
  AppUser,
  AuditLog,
  Clinician,
  ClinicNotification,
  ClinicSettings,
  Consultation,
  FamilyMember,
  FollowUpTask,
  GeneticReport,
  Invoice,
  Patient,
  PriorityLevel,
  UserRole,
  WaitlistEntry,
} from '../types';

export function makeSlotKey(clinicianId: string, date: string, startTime: string): string {
  return `${clinicianId}_${date}_${startTime.replace(':', '-')}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateMrn(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `GC-${year}-${suffix}`;
}

export function generateInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(10000 + Math.random() * 90000);
  return `INV-${year}-${suffix}`;
}

export function computeEndTime(startTime: string, durationMin: number): string {
  const [hStr, mStr] = startTime.split(':');
  const total = Number(hStr) * 60 + Number(mStr) + durationMin;
  const hh = String(Math.floor(total / 60) % 24).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function generateTimeSlots(
  startHour: string,
  endHour: string,
  durationMin: number,
  bufferMin: number
): string[] {
  const [sh, sm] = startHour.split(':').map(Number);
  const [eh, em] = endHour.split(':').map(Number);
  const startTotal = sh * 60 + (sm || 0);
  const endTotal = eh * 60 + (em || 0);
  const step = Math.max(15, durationMin + bufferMin);
  const slots: string[] = [];
  for (let t = startTotal; t + durationMin <= endTotal; t += step) {
    const hh = String(Math.floor(t / 60)).padStart(2, '0');
    const mm = String(t % 60).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

export function detectDuplicatePatients(
  candidate: { fullName: string; dateOfBirth: string; phone: string },
  existing: Patient[]
): Patient[] {
  const normName = candidate.fullName.trim().toLowerCase().replace(/\s+/g, ' ');
  const normPhone = candidate.phone.replace(/\D/g, '').slice(-9);
  return existing.filter((p) => {
    const pName = p.fullName.trim().toLowerCase().replace(/\s+/g, ' ');
    const pPhone = p.phone.replace(/\D/g, '').slice(-9);
    const sameDob = candidate.dateOfBirth && p.dateOfBirth === candidate.dateOfBirth;
    const samePhone = normPhone.length >= 7 && pPhone === normPhone;
    const sameName = normName.length >= 4 && pName === normName;
    return (sameName && sameDob) || (sameName && samePhone) || (samePhone && sameDob);
  });
}

// -----------------------------------------------------------------------------
// Audit Log Helper
// -----------------------------------------------------------------------------
export async function logAuditEvent(
  actor: AppUser,
  action: string,
  resourceType: string,
  resourceId: string,
  summary: string
): Promise<void> {
  const id = makeId('aud');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: action.slice(0, 80),
      resourceType: resourceType.slice(0, 60),
      resourceId: resourceId.slice(0, 128),
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

// -----------------------------------------------------------------------------
// Public Read: Clinicians & Clinic Settings
// -----------------------------------------------------------------------------
export async function fetchClinicians(): Promise<Clinician[]> {
  try {
    const q = query(collection(db, 'clinicians'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Clinician, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clinicians');
  }
}

export async function fetchClinicSettings(): Promise<ClinicSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'clinicSettings', 'default'));
    return snap.exists() ? (snap.data() as ClinicSettings) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'clinicSettings/default');
  }
}

export async function saveClinicSettings(settings: Omit<ClinicSettings, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'clinicSettings', 'default'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'clinicSettings/default');
  }
}

export async function upsertClinician(clinician: Omit<Clinician, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const path = `clinicians/${clinician.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'clinicians', clinician.id), {
        ...clinician,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'clinicians', clinician.id), {
        ...clinician,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateClinicianSchedule(
  clinicianId: string,
  patch: Pick<Clinician, 'startHour' | 'endHour' | 'workingDays' | 'leaveDates' | 'bio'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'clinicians', clinicianId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clinicians/${clinicianId}`);
  }
}

// -----------------------------------------------------------------------------
// Users (Admin management)
// -----------------------------------------------------------------------------
export async function fetchAllUsers(): Promise<AppUser[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as AppUser) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserRole(
  targetUid: string,
  role: UserRole,
  status: 'active' | 'suspended',
  actor: AppUser
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      status,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'update_user_role', 'users', targetUid, `Set role=${role}, status=${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

// -----------------------------------------------------------------------------
// Patients
// -----------------------------------------------------------------------------
export async function fetchPatients(role: UserRole, uid: string): Promise<Patient[]> {
  try {
    const q =
      role === 'patient'
        ? query(collection(db, 'patients'), where('ownerUserId', '==', uid), limit(20))
        : query(collection(db, 'patients'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Patient, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'patients');
  }
}

export async function createPatient(
  data: Omit<Patient, 'id' | 'createdAt' | 'updatedAt'>,
  actor: AppUser
): Promise<string> {
  const id = makeId('pat');
  try {
    await setDoc(doc(db, 'patients', id), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'create_patient', 'patients', id, `Registered patient ${data.mrn}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `patients/${id}`);
  }
}

export async function updatePatient(
  patientId: string,
  patch: Partial<Omit<Patient, 'id' | 'mrn' | 'createdBy' | 'createdAt' | 'updatedAt'>>,
  actor: AppUser
): Promise<void> {
  try {
    await updateDoc(doc(db, 'patients', patientId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'update_patient', 'patients', patientId, 'Updated patient record fields');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `patients/${patientId}`);
  }
}

// -----------------------------------------------------------------------------
// Appointments (Atomic Transaction Slot Lock)
// -----------------------------------------------------------------------------
export async function fetchAppointments(role: UserRole, uid: string): Promise<Appointment[]> {
  try {
    const q =
      role === 'patient'
        ? query(collection(db, 'appointments'), where('patientUserId', '==', uid), limit(50))
        : query(collection(db, 'appointments'), orderBy('date', 'asc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'appointments');
  }
}

export async function fetchBookedSlotKeys(clinicianId: string, date: string): Promise<string[]> {
  try {
    const q = query(
      collection(db, 'appointmentSlots'),
      where('clinicianId', '==', clinicianId),
      where('date', '==', date),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'appointmentSlots');
  }
}

export async function bookAppointmentAtomic(
  params: {
    patientId: string;
    patientName: string;
    patientUserId?: string;
    clinicianId: string;
    clinicianName: string;
    type: AppointmentType;
    date: string;
    startTime: string;
    durationMin: number;
    feePkr: number;
    priority: PriorityLevel;
    reason?: string;
    preConsultSummary?: string;
    missingDocsFlag?: boolean;
  },
  actor: AppUser
): Promise<{ id: string; slotKey: string }> {
  const apptId = makeId('apt');
  const slotKey = makeSlotKey(params.clinicianId, params.date, params.startTime);
  const endTime = computeEndTime(params.startTime, params.durationMin);

  try {
    await runTransaction(db, async (tx) => {
      const slotRef = doc(db, 'appointmentSlots', slotKey);
      const existingSlot = await tx.get(slotRef);
      if (existingSlot.exists()) {
        throw new Error('SLOT_ALREADY_BOOKED');
      }

      const apptRef = doc(db, 'appointments', apptId);
      tx.set(slotRef, {
        appointmentId: apptId,
        clinicianId: params.clinicianId,
        date: params.date,
        startTime: params.startTime,
        status: 'booked',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const apptPayload: Record<string, unknown> = {
        patientId: params.patientId,
        patientName: params.patientName,
        clinicianId: params.clinicianId,
        clinicianName: params.clinicianName,
        type: params.type,
        date: params.date,
        startTime: params.startTime,
        endTime,
        durationMin: params.durationMin,
        slotKey,
        status: 'scheduled',
        priority: params.priority,
        feePkr: params.feePkr,
        missingDocsFlag: Boolean(params.missingDocsFlag),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.patientUserId) apptPayload.patientUserId = params.patientUserId;
      if (params.reason) apptPayload.reason = params.reason.slice(0, 600);
      if (params.preConsultSummary) apptPayload.preConsultSummary = params.preConsultSummary.slice(0, 2000);

      tx.set(apptRef, apptPayload);
    });

    // Send booking confirmation notification (non-sensitive content)
    await createNotification(
      {
        recipientUserId: params.patientUserId,
        recipientName: params.patientName,
        channel: 'in_app',
        eventType: 'booking_confirmation',
        title: 'Appointment confirmed',
        message: `Visit scheduled with ${params.clinicianName} on ${params.date} at ${params.startTime} (PKT).`,
        status: 'sent',
      },
      actor
    );

    await logAuditEvent(
      actor,
      'book_appointment',
      'appointments',
      apptId,
      `Booked slot ${params.date} ${params.startTime} for ${params.clinicianName}`
    );

    return { id: apptId, slotKey };
  } catch (err) {
    if (err instanceof Error && err.message === 'SLOT_ALREADY_BOOKED') {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `appointments/${apptId}`);
  }
}

export async function updateAppointmentStatus(
  appointment: Appointment,
  newStatus: AppointmentStatus,
  actor: AppUser
): Promise<{ recoveredCandidate?: WaitlistEntry | null }> {
  try {
    await updateDoc(doc(db, 'appointments', appointment.id), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });

    let recoveredCandidate: WaitlistEntry | null = null;
    if (newStatus === 'cancelled') {
      try {
        await deleteDoc(doc(db, 'appointmentSlots', appointment.slotKey));
      } catch {
        // Slot lock may already be cleared
      }

      // Smart Appointment Recovery: find eligible waiting-list entry
      if (actor.role !== 'patient') {
        const wlQuery = query(
          collection(db, 'waitlist'),
          where('clinicianId', '==', appointment.clinicianId),
          where('status', '==', 'waiting'),
          limit(10)
        );
        const wlSnap = await getDocs(wlQuery);
        if (!wlSnap.empty) {
          const entries = wlSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WaitlistEntry, 'id'>) }));
          entries.sort((a, b) => (a.priority === 'priority' ? -1 : b.priority === 'priority' ? 1 : 0));
          recoveredCandidate = entries[0];
          await updateDoc(doc(db, 'waitlist', recoveredCandidate.id), {
            status: 'offered',
            offeredSlotDate: appointment.date,
            offeredSlotTime: appointment.startTime,
            updatedAt: serverTimestamp(),
          });
          await createNotification(
            {
              recipientUserId: recoveredCandidate.patientUserId,
              recipientName: recoveredCandidate.patientName,
              channel: 'sms',
              eventType: 'reminder',
              title: 'Earlier appointment slot available',
              message: `An earlier slot opened with ${appointment.clinicianName} on ${appointment.date} at ${appointment.startTime}. Please confirm with reception.`,
              status: 'sent',
            },
            actor
          );
        }
      }
    }

    await logAuditEvent(
      actor,
      `appointment_${newStatus}`,
      'appointments',
      appointment.id,
      `Updated appointment status to ${newStatus}`
    );

    return { recoveredCandidate };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `appointments/${appointment.id}`);
  }
}

// -----------------------------------------------------------------------------
// Waitlist
// -----------------------------------------------------------------------------
export async function fetchWaitlist(role: UserRole, uid: string): Promise<WaitlistEntry[]> {
  try {
    const q =
      role === 'patient'
        ? query(collection(db, 'waitlist'), where('patientUserId', '==', uid), limit(25))
        : query(collection(db, 'waitlist'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WaitlistEntry, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'waitlist');
  }
}

export async function addToWaitlist(
  data: Omit<WaitlistEntry, 'id' | 'createdAt' | 'updatedAt'>,
  actor: AppUser
): Promise<string> {
  const id = makeId('wl');
  try {
    await setDoc(doc(db, 'waitlist', id), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `waitlist/${id}`);
  }
}

export async function updateWaitlistStatus(
  id: string,
  status: WaitlistEntry['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'waitlist', id), { status, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `waitlist/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Family Members & Pedigree Builder
// -----------------------------------------------------------------------------
export async function fetchFamilyMembers(patientId: string, role: UserRole, uid: string): Promise<FamilyMember[]> {
  try {
    const q =
      role === 'patient'
        ? query(
            collection(db, 'familyMembers'),
            where('patientId', '==', patientId),
            where('patientUserId', '==', uid),
            limit(60)
          )
        : query(collection(db, 'familyMembers'), where('patientId', '==', patientId), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FamilyMember, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'familyMembers');
  }
}

export async function saveFamilyMember(
  member: Omit<FamilyMember, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || makeId('fam');
  try {
    if (existingId) {
      const { createdBy: _cb, patientId: _pid, ...mutable } = member;
      await updateDoc(doc(db, 'familyMembers', id), {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'familyMembers', id), {
        ...member,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `familyMembers/${id}`);
  }
}

export async function removeFamilyMember(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'familyMembers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `familyMembers/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Genetic Reports (Restricted from receptionists)
// -----------------------------------------------------------------------------
export async function fetchGeneticReports(role: UserRole, uid: string): Promise<GeneticReport[]> {
  try {
    const q =
      role === 'patient'
        ? query(collection(db, 'geneticReports'), where('patientUserId', '==', uid), limit(50))
        : query(collection(db, 'geneticReports'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GeneticReport, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'geneticReports');
  }
}

export async function createGeneticReport(
  data: Omit<GeneticReport, 'id' | 'createdAt' | 'updatedAt'>,
  actor: AppUser
): Promise<string> {
  const id = makeId('rep');
  try {
    await setDoc(doc(db, 'geneticReports', id), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'upload_report', 'geneticReports', id, `Uploaded ${data.category} report metadata`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `geneticReports/${id}`);
  }
}

export async function reviewGeneticReport(
  reportId: string,
  clinicalNotes: string,
  reviewedBy: string,
  actor: AppUser
): Promise<void> {
  try {
    await updateDoc(doc(db, 'geneticReports', reportId), {
      verificationStatus: 'clinician_reviewed',
      clinicalNotes: clinicalNotes.slice(0, 1500),
      reviewedBy: reviewedBy.slice(0, 120),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'review_report', 'geneticReports', reportId, 'Marked report as clinician reviewed');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `geneticReports/${reportId}`);
  }
}

// -----------------------------------------------------------------------------
// Consultations (Restricted from receptionists)
// -----------------------------------------------------------------------------
export async function fetchConsultations(role: UserRole, uid: string): Promise<Consultation[]> {
  try {
    const q =
      role === 'patient'
        ? query(
            collection(db, 'consultations'),
            where('patientUserId', '==', uid),
            where('status', 'in', ['signed', 'amended']),
            limit(30)
          )
        : query(collection(db, 'consultations'), orderBy('consultationDate', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'consultations');
  }
}

export async function createConsultation(
  data: Omit<Consultation, 'id' | 'createdAt' | 'updatedAt'>,
  actor: AppUser
): Promise<string> {
  const id = makeId('con');
  try {
    await setDoc(doc(db, 'consultations', id), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'create_consultation', 'consultations', id, `Recorded consultation (${data.status})`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `consultations/${id}`);
  }
}

export async function amendConsultation(
  consultation: Consultation,
  patch: Partial<Consultation>,
  reason: string,
  actor: AppUser
): Promise<void> {
  const entry = `${new Date().toISOString().slice(0, 16)} · ${actor.displayName}: ${reason.slice(0, 140)}`;
  const nextLog = [...(consultation.amendmentLog || []).slice(-18), entry];
  try {
    await updateDoc(doc(db, 'consultations', consultation.id), {
      ...patch,
      status: patch.status || (consultation.status === 'signed' ? 'amended' : consultation.status),
      amendmentLog: nextLog,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'amend_consultation', 'consultations', consultation.id, reason);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `consultations/${consultation.id}`);
  }
}

// -----------------------------------------------------------------------------
// Follow-up Tasks
// -----------------------------------------------------------------------------
export async function fetchFollowUps(role: UserRole, uid: string): Promise<FollowUpTask[]> {
  try {
    const q =
      role === 'patient'
        ? query(collection(db, 'followUps'), where('patientUserId', '==', uid), limit(30))
        : query(collection(db, 'followUps'), orderBy('dueDate', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FollowUpTask, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'followUps');
  }
}

export async function createFollowUp(
  data: Omit<FollowUpTask, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeId('fu');
  try {
    await setDoc(doc(db, 'followUps', id), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `followUps/${id}`);
  }
}

export async function updateFollowUpStatus(id: string, status: FollowUpTask['status']): Promise<void> {
  try {
    await updateDoc(doc(db, 'followUps', id), { status, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `followUps/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Notifications
// -----------------------------------------------------------------------------
export async function fetchNotifications(role: UserRole, uid: string): Promise<ClinicNotification[]> {
  try {
    const q =
      role === 'patient'
        ? query(collection(db, 'notifications'), where('recipientUserId', '==', uid), limit(40))
        : query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClinicNotification, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function createNotification(
  data: Omit<ClinicNotification, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: AppUser
): Promise<string> {
  const id = makeId('ntf');
  try {
    const payload: Record<string, unknown> = {
      recipientName: data.recipientName.slice(0, 120),
      channel: data.channel,
      eventType: data.eventType,
      title: data.title.slice(0, 180),
      message: data.message.slice(0, 600),
      status: data.status,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (data.recipientUserId) payload.recipientUserId = data.recipientUserId;
    await setDoc(doc(db, 'notifications', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), {
      status: 'read',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Billing & Invoices
// -----------------------------------------------------------------------------
export async function fetchInvoices(role: UserRole, uid: string): Promise<Invoice[]> {
  try {
    const q =
      role === 'patient'
        ? query(collection(db, 'invoices'), where('patientUserId', '==', uid), limit(30))
        : query(collection(db, 'invoices'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invoices');
  }
}

export async function createInvoice(
  data: Omit<Invoice, 'id' | 'createdAt' | 'updatedAt'>,
  actor: AppUser
): Promise<string> {
  const id = makeId('inv');
  try {
    await setDoc(doc(db, 'invoices', id), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'create_invoice', 'invoices', id, `Created invoice ${data.invoiceNumber} (PKR ${data.totalPkr})`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invoices/${id}`);
  }
}

export async function updateInvoicePayment(
  id: string,
  patch: Pick<Invoice, 'paidPkr' | 'paymentMethod' | 'status' | 'refundAmountPkr' | 'notes'>,
  actor: AppUser
): Promise<void> {
  try {
    await updateDoc(doc(db, 'invoices', id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent(actor, 'update_invoice', 'invoices', id, `Updated invoice status=${patch.status}, paid=${patch.paidPkr}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invoices/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Explicit One-Time Clinic Setup (Triggered by Super Admin Button Only)
// -----------------------------------------------------------------------------
export const DEFAULT_CLINIC_SETTINGS: Omit<ClinicSettings, 'updatedAt'> = {
  clinicName: 'GENCARE Clinical Genetics Centre',
  clinicNameUr: 'جین کیئر کلینیکل جینیات سینٹر',
  timezone: 'Asia/Karachi',
  currency: 'PKR',
  address: 'Clifton Medical District, Block 4, Karachi, Pakistan',
  phone: '+92 21 3580 4100',
  email: 'appointments@gencare.pk',
  minAdvanceBookingHours: 4,
  maxAdvanceBookingDays: 60,
  defaultDurationMin: 30,
  defaultBufferMin: 10,
  workingStartHour: '09:00',
  workingEndHour: '17:00',
  workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  holidays: ['2026-03-23', '2026-08-14', '2026-12-25'],
  requireApproval: false,
  emailEnabled: true,
  smsEnabled: true,
  whatsappEnabled: true,
  reminderHoursBefore: 24,
};

export const INITIAL_CLINICIANS: Array<Omit<Clinician, 'createdAt' | 'updatedAt'>> = [
  {
    id: 'doc_ayesha_tariq',
    fullName: 'Dr. Ayesha Tariq',
    fullNameUr: 'ڈاکٹر عائشہ طارق',
    role: 'geneticist',
    specialty: 'Clinical Genetics & Dysmorphology',
    specialtyUr: 'کلینیکل جینیات اور بچوں کے موروثی امراض',
    credentials: 'MBBS, FCPS, Fellowship Clinical Genetics',
    bio: 'Leads hereditary pediatric diagnostics, metabolic disorders, and multi-generation pedigree evaluations in Karachi.',
    feePkr: 6500,
    consultationDurationMin: 40,
    bufferMin: 10,
    photoUrl: '/src/assets/images/doctor_portrait_1_1798368678616.jpg',
    workingDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
    startHour: '09:30',
    endHour: '16:30',
    leaveDates: [],
    active: true,
  },
  {
    id: 'doc_salman_qureshi',
    fullName: 'Dr. Salman Qureshi',
    fullNameUr: 'ڈاکٹر سلمان قریشی',
    role: 'geneticist',
    specialty: 'Molecular & Cancer Genetics',
    specialtyUr: 'مالیکیولر اور کینسر جینیات',
    credentials: 'MBBS, PhD Molecular Genetics, ABMG',
    bio: 'Specializes in hereditary cancer syndromes, carrier screening programs, and genomic laboratory report interpretation.',
    feePkr: 7500,
    consultationDurationMin: 30,
    bufferMin: 10,
    photoUrl: '/src/assets/images/doctor_portrait_2_1798368678396.jpg',
    workingDays: ['mon', 'wed', 'thu', 'fri', 'sat'],
    startHour: '10:00',
    endHour: '17:00',
    leaveDates: [],
    active: true,
  },
  {
    id: 'coun_hina_raza',
    fullName: 'Hina Raza, MSc',
    fullNameUr: 'حنا رضا، ایم ایس سی',
    role: 'counselor',
    specialty: 'Prenatal & Reproductive Counseling',
    specialtyUr: 'پری نیٹل اور تولیدی جینیاتی کونسلنگ',
    credentials: 'MSc Genetic Counseling, Certified Counselor',
    bio: 'Provides bilingual English and Urdu genetic counseling, consanguinity risk education, and family follow-up coordination.',
    feePkr: 4000,
    consultationDurationMin: 45,
    bufferMin: 10,
    photoUrl: '/src/assets/images/counselor_portrait_1_1798368679050.jpg',
    workingDays: ['mon', 'tue', 'wed', 'thu', 'sat'],
    startHour: '09:00',
    endHour: '16:00',
    leaveDates: [],
    active: true,
  },
];

export async function initializeClinicWorkspace(actor: AppUser): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'clinicSettings', 'default'), {
    ...DEFAULT_CLINIC_SETTINGS,
    updatedAt: serverTimestamp(),
  });

  for (const c of INITIAL_CLINICIANS) {
    batch.set(doc(db, 'clinicians', c.id), {
      ...c,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const patId = 'pat_demo_sana';
  const famIds = [
    { id: 'fam_g1_m', name: 'M. Siddiqui', relation: 'Paternal Grandfather', generation: 'I', sex: 'M', status: 'unaffected', deceased: true, branch: 'paternal', consanguineous: false, isProband: false, verificationSource: 'patient_reported', condition: '' },
    { id: 'fam_g1_f', name: 'Z. Begum', relation: 'Paternal Grandmother', generation: 'I', sex: 'F', status: 'carrier', deceased: false, branch: 'paternal', consanguineous: false, isProband: false, verificationSource: 'clinically_verified', condition: 'Beta-thalassemia trait' },
    { id: 'fam_g2_f', name: 'Tariq Mahmood', relation: 'Father', generation: 'II', sex: 'M', status: 'carrier', deceased: false, branch: 'paternal', consanguineous: true, isProband: false, verificationSource: 'clinically_verified', condition: 'Carrier confirmed (HbA2 elevated)' },
    { id: 'fam_g2_m', name: 'Saima Tariq', relation: 'Mother', generation: 'II', sex: 'F', status: 'carrier', deceased: false, branch: 'maternal', consanguineous: true, isProband: false, verificationSource: 'patient_reported', condition: 'Reported family history' },
    { id: 'fam_g3_p', name: 'Sana Mahmood', relation: 'Proband', generation: 'III', sex: 'F', status: 'affected', deceased: false, branch: 'proband', consanguineous: false, isProband: true, verificationSource: 'clinically_verified', condition: 'Evaluated for hereditary anemia' },
    { id: 'fam_g3_b', name: 'Bilal Mahmood', relation: 'Brother', generation: 'III', sex: 'M', status: 'unknown', deceased: false, branch: 'proband', consanguineous: false, isProband: false, verificationSource: 'patient_reported', condition: 'Screening pending' },
  ] as const;

  batch.set(doc(db, 'patients', patId), {
    mrn: 'GC-2026-1001',
    fullName: 'Sana Mahmood',
    dateOfBirth: '1998-05-14',
    gender: 'female',
    phone: '+92 300 5550192',
    email: 'sana.mahmood@example.pk',
    address: 'PECHS Block 6, Karachi',
    emergencyContactName: 'Tariq Mahmood',
    emergencyContactPhone: '+92 300 5550190',
    preferredLanguage: 'ur',
    referralSource: 'Dr. Kamran Haider (Hematology)',
    assignedClinicianId: 'doc_ayesha_tariq',
    consentSigned: true,
    consentVersion: 'v2.0',
    bloodGroup: 'B+',
    medicalSummary: 'Referred for three-generation pedigree review and pre-marital genetic counseling.',
    priority: 'priority',
    missingDocuments: ['CBC & Electrophoresis report'],
    duplicateReviewFlag: false,
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const fm of famIds) {
    batch.set(doc(db, 'familyMembers', fm.id), {
      patientId: patId,
      name: fm.name,
      relation: fm.relation,
      generation: fm.generation,
      sex: fm.sex,
      status: fm.status,
      deceased: fm.deceased,
      branch: fm.branch,
      consanguineous: fm.consanguineous,
      isProband: fm.isProband,
      verificationSource: fm.verificationSource,
      condition: fm.condition,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const slotKey = makeSlotKey('doc_ayesha_tariq', today, '11:00');
  batch.set(doc(db, 'appointmentSlots', slotKey), {
    appointmentId: 'apt_demo_1',
    clinicianId: 'doc_ayesha_tariq',
    date: today,
    startTime: '11:00',
    status: 'booked',
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'appointments', 'apt_demo_1'), {
    patientId: patId,
    patientName: 'Sana Mahmood',
    clinicianId: 'doc_ayesha_tariq',
    clinicianName: 'Dr. Ayesha Tariq',
    type: 'initial',
    date: today,
    startTime: '11:00',
    endTime: '11:40',
    durationMin: 40,
    slotKey,
    status: 'confirmed',
    priority: 'priority',
    feePkr: 6500,
    reason: 'Three-generation family history evaluation and carrier counseling',
    missingDocsFlag: true,
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'auditLogs', makeId('aud')), {
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: 'initialize_workspace',
    resourceType: 'clinicSettings',
    resourceId: 'default',
    summary: 'Initialized clinic defaults, clinician roster, and sample patient record',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'initializeClinicWorkspace');
  }
}
