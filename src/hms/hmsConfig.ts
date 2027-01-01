export interface HmsMenuItem {
  id: string;
  label: string;
  viewKey:
    | 'overview'
    | 'profile'
    | 'departments'
    | 'users'
    | 'roles'
    | 'catalogs'
    | 'forms'
    | 'reports'
    | 'notifications'
    | 'complaints'
    | 'settings'
    | 'audit'
    | 'patients'
    | 'reception'
    | 'doctor'
    | 'nursing'
    | 'lab'
    | 'radiology'
    | 'pharmacy'
    | 'emergency'
    | 'ipd'
    | 'ot'
    | 'billing'
    | 'inventory'
    | 'hr'
    | 'mrd'
    | 'specialty';
  subTab?: string;
  moduleKey?: string;
}

export const ALL_PERM_MODULES: Array<{ key: string; label: string }> = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'departments', label: 'Departments' },
  { key: 'users', label: 'Users & Staff' },
  { key: 'roles', label: 'Roles & Permissions' },
  { key: 'patients', label: 'Patients' },
  { key: 'appointments', label: 'Appointments' },
  { key: 'reception', label: 'Reception' },
  { key: 'doctor', label: 'Doctor Workspace' },
  { key: 'consultations', label: 'Consultations' },
  { key: 'prescriptions', label: 'Prescriptions' },
  { key: 'nursing', label: 'Nursing' },
  { key: 'lab_orders', label: 'Lab Orders' },
  { key: 'laboratory', label: 'Laboratory' },
  { key: 'radiology_orders', label: 'Radiology Orders' },
  { key: 'radiology', label: 'Radiology' },
  { key: 'pharmacy', label: 'Pharmacy' },
  { key: 'emergency', label: 'Emergency' },
  { key: 'ipd', label: 'IPD & Wards' },
  { key: 'ot', label: 'Operation Theatre' },
  { key: 'billing', label: 'Billing & Finance' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'hr', label: 'Human Resources' },
  { key: 'medical_records', label: 'Medical Records' },
  { key: 'specialty', label: 'Specialty Units' },
  { key: 'forms', label: 'Forms Builder' },
  { key: 'complaints', label: 'Complaints & Incidents' },
  { key: 'reports', label: 'Reports & Export' },
  { key: 'settings', label: 'Hospital Settings' },
  { key: 'audit_logs', label: 'Audit Logs' },
];

export const DEPARTMENT_MENUS: Record<string, HmsMenuItem[]> = {
  // 26 Super Admin Modules
  super_admin: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'profile', label: 'Hospital Profile', viewKey: 'profile' },
    { id: 'departments', label: 'Department Management', viewKey: 'departments' },
    { id: 'users', label: 'User Management', viewKey: 'users' },
    { id: 'roles', label: 'Roles & Permissions', viewKey: 'roles' },
    { id: 'patients', label: 'Patient Management', viewKey: 'patients' },
    { id: 'doctors', label: 'Doctor Management', viewKey: 'users', subTab: 'doctors' },
    { id: 'staff', label: 'Staff Management', viewKey: 'hr', subTab: 'employees' },
    { id: 'reception', label: 'Reception Management', viewKey: 'reception', subTab: 'appointments' },
    { id: 'opd', label: 'OPD Management', viewKey: 'doctor', subTab: 'queue' },
    { id: 'ipd', label: 'IPD Management', viewKey: 'ipd', subTab: 'beds' },
    { id: 'nursing', label: 'Nursing Management', viewKey: 'nursing', subTab: 'vitals' },
    { id: 'emergency', label: 'Emergency Management', viewKey: 'emergency', subTab: 'cases' },
    { id: 'lab', label: 'Laboratory Management', viewKey: 'lab', subTab: 'orders' },
    { id: 'radiology', label: 'Radiology Management', viewKey: 'radiology', subTab: 'orders' },
    { id: 'pharmacy', label: 'Pharmacy Management', viewKey: 'pharmacy', subTab: 'prescriptions' },
    { id: 'ot', label: 'OT Management', viewKey: 'ot', subTab: 'bookings' },
    { id: 'billing', label: 'Billing & Finance', viewKey: 'billing', subTab: 'invoices' },
    { id: 'inventory', label: 'Inventory & Procurement', viewKey: 'inventory', subTab: 'items' },
    { id: 'mrd', label: 'Medical Records', viewKey: 'mrd' },
    { id: 'hr', label: 'HR Management', viewKey: 'hr', subTab: 'leaves' },
    { id: 'reports', label: 'Reports & Analytics', viewKey: 'reports' },
    { id: 'forms', label: 'Forms Builder', viewKey: 'forms' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'settings', label: 'Settings & Catalogs', viewKey: 'catalogs' },
    { id: 'audit', label: 'Audit Logs', viewKey: 'audit' },
    { id: 'complaints', label: 'Complaints & Incidents', viewKey: 'complaints' },
  ],

  reception: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'patients', label: 'Patient Registration', viewKey: 'patients' },
    { id: 'search', label: 'Patient Search', viewKey: 'patients', subTab: 'search' },
    { id: 'appointments', label: 'Appointment Scheduling', viewKey: 'reception', subTab: 'appointments' },
    { id: 'walkin', label: 'Walk-in Registration', viewKey: 'reception', subTab: 'walkin' },
    { id: 'checkin', label: 'Check-In / Check-Out', viewKey: 'reception', subTab: 'checkin' },
    { id: 'tokens', label: 'Token Management', viewKey: 'reception', subTab: 'tokens' },
    { id: 'queue', label: 'Waiting Queue', viewKey: 'reception', subTab: 'queue' },
    { id: 'reschedule', label: 'Reschedule & Cancel', viewKey: 'reception', subTab: 'cancelled' },
    { id: 'availability', label: 'Doctor Availability', viewKey: 'reception', subTab: 'doctors' },
    { id: 'referrals', label: 'Referrals', viewKey: 'reception', subTab: 'referrals' },
    { id: 'invoices', label: 'Billing Receipt View', viewKey: 'billing', subTab: 'invoices' },
    { id: 'forms', label: 'Forms & Consents', viewKey: 'forms', subTab: 'submit' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'complaints', label: 'Feedback & Inquiries', viewKey: 'complaints' },
    { id: 'reports', label: 'Daily Reports', viewKey: 'reports' },
  ],

  doctor: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'queue', label: 'Waiting Queue', viewKey: 'doctor', subTab: 'queue' },
    { id: 'appointments', label: 'My Appointments', viewKey: 'doctor', subTab: 'appointments' },
    { id: 'patients', label: 'Assigned Patients', viewKey: 'patients' },
    { id: 'consult', label: 'Consultation Notes', viewKey: 'doctor', subTab: 'consultations' },
    { id: 'diagnosis', label: 'Diagnosis & Plan', viewKey: 'doctor', subTab: 'diagnoses' },
    { id: 'rx', label: 'Prescriptions', viewKey: 'doctor', subTab: 'prescriptions' },
    { id: 'lab_req', label: 'Lab Requests', viewKey: 'lab', subTab: 'orders' },
    { id: 'lab_res', label: 'Lab Results', viewKey: 'lab', subTab: 'results' },
    { id: 'rad_req', label: 'Radiology Requests', viewKey: 'radiology', subTab: 'orders' },
    { id: 'rad_res', label: 'Radiology Reports', viewKey: 'radiology', subTab: 'reports' },
    { id: 'history', label: 'Medical History (MRD)', viewKey: 'mrd' },
    { id: 'specialty', label: 'Specialty Records', viewKey: 'specialty' },
    { id: 'referrals', label: 'Referrals', viewKey: 'reception', subTab: 'referrals' },
    { id: 'followups', label: 'Follow-ups', viewKey: 'doctor', subTab: 'followups' },
    { id: 'forms', label: 'Clinical Forms', viewKey: 'forms', subTab: 'submit' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'Reports', viewKey: 'reports' },
  ],

  nursing: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'patients', label: 'Assigned Patients', viewKey: 'patients' },
    { id: 'admissions', label: 'Patient Admissions', viewKey: 'ipd', subTab: 'admissions' },
    { id: 'assessment', label: 'Nursing Assessments', viewKey: 'nursing', subTab: 'Assessment' },
    { id: 'vitals', label: 'Vital Signs', viewKey: 'nursing', subTab: 'Vital Signs' },
    { id: 'notes', label: 'Nursing Notes', viewKey: 'nursing', subTab: 'Nursing Note' },
    { id: 'careplans', label: 'Care Plans', viewKey: 'nursing', subTab: 'Care Plan' },
    { id: 'meds', label: 'Medication Administration', viewKey: 'nursing', subTab: 'Medication Administration' },
    { id: 'orders', label: 'Doctor Instructions', viewKey: 'nursing', subTab: 'Doctor Instruction' },
    { id: 'monitoring', label: 'Patient Monitoring', viewKey: 'nursing', subTab: 'Monitoring' },
    { id: 'handover', label: 'Shift Handover', viewKey: 'nursing', subTab: 'Shift Handover' },
    { id: 'transfers', label: 'Transfers', viewKey: 'nursing', subTab: 'Transfer' },
    { id: 'discharge', label: 'Discharge Prep', viewKey: 'nursing', subTab: 'Discharge Prep' },
    { id: 'tasks', label: 'Nursing Tasks', viewKey: 'nursing', subTab: 'Task' },
    { id: 'notifications', label: 'Alerts & Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'Shift Reports', viewKey: 'reports' },
  ],

  laboratory: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'orders', label: 'Lab Test Requests', viewKey: 'lab', subTab: 'orders' },
    { id: 'samples', label: 'Sample Collection', viewKey: 'lab', subTab: 'samples' },
    { id: 'processing', label: 'Processing Queue', viewKey: 'lab', subTab: 'processing' },
    { id: 'rejected', label: 'Rejected Samples', viewKey: 'lab', subTab: 'rejected' },
    { id: 'results', label: 'Result Entry & Reports', viewKey: 'lab', subTab: 'results' },
    { id: 'verify', label: 'Verification & Approval', viewKey: 'lab', subTab: 'verify' },
    { id: 'catalog', label: 'Lab Test Catalog', viewKey: 'catalogs', subTab: 'lab' },
    { id: 'inventory', label: 'Lab Consumables', viewKey: 'inventory', subTab: 'items' },
    { id: 'billing', label: 'Lab Billing View', viewKey: 'billing', subTab: 'invoices' },
    { id: 'forms', label: 'Lab Forms', viewKey: 'forms', subTab: 'submit' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'Reports & Export', viewKey: 'reports' },
  ],

  radiology: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'orders', label: 'Imaging Requests', viewKey: 'radiology', subTab: 'orders' },
    { id: 'schedule', label: 'Scheduling Queue', viewKey: 'radiology', subTab: 'scheduled' },
    { id: 'xray', label: 'X-Ray', viewKey: 'radiology', subTab: 'X-ray' },
    { id: 'us', label: 'Ultrasound', viewKey: 'radiology', subTab: 'Ultrasound' },
    { id: 'ct', label: 'CT Scan', viewKey: 'radiology', subTab: 'CT Scan' },
    { id: 'mri', label: 'MRI', viewKey: 'radiology', subTab: 'MRI' },
    { id: 'ecg', label: 'ECG', viewKey: 'radiology', subTab: 'ECG' },
    { id: 'echo', label: 'Echocardiography', viewKey: 'radiology', subTab: 'Echocardiography' },
    { id: 'reports_entry', label: 'Reporting & Approval', viewKey: 'radiology', subTab: 'reports' },
    { id: 'catalog', label: 'Imaging Catalog', viewKey: 'catalogs', subTab: 'imaging' },
    { id: 'billing', label: 'Radiology Billing', viewKey: 'billing', subTab: 'invoices' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'Analytics & Export', viewKey: 'reports' },
  ],

  pharmacy: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'prescriptions', label: 'Prescriptions Queue', viewKey: 'pharmacy', subTab: 'prescriptions' },
    { id: 'dispensed', label: 'Dispensing History', viewKey: 'pharmacy', subTab: 'dispensed' },
    { id: 'catalog', label: 'Medicine Catalog', viewKey: 'pharmacy', subTab: 'medicines' },
    { id: 'low_stock', label: 'Low Stock Alerts', viewKey: 'pharmacy', subTab: 'low_stock' },
    { id: 'expiry', label: 'Expiry Tracking', viewKey: 'pharmacy', subTab: 'expiry' },
    { id: 'controlled', label: 'Controlled Medicines', viewKey: 'pharmacy', subTab: 'controlled' },
    { id: 'suppliers', label: 'Suppliers', viewKey: 'catalogs', subTab: 'suppliers' },
    { id: 'po', label: 'Purchase Orders', viewKey: 'inventory', subTab: 'po' },
    { id: 'billing', label: 'Pharmacy Billing', viewKey: 'billing', subTab: 'invoices' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'Reports & Export', viewKey: 'reports' },
  ],

  emergency: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'cases', label: 'ER Queue & Triage', viewKey: 'emergency', subTab: 'cases' },
    { id: 'critical', label: 'Critical / Red Cases', viewKey: 'emergency', subTab: 'critical' },
    { id: 'treatment', label: 'Treatment & Disposition', viewKey: 'emergency', subTab: 'treatment' },
    { id: 'patients', label: 'Patient Search', viewKey: 'patients' },
    { id: 'lab', label: 'Urgent Lab Requests', viewKey: 'lab', subTab: 'orders' },
    { id: 'rad', label: 'Imaging Requests', viewKey: 'radiology', subTab: 'orders' },
    { id: 'ipd', label: 'Admit to IPD / Beds', viewKey: 'ipd', subTab: 'beds' },
    { id: 'nursing', label: 'ER Vitals & Notes', viewKey: 'nursing', subTab: 'Vital Signs' },
    { id: 'notifications', label: 'Alerts', viewKey: 'notifications' },
    { id: 'reports', label: 'ER Reports', viewKey: 'reports' },
  ],

  ipd: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'beds', label: 'Wards & Bed Map', viewKey: 'ipd', subTab: 'beds' },
    { id: 'admissions', label: 'Active Admissions', viewKey: 'ipd', subTab: 'admissions' },
    { id: 'rounds', label: 'Doctor Rounds & Progress', viewKey: 'ipd', subTab: 'rounds' },
    { id: 'discharge', label: 'Discharge Summaries', viewKey: 'ipd', subTab: 'discharged' },
    { id: 'nursing', label: 'Ward Nursing Logs', viewKey: 'nursing', subTab: 'all' },
    { id: 'patients', label: 'Patient Directory', viewKey: 'patients' },
    { id: 'billing', label: 'IPD Billing', viewKey: 'billing', subTab: 'invoices' },
    { id: 'catalog', label: 'Add Ward / Beds', viewKey: 'catalogs', subTab: 'wards' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'IPD Reports', viewKey: 'reports' },
  ],

  ot: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'bookings', label: 'Surgery Schedule', viewKey: 'ot', subTab: 'bookings' },
    { id: 'preop', label: 'Pre-Op & Checklists', viewKey: 'ot', subTab: 'preop' },
    { id: 'completed', label: 'Completed Surgeries', viewKey: 'ot', subTab: 'completed' },
    { id: 'catalog', label: 'OT Procedures Catalog', viewKey: 'catalogs', subTab: 'otProcedures' },
    { id: 'inventory', label: 'Surgical Supplies', viewKey: 'inventory', subTab: 'items' },
    { id: 'forms', label: 'Consent Forms', viewKey: 'forms', subTab: 'submit' },
    { id: 'billing', label: 'OT Billing', viewKey: 'billing', subTab: 'invoices' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'OT Reports', viewKey: 'reports' },
  ],

  billing: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'invoices', label: 'All Invoices', viewKey: 'billing', subTab: 'invoices' },
    { id: 'unpaid', label: 'Unpaid / Partial', viewKey: 'billing', subTab: 'unpaid' },
    { id: 'paid', label: 'Paid Receipts', viewKey: 'billing', subTab: 'paid' },
    { id: 'refunds', label: 'Refunds & Adjustments', viewKey: 'billing', subTab: 'refunded' },
    { id: 'services', label: 'Service Price Catalog', viewKey: 'catalogs', subTab: 'services' },
    { id: 'notifications', label: 'Billing Alerts', viewKey: 'notifications' },
    { id: 'reports', label: 'Revenue Reports', viewKey: 'reports' },
  ],

  inventory: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'items', label: 'Stock & Equipment', viewKey: 'inventory', subTab: 'items' },
    { id: 'low_stock', label: 'Low Stock Alerts', viewKey: 'inventory', subTab: 'low_stock' },
    { id: 'po', label: 'Purchase Orders', viewKey: 'inventory', subTab: 'po' },
    { id: 'suppliers', label: 'Suppliers Directory', viewKey: 'catalogs', subTab: 'suppliers' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'Reports & Export', viewKey: 'reports' },
  ],

  hr: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'employees', label: 'Employee Directory', viewKey: 'hr', subTab: 'employees' },
    { id: 'attendance', label: 'Attendance', viewKey: 'hr', subTab: 'attendance' },
    { id: 'leaves', label: 'Leave Management', viewKey: 'hr', subTab: 'leaves' },
    { id: 'payroll', label: 'Payroll', viewKey: 'hr', subTab: 'payroll' },
    { id: 'designations', label: 'Designations Catalog', viewKey: 'catalogs', subTab: 'designations' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'HR Reports', viewKey: 'reports' },
  ],

  medical_records: [
    { id: 'overview', label: 'Dashboard', viewKey: 'overview' },
    { id: 'mrd', label: 'Longitudinal Records', viewKey: 'mrd' },
    { id: 'patients', label: 'Patient Registry', viewKey: 'patients' },
    { id: 'lab', label: 'Lab Archive', viewKey: 'lab', subTab: 'results' },
    { id: 'rad', label: 'Radiology Archive', viewKey: 'radiology', subTab: 'reports' },
    { id: 'complaints', label: 'Incidents & Requests', viewKey: 'complaints' },
    { id: 'forms', label: 'Form Submissions', viewKey: 'forms', subTab: 'submissions' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'reports', label: 'Reports', viewKey: 'reports' },
  ],
};

export function getMenuForDepartment(departmentId: string): HmsMenuItem[] {
  if (DEPARTMENT_MENUS[departmentId]) return DEPARTMENT_MENUS[departmentId];
  return [
    { id: 'overview', label: 'Department Home', viewKey: 'overview' },
    { id: 'records', label: 'Specialty Records', viewKey: 'specialty' },
    { id: 'patients', label: 'Patients', viewKey: 'patients' },
    { id: 'forms', label: 'Department Forms', viewKey: 'forms', subTab: 'submit' },
    { id: 'notifications', label: 'Notifications', viewKey: 'notifications' },
    { id: 'complaints', label: 'Feedback & Incidents', viewKey: 'complaints' },
  ];
}

export const STARTER_ACCOUNTS: Array<{ dept: string; username: string; password: string }> = [
  { dept: 'Super Admin', username: 'superadmin', password: 'Admin@2026' },
  { dept: 'Reception', username: 'reception1', password: 'Recept@2026' },
  { dept: 'Doctor / OPD', username: 'dr.ayesha', password: 'Doctor@2026' },
  { dept: 'Nursing', username: 'nurse.sara', password: 'Nurse@2026' },
  { dept: 'Laboratory', username: 'lab.tech1', password: 'Lab@2026' },
  { dept: 'Radiology', username: 'rad.tech1', password: 'Radio@2026' },
  { dept: 'Pharmacy', username: 'pharm.ali', password: 'Pharm@2026' },
  { dept: 'Emergency', username: 'er.doc1', password: 'Emerg@2026' },
  { dept: 'IPD & Wards', username: 'ipd.coord1', password: 'Ipd@2026' },
  { dept: 'Operation Theatre', username: 'ot.mgr1', password: 'Ot@2026' },
  { dept: 'Billing & Finance', username: 'finance1', password: 'Finance@2026' },
  { dept: 'Inventory', username: 'inv.mgr1', password: 'Inv@2026' },
  { dept: 'Human Resources', username: 'hr.mgr1', password: 'Hr@2026' },
  { dept: 'Medical Records', username: 'mrd.off1', password: 'Mrd@2026' },
];
