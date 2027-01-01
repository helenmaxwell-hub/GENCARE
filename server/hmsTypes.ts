export type HmsPermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export'
  | 'manage';

export type HmsDepartmentCategory = 'core' | 'clinical' | 'diagnostic' | 'support' | 'specialty';

export interface HmsHospitalProfile {
  name: string;
  logoUrl: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  country: string;
  timezone: string;
  currency: string;
  operatingHours: string;
  branches: Array<{ id: string; name: string; address: string; phone: string; active: boolean }>;
  pacsDicomConfigured: boolean;
  whatsappConfigured: boolean;
  updatedAt: string;
}

export interface HmsDepartment {
  id: string;
  code: string;
  name: string;
  category: HmsDepartmentCategory;
  enabled: boolean;
  headName: string;
  description: string;
  location: string;
  updatedAt: string;
}

export interface HmsRole {
  key: string;
  label: string;
  description: string;
  defaultDepartmentId: string;
  system: boolean;
  permissions: Record<string, HmsPermissionAction[]>;
}

export interface HmsUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roleKey: string;
  departmentId: string;
  designation: string;
  phone: string;
  passwordSalt: string;
  passwordHash: string;
  active: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string;
  createdAt: string;
  updatedAt: string;
}

export type HmsPublicUser = Omit<HmsUser, 'passwordSalt' | 'passwordHash'>;

export interface HmsPatient {
  id: string;
  mrn: string;
  fullName: string;
  cnicOrId: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  phone: string;
  email: string;
  address: string;
  bloodGroup: string;
  allergies: string;
  emergencyContact: string;
  status: 'Active' | 'Admitted' | 'Discharged' | 'Inactive';
  registeredBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface HmsAppointment {
  id: string;
  tokenNumber: string;
  patientId: string;
  patientName: string;
  departmentId: string;
  departmentName: string;
  doctorId: string;
  doctorName: string;
  visitType: 'OPD' | 'Walk-in' | 'Follow-up' | 'Referral';
  date: string;
  time: string;
  status:
    | 'Scheduled'
    | 'Checked In'
    | 'Waiting'
    | 'In Consultation'
    | 'Completed'
    | 'Cancelled'
    | 'No Show';
  referralTo: string;
  notes: string;
  fee: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface HmsConsultation {
  id: string;
  patientId: string;
  patientName: string;
  appointmentId: string;
  doctorId: string;
  doctorName: string;
  departmentId: string;
  date: string;
  chiefComplaint: string;
  medicalHistory: string;
  clinicalNotes: string;
  diagnosis: string;
  treatmentPlan: string;
  followUpDate: string;
  referralDepartment: string;
  status: 'Draft' | 'Completed';
  createdAt: string;
  updatedAt: string;
}

export interface HmsPrescriptionItem {
  medicineId: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: number;
  controlled: boolean;
}

export interface HmsPrescription {
  id: string;
  patientId: string;
  patientName: string;
  consultationId: string;
  doctorId: string;
  doctorName: string;
  items: HmsPrescriptionItem[];
  instructions: string;
  status: 'Ordered' | 'Dispensed' | 'Partially Dispensed' | 'Cancelled';
  dispensedBy: string;
  dispensedAt: string;
  createdAt: string;
}

export interface HmsLabTestCatalog {
  id: string;
  code: string;
  name: string;
  category: string;
  specimenType: string;
  collectionInstructions: string;
  method: string;
  resultFormat: 'Numeric' | 'Text' | 'Qualitative';
  unit: string;
  referenceRange: string;
  turnaroundTime: string;
  price: number;
  requiresVerification: boolean;
  active: boolean;
}

export interface HmsLabOrder {
  id: string;
  orderNumber: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  departmentId: string;
  testId: string;
  testCode: string;
  testName: string;
  specimenType: string;
  sampleId: string;
  priority: 'Routine' | 'Urgent' | 'STAT';
  status:
    | 'Requested'
    | 'Sample Collected'
    | 'Processing'
    | 'Rejected'
    | 'Result Entered'
    | 'Verified'
    | 'Approved';
  rejectionReason: string;
  resultValue: string;
  unit: string;
  referenceRange: string;
  qcNote: string;
  verifiedBy: string;
  approvedBy: string;
  price: number;
  billed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HmsImagingProcedure {
  id: string;
  code: string;
  name: string;
  modality: 'X-ray' | 'Ultrasound' | 'CT Scan' | 'MRI' | 'ECG' | 'Echocardiography';
  prepInstructions: string;
  turnaroundTime: string;
  price: number;
  active: boolean;
}

export interface HmsRadiologyOrder {
  id: string;
  orderNumber: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  procedureId: string;
  modality: HmsImagingProcedure['modality'];
  procedureName: string;
  scheduledDate: string;
  prepInstructions: string;
  assignedRadiologist: string;
  status: 'Requested' | 'Scheduled' | 'In Progress' | 'Reported' | 'Verified' | 'Approved';
  reportText: string;
  verifiedBy: string;
  approvedBy: string;
  price: number;
  billed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HmsMedicine {
  id: string;
  code: string;
  genericName: string;
  brandName: string;
  category: string;
  strength: string;
  dosageForm: string;
  route: string;
  manufacturer: string;
  batchNumber: string;
  expiryDate: string;
  purchasePrice: number;
  salePrice: number;
  stockQty: number;
  reorderLevel: number;
  controlled: boolean;
  active: boolean;
}

export interface HmsNursingRecord {
  id: string;
  patientId: string;
  patientName: string;
  nurseId: string;
  nurseName: string;
  recordType:
    | 'Admission'
    | 'Assessment'
    | 'Vital Signs'
    | 'Nursing Note'
    | 'Care Plan'
    | 'Medication Administration'
    | 'Doctor Instruction'
    | 'Monitoring'
    | 'Shift Handover'
    | 'Transfer'
    | 'Discharge Prep'
    | 'Task';
  wardBed: string;
  bp: string;
  temperature: string;
  pulse: string;
  spo2: string;
  shift: 'Morning' | 'Evening' | 'Night';
  status: 'Open' | 'Completed';
  notes: string;
  createdAt: string;
}

export interface HmsEmergencyCase {
  id: string;
  caseNumber: string;
  patientId: string;
  patientName: string;
  triageLevel: 'Red (Immediate)' | 'Orange (Urgent)' | 'Yellow (Moderate)' | 'Green (Minor)';
  chiefComplaint: string;
  assignedDoctor: string;
  vitals: string;
  initialAssessment: string;
  treatmentNotes: string;
  status: 'Waiting' | 'In Treatment' | 'Admitted' | 'Transferred' | 'Discharged';
  disposition: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface HmsBed {
  id: string;
  number: string;
  type: 'General' | 'Private' | 'Semi-Private' | 'ICU' | 'ER';
  dailyRate: number;
  status: 'Available' | 'Occupied' | 'Maintenance';
  patientId: string;
  patientName: string;
}

export interface HmsWard {
  id: string;
  name: string;
  departmentId: string;
  floor: string;
  beds: HmsBed[];
}

export interface HmsAdmission {
  id: string;
  admissionNumber: string;
  patientId: string;
  patientName: string;
  wardId: string;
  wardName: string;
  bedId: string;
  bedNumber: string;
  admittingDoctor: string;
  reason: string;
  status: 'Requested' | 'Admitted' | 'Transferred' | 'Discharge Requested' | 'Discharged';
  roundsNotes: string;
  dailyProgress: string;
  treatmentSummary: string;
  dischargeSummary: string;
  admittedAt: string;
  dischargedAt: string;
}

export interface HmsOtBooking {
  id: string;
  bookingNumber: string;
  patientId: string;
  patientName: string;
  roomName: string;
  procedureName: string;
  surgeon: string;
  anesthetist: string;
  scheduledDate: string;
  scheduledTime: string;
  status: 'Requested' | 'Scheduled' | 'Pre-Op' | 'In Surgery' | 'Post-Op' | 'Completed' | 'Cancelled';
  preOpAssessment: string;
  consentSigned: boolean;
  safetyChecklistDone: boolean;
  anesthesiaNotes: string;
  operationNotes: string;
  postOpNotes: string;
  consumables: string;
  fee: number;
  createdAt: string;
  updatedAt: string;
}

export interface HmsInvoice {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  department: string;
  items: Array<{ description: string; qty: number; unitPrice: number; total: number }>;
  discount: number;
  total: number;
  paid: number;
  balance: number;
  status: 'Unpaid' | 'Partial' | 'Paid' | 'Refunded';
  payments: Array<{ id: string; amount: number; method: string; date: string; receivedBy: string }>;
  refundAmount: number;
  refundReason: string;
  createdAt: string;
  updatedAt: string;
}

export interface HmsInventoryItem {
  id: string;
  sku: string;
  name: string;
  category: 'Medical Supply' | 'Surgical Supply' | 'Lab Consumable' | 'Equipment';
  quantity: number;
  unit: string;
  reorderLevel: number;
  supplierName: string;
  location: string;
  maintenanceDue: string;
  status: 'In Stock' | 'Low Stock' | 'Maintenance Due';
}

export interface HmsPurchaseOrder {
  id: string;
  poNumber: string;
  supplierName: string;
  department: string;
  itemSummary: string;
  amount: number;
  status: 'Requested' | 'Ordered' | 'Received' | 'Cancelled';
  createdBy: string;
  createdAt: string;
  receivedAt: string;
}

export interface HmsSupplier {
  id: string;
  name: string;
  category: string;
  contactPerson: string;
  phone: string;
  email: string;
}

export interface HmsHrEmployee {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  departmentId: string;
  phone: string;
  email: string;
  shift: 'Morning' | 'Evening' | 'Night' | 'Rotational';
  baseSalary: number;
  status: 'Active' | 'On Leave' | 'Inactive';
  joinedDate: string;
}

export interface HmsAttendance {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  status: 'Present' | 'Absent' | 'Late' | 'Leave';
  checkIn: string;
  checkOut: string;
}

export interface HmsLeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: 'Annual' | 'Sick' | 'Casual' | 'Emergency';
  startDate: string;
  endDate: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy: string;
  createdAt: string;
}

export interface HmsPayrollEntry {
  id: string;
  employeeId: string;
  employeeName: string;
  month: string;
  baseSalary: number;
  bonus: number;
  deductions: number;
  netPay: number;
  status: 'Draft' | 'Approved' | 'Paid';
}

export interface HmsSpecialtyRecord {
  id: string;
  departmentId: string;
  patientId: string;
  patientName: string;
  recordType: string;
  title: string;
  summary: string;
  followUpDate: string;
  status: 'Open' | 'In Progress' | 'Completed';
  createdBy: string;
  createdAt: string;
}

export interface HmsCustomFormField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox';
  required: boolean;
  options?: string[];
}

export interface HmsCustomForm {
  id: string;
  title: string;
  departmentId: string;
  description: string;
  requiresApproval: boolean;
  active: boolean;
  fields: HmsCustomFormField[];
  createdBy: string;
  createdAt: string;
}

export interface HmsFormSubmission {
  id: string;
  formId: string;
  formTitle: string;
  departmentId: string;
  patientName: string;
  values: Record<string, string | boolean | number>;
  status: 'Submitted' | 'Approved' | 'Rejected';
  submittedBy: string;
  submittedAt: string;
}

export interface HmsNotification {
  id: string;
  targetDepartmentId: string; // 'all' or department id
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  createdAt: string;
  readBy: string[];
}

export interface HmsComplaint {
  id: string;
  type: 'Complaint' | 'Feedback' | 'Incident';
  departmentId: string;
  subject: string;
  details: string;
  patientName: string;
  status: 'Open' | 'Investigating' | 'Resolved';
  createdBy: string;
  createdAt: string;
}

export interface HmsAuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  resource: string;
  resourceId: string;
  summary: string;
  timestamp: string;
}

export interface HmsStore {
  hospitalProfile: HmsHospitalProfile;
  departments: HmsDepartment[];
  roles: HmsRole[];
  users: HmsUser[];
  catalogServices: Array<{ id: string; code: string; name: string; departmentId: string; price: number }>;
  catalogDiagnoses: Array<{ id: string; code: string; label: string; category: string }>;
  catalogOtProcedures: Array<{ id: string; code: string; name: string; specialty: string; fee: number }>;
  catalogDesignations: Array<{ id: string; title: string; departmentId: string }>;
  labCatalog: HmsLabTestCatalog[];
  imagingCatalog: HmsImagingProcedure[];
  medicines: HmsMedicine[];
  suppliers: HmsSupplier[];
  wards: HmsWard[];
  patients: HmsPatient[];
  appointments: HmsAppointment[];
  consultations: HmsConsultation[];
  prescriptions: HmsPrescription[];
  labOrders: HmsLabOrder[];
  radiologyOrders: HmsRadiologyOrder[];
  nursingRecords: HmsNursingRecord[];
  emergencyCases: HmsEmergencyCase[];
  admissions: HmsAdmission[];
  otBookings: HmsOtBooking[];
  invoices: HmsInvoice[];
  inventoryItems: HmsInventoryItem[];
  purchaseOrders: HmsPurchaseOrder[];
  hrEmployees: HmsHrEmployee[];
  hrAttendance: HmsAttendance[];
  hrLeaves: HmsLeaveRequest[];
  hrPayroll: HmsPayrollEntry[];
  specialtyRecords: HmsSpecialtyRecord[];
  customForms: HmsCustomForm[];
  formSubmissions: HmsFormSubmission[];
  notifications: HmsNotification[];
  complaints: HmsComplaint[];
  auditLogs: HmsAuditLog[];
  counters: { mrn: number; token: number; lab: number; rad: number; er: number; adm: number; ot: number; inv: number; po: number };
}
