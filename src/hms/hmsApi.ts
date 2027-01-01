// In-memory session token storage (never written to localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setHmsToken(token: string | null): void {
  inMemoryToken = token;
}

export function getHmsToken(): string | null {
  return inMemoryToken;
}

export type HmsPermAction = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export' | 'manage';

export interface HmsRole {
  key: string;
  label: string;
  description: string;
  defaultDepartmentId: string;
  system: boolean;
  permissions: Record<string, HmsPermAction[]>;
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
  active: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface HmsDepartment {
  id: string;
  code: string;
  name: string;
  category: 'core' | 'clinical' | 'diagnostic' | 'support' | 'specialty';
  enabled: boolean;
  headName: string;
  description: string;
  location: string;
  updatedAt: string;
}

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

export interface HmsAnalytics {
  totalPatients: number;
  todayAppointments: number;
  totalAppointments: number;
  activeAdmissions: number;
  occupiedBeds: number;
  availableBeds: number;
  totalBeds: number;
  pendingLab: number;
  pendingRad: number;
  pendingRx: number;
  emergencyOpen: number;
  otScheduled: number;
  lowStockMedicines: number;
  lowStockInventory: number;
  openComplaints: number;
  enabledDepartments: number;
  totalDepartments: number;
  activeUsers: number;
  totalRevenue: number;
  totalBilled: number;
  totalOutstanding: number;
  totalRefunds: number;
  revenueByDepartment: Array<{ department: string; revenue: number }>;
  appointmentsByStatus: Array<{ status: string; count: number }>;
}

export interface HmsBootstrap {
  hospitalProfile: HmsHospitalProfile;
  departments: HmsDepartment[];
  user: HmsUser;
  role: HmsRole | null;
  doctorsList: Array<{ id: string; fullName: string; departmentId: string; designation: string }>;
  analytics: HmsAnalytics;
  roles: HmsRole[];
  users: HmsUser[];
  catalogServices: Array<{ id: string; code: string; name: string; departmentId: string; price: number }>;
  catalogDiagnoses: Array<{ id: string; code: string; label: string; category: string }>;
  catalogOtProcedures: Array<{ id: string; code: string; name: string; specialty: string; fee: number }>;
  catalogDesignations: Array<{ id: string; title: string; departmentId: string }>;
  labCatalog: Array<Record<string, any>>;
  imagingCatalog: Array<Record<string, any>>;
  medicines: Array<Record<string, any>>;
  suppliers: Array<Record<string, any>>;
  wards: Array<{ id: string; name: string; departmentId: string; floor: string; beds: Array<Record<string, any>> }>;
  patients: Array<Record<string, any>>;
  appointments: Array<Record<string, any>>;
  consultations: Array<Record<string, any>>;
  prescriptions: Array<Record<string, any>>;
  labOrders: Array<Record<string, any>>;
  radiologyOrders: Array<Record<string, any>>;
  nursingRecords: Array<Record<string, any>>;
  emergencyCases: Array<Record<string, any>>;
  admissions: Array<Record<string, any>>;
  otBookings: Array<Record<string, any>>;
  invoices: Array<Record<string, any>>;
  inventoryItems: Array<Record<string, any>>;
  purchaseOrders: Array<Record<string, any>>;
  hrEmployees: Array<Record<string, any>>;
  hrAttendance: Array<Record<string, any>>;
  hrLeaves: Array<Record<string, any>>;
  hrPayroll: Array<Record<string, any>>;
  specialtyRecords: Array<Record<string, any>>;
  customForms: Array<Record<string, any>>;
  formSubmissions: Array<Record<string, any>>;
  notifications: Array<Record<string, any>>;
  complaints: Array<Record<string, any>>;
  auditLogs: Array<Record<string, any>>;
}

export function clientCan(role: HmsRole | null, moduleKey: string, action: HmsPermAction = 'view'): boolean {
  if (!role) return false;
  if (role.key === 'super_admin') return true;
  if (role.permissions['*']?.includes(action)) return true;
  return Boolean(role.permissions[moduleKey]?.includes(action));
}

async function hmsFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...((init.headers as Record<string, string>) || {}),
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const msg = json?.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json as T;
}

export const hmsApi = {
  login: (username: string, password: string) =>
    hmsFetch<{ token: string; user: HmsUser; role: HmsRole | null }>('/api/hms/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => hmsFetch<{ ok: boolean }>('/api/hms/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    hmsFetch<{ ok: boolean }>('/api/hms/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  bootstrap: () => hmsFetch<HmsBootstrap>('/api/hms/bootstrap'),
  updateProfile: (payload: Record<string, unknown>) =>
    hmsFetch('/api/hms/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  createDepartment: (payload: Record<string, unknown>) =>
    hmsFetch('/api/hms/departments', { method: 'POST', body: JSON.stringify(payload) }),
  updateDepartment: (id: string, payload: Record<string, unknown>) =>
    hmsFetch(`/api/hms/departments/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  createUser: (payload: Record<string, unknown>) =>
    hmsFetch('/api/hms/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id: string, payload: Record<string, unknown>) =>
    hmsFetch(`/api/hms/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  createRole: (payload: Record<string, unknown>) =>
    hmsFetch('/api/hms/roles', { method: 'POST', body: JSON.stringify(payload) }),
  updateRole: (key: string, payload: Record<string, unknown>) =>
    hmsFetch(`/api/hms/roles/${encodeURIComponent(key)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  addCatalogItem: (kind: string, payload: Record<string, unknown>) =>
    hmsFetch(`/api/hms/catalogs/${encodeURIComponent(kind)}`, { method: 'POST', body: JSON.stringify(payload) }),
  updateMedicine: (id: string, payload: Record<string, unknown>) =>
    hmsFetch(`/api/hms/medicines/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  post: <T = any>(endpoint: string, payload: Record<string, unknown>) =>
    hmsFetch<T>(`/api/hms/${endpoint}`, { method: 'POST', body: JSON.stringify(payload) }),
  patch: <T = any>(endpoint: string, payload: Record<string, unknown>) =>
    hmsFetch<T>(`/api/hms/${endpoint}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  markNotificationRead: (id: string) =>
    hmsFetch(`/api/hms/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  exportCsv: async (dataset: string) => {
    const headers: Record<string, string> = {};
    if (inMemoryToken) headers.Authorization = `Bearer ${inMemoryToken}`;
    const res = await fetch(`/api/hms/export/${encodeURIComponent(dataset)}`, { headers });
    if (!res.ok) {
      const txt = await res.text();
      let msg = 'Export failed.';
      try { msg = JSON.parse(txt)?.error || msg; } catch {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hms_${dataset}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
