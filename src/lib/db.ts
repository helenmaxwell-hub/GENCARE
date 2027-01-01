import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import type {
  Appointment,
  AppUser,
  Clinician,
  ClinicSettings,
  Consultation,
  FamilyMember,
  FollowUpTask,
  GeneticReport,
  Patient,
  UserRole,
  WaitlistEntry,
} from '../types';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

async function logAuditEvent(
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
// Clinicians & Clinic Settings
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

// -----------------------------------------------------------------------------
// Patients, Appointments & Waitlist (Read)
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

// -----------------------------------------------------------------------------
// Family Members & Pedigree Builder
// -----------------------------------------------------------------------------
export async function fetchFamilyMembers(
  patientId: string,
  role: UserRole,
  uid: string
): Promise<FamilyMember[]> {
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
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `familyMembers/${id}`
    );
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
// Genetic Reports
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
    await logAuditEvent(
      actor,
      'upload_report',
      'geneticReports',
      id,
      `Uploaded ${data.category} report metadata`
    );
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
    await logAuditEvent(
      actor,
      'review_report',
      'geneticReports',
      reportId,
      'Marked report as clinician reviewed'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `geneticReports/${reportId}`);
  }
}

// -----------------------------------------------------------------------------
// Consultations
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
    await logAuditEvent(
      actor,
      'create_consultation',
      'consultations',
      id,
      `Recorded consultation (${data.status})`
    );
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

export async function updateFollowUpStatus(
  id: string,
  status: FollowUpTask['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'followUps', id), { status, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `followUps/${id}`);
  }
}
