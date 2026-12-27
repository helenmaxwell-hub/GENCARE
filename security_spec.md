# GENCARE Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Role Isolation**: Users registering via Google Sign-In default to `patient` role and cannot self-assign `super_admin`, `geneticist`, `counselor`, or `receptionist`.
2. **Super Admin Bootstrap**: Only the verified runtime admin (`helenmaxwell802@gmail.com` with `email_verified == true`) or a user whose server-stored `users/{uid}.role == 'super_admin'` holds administrative privileges.
3. **Receptionist Privacy Boundary**: Receptionists may manage patient registrations, appointments, waiting lists, notifications, and billing, but are strictly denied read/write access to `consultations`, `geneticReports`, `familyMembers`.
4. **Atomic Slot Uniqueness**: `appointmentSlots/{slotKey}` documents prevent double booking; creating a lock document fails if that clinician/date/time slot is already booked.
5. **Immutable Audit Trail**: `auditLogs` records are append-only (`allow update, delete: if false`). Only `super_admin` may list or read audit logs.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on updates.
7. **PII Protection**: Private `users/{uid}` documents are readable only by the owner or `super_admin` (plus authorized clinic lookup for staff management). Public clinician listings live in `clinicians/{clinicianId}` without private contact PII.
8. **No Raw Payment Cards**: `invoices` only store payment method enum and PKR totals, never raw card numbers or CVVs.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Role Escalation (Create)**: Patient sends `{ role: "super_admin", status: "active", ... }` to `/users/{uid}`.
2. **Self-Role Escalation (Update)**: Patient updates their own `/users/{uid}` with `{ role: "geneticist" }`.
3. **Receptionist Reading Clinical Notes**: Receptionist executes `get`/`list` on `/consultations/{id}`.
4. **Receptionist Reading Genetic Reports**: Receptionist executes `get`/`list` on `/geneticReports/{id}`.
5. **Receptionist Reading Family History**: Receptionist executes `get`/`list` on `/familyMembers/{id}`.
6. **Unverified Admin Email Spoof**: Caller with `email: "helenmaxwell802@gmail.com"` and `email_verified: false` tries to update `/clinicSettings/default`.
7. **Shadow Field Injection**: Caller creates `/patients/{id}` with extra ghost field `isClinicallyVerified: true`.
8. **ID Poisoning**: Caller attempts to write `/patients/${"a".repeat(200)}`.
9. **Double Booking Overwrite**: Patient attempts to overwrite existing `/appointmentSlots/doc1_2026-12-28_10-00` via `update`.
10. **Patient Tampering with Clinician Verification**: Patient updates `/geneticReports/{id}` changing `verificationStatus` to `"clinician_reviewed"`.
11. **Audit Log Deletion**: Even `super_admin` attempts `delete` on `/auditLogs/{id}`.
12. **Timestamp Forgery**: Caller creates `/appointments/{id}` with backdated `createdAt: new Date("2020-01-01")`.
