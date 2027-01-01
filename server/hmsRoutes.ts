import type { Express, NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import {
  addHmsAudit,
  hashPassword,
  hasPermission,
  loadHmsStore,
  nextId,
  pushHmsNotification,
  saveHmsStore,
  stripPassword,
  verifyPassword,
} from './hmsStore.ts';
import type {
  HmsBed,
  HmsCustomFormField,
  HmsInvoice,
  HmsPermissionAction,
  HmsPublicUser,
  HmsRole,
  HmsStore,
} from './hmsTypes.ts';

const HMS_SESSION_SECRET =
  process.env.HMS_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

interface HmsTokenPayload {
  jti: string;
  uid: string;
  roleKey: string;
  departmentId: string;
  exp: number;
}

interface HmsRequest extends Request {
  hmsUser?: HmsPublicUser;
  hmsTokenJti?: string;
}

const revokedTokenIds = new Set<string>();

// Sliding-window login rate limiter (10 attempts / 5 min per IP)
const loginAttempts = new Map<string, number[]>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 12;

function isLoginRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = (loginAttempts.get(ip) || []).filter((t) => now - t < LOGIN_WINDOW_MS);
  if (bucket.length >= LOGIN_MAX_ATTEMPTS) {
    loginAttempts.set(ip, bucket);
    return true;
  }
  bucket.push(now);
  loginAttempts.set(ip, bucket);
  return false;
}

function signHmsToken(payload: HmsTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', HMS_SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `hms.${body}.${sig}`;
}

function verifyHmsToken(token: string): HmsTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'hms') return null;
  const [, body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', HMS_SESSION_SECRET)
    .update(body)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as HmsTokenPayload;
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (revokedTokenIds.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function str(val: unknown, max = 300): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, max);
}

function num(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function csvCell(val: unknown): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

function createOrAppendInvoice(
  store: HmsStore,
  patientId: string,
  patientName: string,
  department: string,
  description: string,
  qty: number,
  unitPrice: number
): HmsInvoice {
  const safeQty = Math.max(1, Math.round(qty));
  const safePrice = Math.max(0, Math.round(unitPrice));
  const lineTotal = safeQty * safePrice;
  const now = new Date().toISOString();

  store.counters.inv += 1;
  const invoice: HmsInvoice = {
    id: nextId('inv'),
    invoiceNumber: `INV-${store.counters.inv}`,
    patientId,
    patientName,
    department,
    items: [{ description, qty: safeQty, unitPrice: safePrice, total: lineTotal }],
    discount: 0,
    total: lineTotal,
    paid: 0,
    balance: lineTotal,
    status: lineTotal === 0 ? 'Paid' : 'Unpaid',
    payments: [],
    refundAmount: 0,
    refundReason: '',
    createdAt: now,
    updatedAt: now,
  };
  store.invoices.unshift(invoice);
  return invoice;
}

function requireHmsAuth(req: HmsRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyHmsToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  const store = loadHmsStore();
  const user = store.users.find((u) => u.id === payload.uid && u.active);
  if (!user) {
    res.status(401).json({ error: 'Account inactive or not found.' });
    return;
  }
  req.hmsUser = stripPassword(user);
  req.hmsTokenJti = payload.jti;
  next();
}

function requirePerm(moduleKey: string, action: HmsPermissionAction) {
  return (req: HmsRequest, res: Response, next: NextFunction): void => {
    const user = req.hmsUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = loadHmsStore();
    if (!hasPermission(store, user.roleKey, moduleKey, action)) {
      res.status(403).json({
        error: `Forbidden: requires "${action}" permission on "${moduleKey}".`,
      });
      return;
    }
    next();
  };
}

function requireAnyPerm(checks: Array<[string, HmsPermissionAction]>) {
  return (req: HmsRequest, res: Response, next: NextFunction): void => {
    const user = req.hmsUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const store = loadHmsStore();
    const ok = checks.some(([mod, act]) => hasPermission(store, user.roleKey, mod, act));
    if (!ok) {
      res.status(403).json({ error: 'Forbidden: insufficient permissions for this action.' });
      return;
    }
    next();
  };
}

function buildAnalytics(store: HmsStore) {
  const totalRevenue = store.invoices.reduce((acc, i) => acc + i.paid, 0);
  const totalBilled = store.invoices.reduce((acc, i) => acc + i.total, 0);
  const totalOutstanding = store.invoices.reduce((acc, i) => acc + Math.max(0, i.balance), 0);
  const totalRefunds = store.invoices.reduce((acc, i) => acc + (i.refundAmount || 0), 0);

  const revenueByDeptMap: Record<string, number> = {};
  for (const inv of store.invoices) {
    revenueByDeptMap[inv.department] = (revenueByDeptMap[inv.department] || 0) + inv.paid;
  }
  const revenueByDepartment = Object.entries(revenueByDeptMap).map(([department, revenue]) => ({
    department,
    revenue,
  }));

  const allBeds = store.wards.flatMap((w) => w.beds);
  const occupiedBeds = allBeds.filter((b) => b.status === 'Occupied').length;
  const availableBeds = allBeds.filter((b) => b.status === 'Available').length;
  const lowStockMedicines = store.medicines.filter((m) => m.stockQty <= m.reorderLevel).length;
  const lowStockInventory = store.inventoryItems.filter((i) => i.quantity <= i.reorderLevel).length;
  const pendingLab = store.labOrders.filter((o) => o.status !== 'Approved' && o.status !== 'Rejected').length;
  const pendingRad = store.radiologyOrders.filter((o) => o.status !== 'Approved').length;
  const pendingRx = store.prescriptions.filter((p) => p.status === 'Ordered').length;
  const openComplaints = store.complaints.filter((c) => c.status !== 'Resolved').length;
  const activeAdmissions = store.admissions.filter((a) => a.status === 'Admitted' || a.status === 'Discharge Requested').length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayAppointments = store.appointments.filter((a) => a.date === todayStr).length;

  return {
    totalPatients: store.patients.length,
    todayAppointments,
    totalAppointments: store.appointments.length,
    activeAdmissions,
    occupiedBeds,
    availableBeds,
    totalBeds: allBeds.length,
    pendingLab,
    pendingRad,
    pendingRx,
    emergencyOpen: store.emergencyCases.filter((e) => e.status === 'Waiting' || e.status === 'In Treatment').length,
    otScheduled: store.otBookings.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled').length,
    lowStockMedicines,
    lowStockInventory,
    openComplaints,
    enabledDepartments: store.departments.filter((d) => d.enabled).length,
    totalDepartments: store.departments.length,
    activeUsers: store.users.filter((u) => u.active).length,
    totalRevenue,
    totalBilled,
    totalOutstanding,
    totalRefunds,
    revenueByDepartment,
    appointmentsByStatus: Object.entries(
      store.appointments.reduce<Record<string, number>>((acc, a) => {
        acc[a.status] = (acc[a.status] || 0) + 1;
        return acc;
      }, {})
    ).map(([status, count]) => ({ status, count })),
  };
}

export function registerHmsRoutes(app: Express): void {
  // ---------------------------------------------------------------------------
  // Authentication
  // ---------------------------------------------------------------------------
  app.post('/api/hms/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (isLoginRateLimited(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 5 minutes and try again.' });
      return;
    }

    const usernameOrEmail = str(req.body?.username, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!usernameOrEmail || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const store = loadHmsStore();
    const user = store.users.find(
      (u) =>
        u.username.toLowerCase() === usernameOrEmail ||
        u.email.toLowerCase() === usernameOrEmail
    );

    if (!user || !user.active) {
      res.status(401).json({ error: 'Invalid credentials or account deactivated.' });
      return;
    }

    if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials or account deactivated.' });
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    addHmsAudit(store, user, 'login', 'auth', user.id, `Signed in as ${user.username} (${user.roleKey}).`);
    saveHmsStore(store);

    const jti = nextId('jti');
    const token = signHmsToken({
      jti,
      uid: user.id,
      roleKey: user.roleKey,
      departmentId: user.departmentId,
      exp: Date.now() + SESSION_TTL_MS,
    });

    const role = store.roles.find((r) => r.key === user.roleKey);
    res.json({
      token,
      user: stripPassword(user),
      role: role || null,
    });
  });

  app.post('/api/hms/auth/logout', requireHmsAuth, (req: HmsRequest, res: Response) => {
    if (req.hmsTokenJti) {
      revokedTokenIds.add(req.hmsTokenJti);
    }
    const store = loadHmsStore();
    if (req.hmsUser) {
      addHmsAudit(store, req.hmsUser, 'logout', 'auth', req.hmsUser.id, `Signed out ${req.hmsUser.username}.`);
      saveHmsStore(store);
    }
    res.json({ ok: true });
  });

  app.get('/api/hms/auth/me', requireHmsAuth, (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const role = store.roles.find((r) => r.key === req.hmsUser?.roleKey) || null;
    res.json({ user: req.hmsUser, role });
  });

  app.post('/api/hms/auth/change-password', requireHmsAuth, (req: HmsRequest, res: Response) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!currentPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Current password and a new password (min 8 characters) are required.' });
      return;
    }
    const store = loadHmsStore();
    const user = store.users.find((u) => u.id === req.hmsUser?.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (!verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.mustChangePassword = false;
    user.updatedAt = new Date().toISOString();
    addHmsAudit(store, user, 'password_changed', 'user', user.id, 'User changed own password.');
    saveHmsStore(store);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Bootstrap (strictly RBAC-filtered)
  // ---------------------------------------------------------------------------
  app.get('/api/hms/bootstrap', requireHmsAuth, (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const user = req.hmsUser!;
    const can = (mod: string, act: HmsPermissionAction = 'view') =>
      hasPermission(store, user.roleKey, mod, act);
    const isAdmin = user.roleKey === 'super_admin';
    const role = store.roles.find((r) => r.key === user.roleKey) || null;

    const doctorsList = store.users
      .filter((u) => u.active && (u.roleKey === 'doctor' || u.roleKey === 'emergency' || u.roleKey === 'ot'))
      .map((u) => ({ id: u.id, fullName: u.fullName, departmentId: u.departmentId, designation: u.designation }));

    res.json({
      hospitalProfile: store.hospitalProfile,
      departments: store.departments,
      user,
      role,
      doctorsList,
      analytics: buildAnalytics(store),
      roles: isAdmin ? store.roles : role ? [role] : [],
      users: isAdmin ? store.users.map(stripPassword) : [user],
      catalogServices: store.catalogServices,
      catalogDiagnoses: store.catalogDiagnoses,
      catalogOtProcedures: store.catalogOtProcedures,
      catalogDesignations: store.catalogDesignations,
      labCatalog: store.labCatalog,
      imagingCatalog: store.imagingCatalog,
      medicines: can('pharmacy') || can('prescriptions') || isAdmin ? store.medicines : [],
      suppliers: can('inventory') || isAdmin ? store.suppliers : [],
      wards: can('ipd') || can('nursing') || can('emergency') || isAdmin ? store.wards : [],
      patients: can('patients') ? store.patients : [],
      appointments:
        can('appointments') || can('reception') || can('doctor') ? store.appointments : [],
      consultations:
        can('consultations') || can('doctor') || can('medical_records') ? store.consultations : [],
      prescriptions:
        can('prescriptions') || can('pharmacy') || can('doctor') || can('medical_records')
          ? store.prescriptions
          : [],
      labOrders:
        can('lab_orders') || can('laboratory') || can('doctor') || can('medical_records')
          ? store.labOrders
          : [],
      radiologyOrders:
        can('radiology_orders') || can('radiology') || can('doctor') || can('medical_records')
          ? store.radiologyOrders
          : [],
      nursingRecords: can('nursing') || can('ipd') || can('medical_records') ? store.nursingRecords : [],
      emergencyCases: can('emergency') || isAdmin ? store.emergencyCases : [],
      admissions: can('ipd') || can('nursing') || can('emergency') || can('medical_records') ? store.admissions : [],
      otBookings: can('ot') || isAdmin ? store.otBookings : [],
      invoices: can('billing') ? store.invoices : [],
      inventoryItems: can('inventory') ? store.inventoryItems : [],
      purchaseOrders: can('inventory') ? store.purchaseOrders : [],
      hrEmployees: can('hr') ? store.hrEmployees : [],
      hrAttendance: can('hr') ? store.hrAttendance : [],
      hrLeaves: can('hr') ? store.hrLeaves : [],
      hrPayroll: can('hr') ? store.hrPayroll : [],
      specialtyRecords: can('specialty') || can('doctor') || isAdmin ? store.specialtyRecords : [],
      customForms: store.customForms,
      formSubmissions: isAdmin ? store.formSubmissions : store.formSubmissions.filter((s) => s.departmentId === user.departmentId || s.submittedBy === user.fullName),
      notifications: store.notifications.filter(
        (n) => isAdmin || n.targetDepartmentId === 'all' || n.targetDepartmentId === user.departmentId
      ),
      complaints: can('complaints') || isAdmin ? store.complaints : [],
      auditLogs: isAdmin ? store.auditLogs : [],
    });
  });

  app.get('/api/hms/analytics', requireHmsAuth, requirePerm('reports', 'view'), (_req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    res.json(buildAnalytics(store));
  });

  // ---------------------------------------------------------------------------
  // Hospital Profile & Settings (Super Admin)
  // ---------------------------------------------------------------------------
  app.put('/api/hms/profile', requireHmsAuth, requirePerm('settings', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const b = req.body || {};
    store.hospitalProfile = {
      ...store.hospitalProfile,
      name: str(b.name, 140) || store.hospitalProfile.name,
      logoUrl: str(b.logoUrl, 300) || store.hospitalProfile.logoUrl,
      phone: str(b.phone, 40),
      email: str(b.email, 120),
      address: str(b.address, 260),
      city: str(b.city, 80),
      country: str(b.country, 80),
      timezone: str(b.timezone, 60) || 'Asia/Karachi',
      currency: str(b.currency, 10) || 'PKR',
      operatingHours: str(b.operatingHours, 180),
      branches: Array.isArray(b.branches)
        ? b.branches.slice(0, 20).map((br: Record<string, unknown>) => ({
            id: str(br.id, 40) || nextId('br'),
            name: str(br.name, 120),
            address: str(br.address, 240),
            phone: str(br.phone, 40),
            active: br.active !== false,
          }))
        : store.hospitalProfile.branches,
      whatsappConfigured: Boolean(process.env.WHATSAPP_MCP_URL && process.env.WHATSAPP_API_TOKEN),
      updatedAt: new Date().toISOString(),
    };
    addHmsAudit(store, req.hmsUser!, 'update_profile', 'hospital_profile', 'main', `Updated hospital profile: ${store.hospitalProfile.name}`);
    saveHmsStore(store);
    res.json(store.hospitalProfile);
  });

  // ---------------------------------------------------------------------------
  // Departments Management (Super Admin)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/departments', requireHmsAuth, requirePerm('departments', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const name = str(req.body?.name, 100);
    const code = str(req.body?.code, 10).toUpperCase() || 'DEP';
    if (!name) {
      res.status(400).json({ error: 'Department name is required.' });
      return;
    }
    const id = str(req.body?.id, 40).toLowerCase().replace(/[^a-z0-9_]/g, '_') || name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24);
    if (store.departments.some((d) => d.id === id)) {
      res.status(409).json({ error: 'A department with this ID already exists.' });
      return;
    }
    const dept = {
      id,
      code,
      name,
      category: (['core', 'clinical', 'diagnostic', 'support', 'specialty'].includes(req.body?.category)
        ? req.body.category
        : 'specialty') as 'core' | 'clinical' | 'diagnostic' | 'support' | 'specialty',
      enabled: req.body?.enabled !== false,
      headName: str(req.body?.headName, 100) || 'Unassigned',
      description: str(req.body?.description, 280),
      location: str(req.body?.location, 100),
      updatedAt: new Date().toISOString(),
    };
    store.departments.push(dept);
    addHmsAudit(store, req.hmsUser!, 'create_department', 'department', dept.id, `Created department ${dept.name}`);
    saveHmsStore(store);
    res.status(201).json(dept);
  });

  app.patch('/api/hms/departments/:id', requireHmsAuth, requirePerm('departments', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const dept = store.departments.find((d) => d.id === req.params.id);
    if (!dept) {
      res.status(404).json({ error: 'Department not found.' });
      return;
    }
    if (dept.id === 'super_admin' && req.body?.enabled === false) {
      res.status(400).json({ error: 'Super Administration cannot be disabled.' });
      return;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim()) dept.name = str(req.body.name, 100);
    if (typeof req.body?.code === 'string' && req.body.code.trim()) dept.code = str(req.body.code, 10).toUpperCase();
    if (typeof req.body?.headName === 'string') dept.headName = str(req.body.headName, 100);
    if (typeof req.body?.description === 'string') dept.description = str(req.body.description, 280);
    if (typeof req.body?.location === 'string') dept.location = str(req.body.location, 100);
    if (typeof req.body?.enabled === 'boolean') dept.enabled = req.body.enabled;
    dept.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'update_department', 'department', dept.id, `Updated ${dept.name} (enabled=${dept.enabled})`);
    saveHmsStore(store);
    res.json(dept);
  });

  // ---------------------------------------------------------------------------
  // Users Management (Individual Accounts)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/users', requireHmsAuth, requirePerm('users', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const username = str(req.body?.username, 60).toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const fullName = str(req.body?.fullName, 120);
    const email = str(req.body?.email, 140).toLowerCase();
    const roleKey = str(req.body?.roleKey, 50);
    const departmentId = str(req.body?.departmentId, 50);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !fullName || !roleKey || !departmentId || password.length < 8) {
      res.status(400).json({ error: 'Username, full name, role, department, and password (min 8 chars) are required.' });
      return;
    }
    if (store.users.some((u) => u.username.toLowerCase() === username)) {
      res.status(409).json({ error: 'Username already exists.' });
      return;
    }
    if (!store.roles.some((r) => r.key === roleKey)) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const user = {
      id: nextId('usr'),
      username,
      email: email || `${username}@gencare.pk`,
      fullName,
      roleKey,
      departmentId,
      designation: str(req.body?.designation, 100),
      phone: str(req.body?.phone, 40),
      passwordSalt: salt,
      passwordHash: hash,
      active: true,
      mfaEnabled: Boolean(req.body?.mfaEnabled),
      mustChangePassword: Boolean(req.body?.mustChangePassword),
      lastLoginAt: '',
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(user);
    addHmsAudit(store, req.hmsUser!, 'create_user', 'user', user.id, `Created staff account ${user.username} (${user.roleKey})`);
    saveHmsStore(store);
    res.status(201).json(stripPassword(user));
  });

  app.patch('/api/hms/users/:id', requireHmsAuth, requirePerm('users', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) user.fullName = str(req.body.fullName, 120);
    if (typeof req.body?.email === 'string') user.email = str(req.body.email, 140).toLowerCase();
    if (typeof req.body?.designation === 'string') user.designation = str(req.body.designation, 100);
    if (typeof req.body?.phone === 'string') user.phone = str(req.body.phone, 40);
    if (typeof req.body?.roleKey === 'string' && store.roles.some((r) => r.key === req.body.roleKey)) {
      user.roleKey = req.body.roleKey;
    }
    if (typeof req.body?.departmentId === 'string' && req.body.departmentId.trim()) {
      user.departmentId = str(req.body.departmentId, 50);
    }
    if (typeof req.body?.active === 'boolean') {
      if (user.id === req.hmsUser?.id && !req.body.active) {
        res.status(400).json({ error: 'You cannot deactivate your own active Super Admin account.' });
        return;
      }
      user.active = req.body.active;
    }
    if (typeof req.body?.resetPassword === 'string' && req.body.resetPassword.length >= 8) {
      const { salt, hash } = hashPassword(req.body.resetPassword);
      user.passwordSalt = salt;
      user.passwordHash = hash;
      user.mustChangePassword = true;
    }
    user.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'update_user', 'user', user.id, `Updated staff account ${user.username} (active=${user.active}, role=${user.roleKey})`);
    saveHmsStore(store);
    res.json(stripPassword(user));
  });

  // ---------------------------------------------------------------------------
  // Roles & Permissions Matrix (Super Admin)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/roles', requireHmsAuth, requirePerm('roles', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const label = str(req.body?.label, 80);
    const key = str(req.body?.key, 40).toLowerCase().replace(/[^a-z0-9_]/g, '_') || label.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (!label || !key) {
      res.status(400).json({ error: 'Role label and key are required.' });
      return;
    }
    if (store.roles.some((r) => r.key === key)) {
      res.status(409).json({ error: 'Role key already exists.' });
      return;
    }
    const role: HmsRole = {
      key,
      label,
      description: str(req.body?.description, 240),
      defaultDepartmentId: str(req.body?.defaultDepartmentId, 50) || 'reception',
      system: false,
      permissions: req.body?.permissions && typeof req.body.permissions === 'object' ? req.body.permissions : { dashboard: ['view'] },
    };
    store.roles.push(role);
    addHmsAudit(store, req.hmsUser!, 'create_role', 'role', role.key, `Created custom role ${role.label}`);
    saveHmsStore(store);
    res.status(201).json(role);
  });

  app.patch('/api/hms/roles/:key', requireHmsAuth, requirePerm('roles', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const role = store.roles.find((r) => r.key === req.params.key);
    if (!role) {
      res.status(404).json({ error: 'Role not found.' });
      return;
    }
    if (role.key === 'super_admin') {
      res.status(400).json({ error: 'Super Admin wildcard permissions cannot be restricted.' });
      return;
    }
    if (typeof req.body?.label === 'string' && req.body.label.trim()) role.label = str(req.body.label, 80);
    if (typeof req.body?.description === 'string') role.description = str(req.body.description, 240);
    if (req.body?.permissions && typeof req.body.permissions === 'object') {
      const validActions: HmsPermissionAction[] = ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'];
      const cleaned: Record<string, HmsPermissionAction[]> = {};
      for (const [mod, acts] of Object.entries(req.body.permissions)) {
        if (mod === '*') continue;
        if (Array.isArray(acts)) {
          cleaned[mod] = acts.filter((a): a is HmsPermissionAction => validActions.includes(a as HmsPermissionAction));
        }
      }
      role.permissions = cleaned;
    }
    addHmsAudit(store, req.hmsUser!, 'update_role', 'role', role.key, `Updated permissions for role ${role.label}`);
    saveHmsStore(store);
    res.json(role);
  });

  // ---------------------------------------------------------------------------
  // Master Catalogs CRUD
  // ---------------------------------------------------------------------------
  app.post('/api/hms/catalogs/:kind', requireHmsAuth, requireAnyPerm([['settings', 'manage'], ['laboratory', 'manage'], ['radiology', 'manage'], ['pharmacy', 'manage'], ['ipd', 'manage'], ['inventory', 'manage']]), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const b = req.body || {};
    const kind = req.params.kind;
    const isAdmin = req.hmsUser!.roleKey === 'super_admin';

    if (kind === 'lab' && (isAdmin || hasPermission(store, req.hmsUser!.roleKey, 'laboratory', 'edit'))) {
      const item = {
        id: nextId('lt'),
        code: str(b.code, 20).toUpperCase() || `LAB-${Date.now().toString().slice(-4)}`,
        name: str(b.name, 140),
        category: str(b.category, 80) || 'General',
        specimenType: str(b.specimenType, 80),
        collectionInstructions: str(b.collectionInstructions, 200),
        method: str(b.method, 100),
        resultFormat: (['Numeric', 'Text', 'Qualitative'].includes(b.resultFormat) ? b.resultFormat : 'Numeric') as 'Numeric' | 'Text' | 'Qualitative',
        unit: str(b.unit, 40),
        referenceRange: str(b.referenceRange, 100),
        turnaroundTime: str(b.turnaroundTime, 40) || '4 hours',
        price: Math.max(0, num(b.price)),
        requiresVerification: b.requiresVerification !== false,
        active: b.active !== false,
      };
      if (!item.name) { res.status(400).json({ error: 'Test name is required.' }); return; }
      store.labCatalog.push(item);
      addHmsAudit(store, req.hmsUser!, 'create_catalog_lab', 'labCatalog', item.id, `Added lab test ${item.name}`);
      saveHmsStore(store);
      res.status(201).json(item);
      return;
    }

    if (kind === 'imaging' && (isAdmin || hasPermission(store, req.hmsUser!.roleKey, 'radiology', 'edit'))) {
      const modalities = ['X-ray', 'Ultrasound', 'CT Scan', 'MRI', 'ECG', 'Echocardiography'] as const;
      const item = {
        id: nextId('img'),
        code: str(b.code, 20).toUpperCase() || `RAD-${Date.now().toString().slice(-4)}`,
        name: str(b.name, 140),
        modality: (modalities.includes(b.modality) ? b.modality : 'X-ray') as typeof modalities[number],
        prepInstructions: str(b.prepInstructions, 240),
        turnaroundTime: str(b.turnaroundTime, 40) || '2 hours',
        price: Math.max(0, num(b.price)),
        active: b.active !== false,
      };
      if (!item.name) { res.status(400).json({ error: 'Procedure name is required.' }); return; }
      store.imagingCatalog.push(item);
      addHmsAudit(store, req.hmsUser!, 'create_catalog_imaging', 'imagingCatalog', item.id, `Added imaging procedure ${item.name}`);
      saveHmsStore(store);
      res.status(201).json(item);
      return;
    }

    if (kind === 'medicines' && (isAdmin || hasPermission(store, req.hmsUser!.roleKey, 'pharmacy', 'edit'))) {
      const item = {
        id: nextId('med'),
        code: str(b.code, 24).toUpperCase() || `MED-${Date.now().toString().slice(-4)}`,
        genericName: str(b.genericName, 140),
        brandName: str(b.brandName, 140),
        category: str(b.category, 80) || 'General',
        strength: str(b.strength, 60),
        dosageForm: str(b.dosageForm, 60) || 'Tablet',
        route: str(b.route, 40) || 'Oral',
        manufacturer: str(b.manufacturer, 100),
        batchNumber: str(b.batchNumber, 60),
        expiryDate: str(b.expiryDate, 20),
        purchasePrice: Math.max(0, num(b.purchasePrice)),
        salePrice: Math.max(0, num(b.salePrice)),
        stockQty: Math.max(0, Math.round(num(b.stockQty))),
        reorderLevel: Math.max(0, Math.round(num(b.reorderLevel, 20))),
        controlled: Boolean(b.controlled),
        active: b.active !== false,
      };
      if (!item.genericName && !item.brandName) { res.status(400).json({ error: 'Medicine name is required.' }); return; }
      store.medicines.push(item);
      addHmsAudit(store, req.hmsUser!, 'create_medicine', 'medicines', item.id, `Added medicine ${item.brandName || item.genericName}`);
      saveHmsStore(store);
      res.status(201).json(item);
      return;
    }

    if (kind === 'suppliers' && (isAdmin || hasPermission(store, req.hmsUser!.roleKey, 'inventory', 'edit'))) {
      const item = {
        id: nextId('sup'),
        name: str(b.name, 140),
        category: str(b.category, 80),
        contactPerson: str(b.contactPerson, 100),
        phone: str(b.phone, 40),
        email: str(b.email, 120),
      };
      if (!item.name) { res.status(400).json({ error: 'Supplier name is required.' }); return; }
      store.suppliers.push(item);
      saveHmsStore(store);
      res.status(201).json(item);
      return;
    }

    if (kind === 'services' && isAdmin) {
      const item = { id: nextId('cs'), code: str(b.code, 20).toUpperCase(), name: str(b.name, 140), departmentId: str(b.departmentId, 50) || 'doctor', price: Math.max(0, num(b.price)) };
      if (!item.name) { res.status(400).json({ error: 'Service name is required.' }); return; }
      store.catalogServices.push(item);
      saveHmsStore(store);
      res.status(201).json(item);
      return;
    }

    if (kind === 'diagnoses' && isAdmin) {
      const item = { id: nextId('dx'), code: str(b.code, 20).toUpperCase(), label: str(b.label, 180), category: str(b.category, 80) || 'General' };
      if (!item.label) { res.status(400).json({ error: 'Diagnosis label is required.' }); return; }
      store.catalogDiagnoses.push(item);
      saveHmsStore(store);
      res.status(201).json(item);
      return;
    }

    if (kind === 'otProcedures' && isAdmin) {
      const item = { id: nextId('otp'), code: str(b.code, 20).toUpperCase(), name: str(b.name, 160), specialty: str(b.specialty, 80), fee: Math.max(0, num(b.fee)) };
      if (!item.name) { res.status(400).json({ error: 'Procedure name is required.' }); return; }
      store.catalogOtProcedures.push(item);
      saveHmsStore(store);
      res.status(201).json(item);
      return;
    }

    if (kind === 'designations' && isAdmin) {
      const item = { id: nextId('dsg'), title: str(b.title, 100), departmentId: str(b.departmentId, 50) || 'doctor' };
      if (!item.title) { res.status(400).json({ error: 'Designation title is required.' }); return; }
      store.catalogDesignations.push(item);
      saveHmsStore(store);
      res.status(201).json(item);
      return;
    }

    if (kind === 'wards' && (isAdmin || hasPermission(store, req.hmsUser!.roleKey, 'ipd', 'edit'))) {
      const name = str(b.name, 100);
      const bedCount = Math.min(20, Math.max(1, Math.round(num(b.bedCount, 2))));
      const dailyRate = Math.max(0, num(b.dailyRate, 5000));
      const prefix = str(b.prefix, 6).toUpperCase() || 'W';
      if (!name) { res.status(400).json({ error: 'Ward name is required.' }); return; }
      const beds: HmsBed[] = Array.from({ length: bedCount }, (_, idx) => ({
        id: nextId('bed'),
        number: `${prefix}-${101 + idx}`,
        type: (['General', 'Private', 'Semi-Private', 'ICU', 'ER'].includes(b.bedType) ? b.bedType : 'General') as HmsBed['type'],
        dailyRate,
        status: 'Available',
        patientId: '',
        patientName: '',
      }));
      const ward = { id: nextId('wrd'), name, departmentId: str(b.departmentId, 40) || 'ipd', floor: str(b.floor, 40) || 'Floor 1', beds };
      store.wards.push(ward);
      addHmsAudit(store, req.hmsUser!, 'create_ward', 'wards', ward.id, `Added ward ${ward.name} (${bedCount} beds)`);
      saveHmsStore(store);
      res.status(201).json(ward);
      return;
    }

    res.status(403).json({ error: 'Catalog kind invalid or permission denied.' });
  });

  app.patch('/api/hms/medicines/:id', requireHmsAuth, requireAnyPerm([['pharmacy', 'edit'], ['settings', 'manage']]), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const med = store.medicines.find((m) => m.id === req.params.id);
    if (!med) { res.status(404).json({ error: 'Medicine not found.' }); return; }
    if (req.body?.stockQty !== undefined) med.stockQty = Math.max(0, Math.round(num(req.body.stockQty)));
    if (req.body?.salePrice !== undefined) med.salePrice = Math.max(0, num(req.body.salePrice));
    if (req.body?.reorderLevel !== undefined) med.reorderLevel = Math.max(0, Math.round(num(req.body.reorderLevel)));
    if (typeof req.body?.batchNumber === 'string') med.batchNumber = str(req.body.batchNumber, 60);
    if (typeof req.body?.expiryDate === 'string') med.expiryDate = str(req.body.expiryDate, 20);
    if (typeof req.body?.active === 'boolean') med.active = req.body.active;
    addHmsAudit(store, req.hmsUser!, 'update_medicine', 'medicines', med.id, `Updated stock/pricing for ${med.brandName} (qty=${med.stockQty})`);
    saveHmsStore(store);
    res.json(med);
  });

  // ---------------------------------------------------------------------------
  // Patients
  // ---------------------------------------------------------------------------
  app.post('/api/hms/patients', requireHmsAuth, requirePerm('patients', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const fullName = str(req.body?.fullName, 140);
    const phone = str(req.body?.phone, 40);
    if (!fullName || !phone) {
      res.status(400).json({ error: 'Patient full name and phone number are required.' });
      return;
    }
    store.counters.mrn += 1;
    const now = new Date().toISOString();
    const patient = {
      id: nextId('pat'),
      mrn: `HMS-${new Date().getFullYear()}-${store.counters.mrn}`,
      fullName,
      cnicOrId: str(req.body?.cnicOrId, 40),
      dateOfBirth: str(req.body?.dateOfBirth, 20),
      gender: (['Male', 'Female', 'Other'].includes(req.body?.gender) ? req.body.gender : 'Male') as 'Male' | 'Female' | 'Other',
      phone,
      email: str(req.body?.email, 120),
      address: str(req.body?.address, 260),
      bloodGroup: str(req.body?.bloodGroup, 10),
      allergies: str(req.body?.allergies, 200) || 'None reported',
      emergencyContact: str(req.body?.emergencyContact, 140),
      status: 'Active' as const,
      registeredBy: req.hmsUser!.fullName,
      createdAt: now,
      updatedAt: now,
    };
    store.patients.unshift(patient);
    addHmsAudit(store, req.hmsUser!, 'create_patient', 'patients', patient.id, `Registered patient ${patient.fullName} (${patient.mrn})`);
    pushHmsNotification(store, 'reception', 'New patient registered', `${patient.fullName} (${patient.mrn}) added to central registry.`, 'info');
    saveHmsStore(store);
    res.status(201).json(patient);
  });

  app.patch('/api/hms/patients/:id', requireHmsAuth, requirePerm('patients', 'edit'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.params.id);
    if (!patient) { res.status(404).json({ error: 'Patient not found.' }); return; }
    if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) patient.fullName = str(req.body.fullName, 140);
    if (typeof req.body?.phone === 'string' && req.body.phone.trim()) patient.phone = str(req.body.phone, 40);
    if (typeof req.body?.email === 'string') patient.email = str(req.body.email, 120);
    if (typeof req.body?.address === 'string') patient.address = str(req.body.address, 260);
    if (typeof req.body?.bloodGroup === 'string') patient.bloodGroup = str(req.body.bloodGroup, 10);
    if (typeof req.body?.allergies === 'string') patient.allergies = str(req.body.allergies, 200);
    if (typeof req.body?.emergencyContact === 'string') patient.emergencyContact = str(req.body.emergencyContact, 140);
    if (['Active', 'Admitted', 'Discharged', 'Inactive'].includes(req.body?.status)) patient.status = req.body.status;
    patient.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'update_patient', 'patients', patient.id, `Updated patient ${patient.mrn}`);
    saveHmsStore(store);
    res.json(patient);
  });

  // ---------------------------------------------------------------------------
  // Appointments & Queue (Reception / Doctor)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/appointments', requireHmsAuth, requireAnyPerm([['appointments', 'create'], ['reception', 'create']]), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    if (!patient) { res.status(400).json({ error: 'Valid patient selection is required.' }); return; }
    const doctor = store.users.find((u) => u.id === req.body?.doctorId);
    const dept = store.departments.find((d) => d.id === (req.body?.departmentId || doctor?.departmentId || 'doctor'));
    store.counters.token += 1;
    const now = new Date().toISOString();
    const fee = Math.max(0, num(req.body?.fee, 3500));
    const apt = {
      id: nextId('apt'),
      tokenNumber: `T-${store.counters.token}`,
      patientId: patient.id,
      patientName: patient.fullName,
      departmentId: dept?.id || 'doctor',
      departmentName: dept?.name || 'Doctors & OPD',
      doctorId: doctor?.id || 'usr_doc',
      doctorName: doctor?.fullName || 'Dr. Ayesha Tariq',
      visitType: (['OPD', 'Walk-in', 'Follow-up', 'Referral'].includes(req.body?.visitType) ? req.body.visitType : 'OPD') as 'OPD' | 'Walk-in' | 'Follow-up' | 'Referral',
      date: str(req.body?.date, 20) || now.slice(0, 10),
      time: str(req.body?.time, 10) || '10:00',
      status: (req.body?.visitType === 'Walk-in' ? 'Checked In' : 'Scheduled') as 'Scheduled' | 'Checked In',
      referralTo: str(req.body?.referralTo, 120),
      notes: str(req.body?.notes, 300),
      fee,
      createdBy: req.hmsUser!.fullName,
      createdAt: now,
      updatedAt: now,
    };
    store.appointments.unshift(apt);
    if (fee > 0) {
      createOrAppendInvoice(store, patient.id, patient.fullName, 'OPD & Reception', `OPD Consultation (${apt.doctorName})`, 1, fee);
    }
    pushHmsNotification(store, apt.departmentId, `New ${apt.visitType} Token ${apt.tokenNumber}`, `${patient.fullName} booked with ${apt.doctorName} on ${apt.date} ${apt.time}.`, 'info');
    addHmsAudit(store, req.hmsUser!, 'create_appointment', 'appointments', apt.id, `Booked ${apt.tokenNumber} for ${patient.fullName}`);
    saveHmsStore(store);
    res.status(201).json(apt);
  });

  app.patch('/api/hms/appointments/:id', requireHmsAuth, requireAnyPerm([['appointments', 'edit'], ['reception', 'edit'], ['doctor', 'edit']]), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const apt = store.appointments.find((a) => a.id === req.params.id);
    if (!apt) { res.status(404).json({ error: 'Appointment not found.' }); return; }
    const allowed = ['Scheduled', 'Checked In', 'Waiting', 'In Consultation', 'Completed', 'Cancelled', 'No Show'];
    if (allowed.includes(req.body?.status)) apt.status = req.body.status;
    if (typeof req.body?.date === 'string' && req.body.date) apt.date = str(req.body.date, 20);
    if (typeof req.body?.time === 'string' && req.body.time) apt.time = str(req.body.time, 10);
    if (typeof req.body?.notes === 'string') apt.notes = str(req.body.notes, 300);
    if (typeof req.body?.referralTo === 'string') apt.referralTo = str(req.body.referralTo, 120);
    apt.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'update_appointment', 'appointments', apt.id, `Updated ${apt.tokenNumber} status -> ${apt.status}`);
    saveHmsStore(store);
    res.json(apt);
  });

  // ---------------------------------------------------------------------------
  // Consultations (Doctor)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/consultations', requireHmsAuth, requirePerm('consultations', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    if (!patient) { res.status(400).json({ error: 'Patient is required.' }); return; }
    const now = new Date().toISOString();
    const consult = {
      id: nextId('con'),
      patientId: patient.id,
      patientName: patient.fullName,
      appointmentId: str(req.body?.appointmentId, 40),
      doctorId: req.hmsUser!.id,
      doctorName: req.hmsUser!.fullName,
      departmentId: req.hmsUser!.departmentId,
      date: now.slice(0, 10),
      chiefComplaint: str(req.body?.chiefComplaint, 300),
      medicalHistory: str(req.body?.medicalHistory, 600),
      clinicalNotes: str(req.body?.clinicalNotes, 1000),
      diagnosis: str(req.body?.diagnosis, 300),
      treatmentPlan: str(req.body?.treatmentPlan, 800),
      followUpDate: str(req.body?.followUpDate, 20),
      referralDepartment: str(req.body?.referralDepartment, 80),
      status: (req.body?.status === 'Draft' ? 'Draft' : 'Completed') as 'Draft' | 'Completed',
      createdAt: now,
      updatedAt: now,
    };
    if (!consult.chiefComplaint || !consult.diagnosis) {
      res.status(400).json({ error: 'Chief complaint and diagnosis are required.' });
      return;
    }
    store.consultations.unshift(consult);
    if (consult.appointmentId && consult.status === 'Completed') {
      const apt = store.appointments.find((a) => a.id === consult.appointmentId);
      if (apt) apt.status = 'Completed';
    }
    if (consult.referralDepartment) {
      pushHmsNotification(store, consult.referralDepartment, `Doctor Referral: ${patient.fullName}`, `${req.hmsUser!.fullName} referred ${patient.fullName} for review.`, 'info');
    }
    addHmsAudit(store, req.hmsUser!, 'create_consultation', 'consultations', consult.id, `Recorded consultation for ${patient.fullName}`);
    saveHmsStore(store);
    res.status(201).json(consult);
  });

  // ---------------------------------------------------------------------------
  // Prescriptions & Pharmacy Dispensing (Auto stock decrement + Invoice + Alerts)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/prescriptions', requireHmsAuth, requirePerm('prescriptions', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    if (!patient) { res.status(400).json({ error: 'Valid patient is required.' }); return; }
    const med = store.medicines.find((m) => m.id === req.body?.medicineId);
    const items = Array.isArray(req.body?.items) && req.body.items.length
      ? req.body.items.map((it: Record<string, unknown>) => {
          const found = store.medicines.find((m) => m.id === it.medicineId);
          return {
            medicineId: found?.id || str(it.medicineId, 40),
            medicineName: found ? `${found.brandName} (${found.genericName} ${found.strength})` : str(it.medicineName, 140),
            dosage: str(it.dosage, 60) || '1 tab',
            frequency: str(it.frequency, 60) || 'Twice daily',
            duration: str(it.duration, 60) || '5 days',
            quantity: Math.max(1, Math.round(num(it.quantity, 1))),
            controlled: Boolean(found?.controlled),
          };
        })
      : med
        ? [{
            medicineId: med.id,
            medicineName: `${med.brandName} (${med.genericName} ${med.strength})`,
            dosage: str(req.body?.dosage, 60) || '1 tab',
            frequency: str(req.body?.frequency, 60) || 'Twice daily',
            duration: str(req.body?.duration, 60) || '5 days',
            quantity: Math.max(1, Math.round(num(req.body?.quantity, 10))),
            controlled: med.controlled,
          }]
        : [];

    if (!items.length) {
      res.status(400).json({ error: 'Select at least one medicine for the prescription.' });
      return;
    }

    const rx = {
      id: nextId('rx'),
      patientId: patient.id,
      patientName: patient.fullName,
      consultationId: str(req.body?.consultationId, 40),
      doctorId: req.hmsUser!.id,
      doctorName: req.hmsUser!.fullName,
      items,
      instructions: str(req.body?.instructions, 300),
      status: 'Ordered' as const,
      dispensedBy: '',
      dispensedAt: '',
      createdAt: new Date().toISOString(),
    };
    store.prescriptions.unshift(rx);
    pushHmsNotification(store, 'pharmacy', `New Prescription: ${patient.fullName}`, `${items.length} item(s) ordered by ${rx.doctorName}.`, items.some((i: { controlled: boolean }) => i.controlled) ? 'warning' : 'info');
    addHmsAudit(store, req.hmsUser!, 'create_prescription', 'prescriptions', rx.id, `Prescribed ${items.length} item(s) for ${patient.fullName}`);
    saveHmsStore(store);
    res.status(201).json(rx);
  });

  app.post('/api/hms/prescriptions/:id/dispense', requireHmsAuth, requirePerm('pharmacy', 'approve'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const rx = store.prescriptions.find((p) => p.id === req.params.id);
    if (!rx) { res.status(404).json({ error: 'Prescription not found.' }); return; }
    if (rx.status === 'Dispensed') { res.status(400).json({ error: 'Prescription is already dispensed.' }); return; }

    let totalCost = 0;
    const invoiceItems: Array<{ description: string; qty: number; unitPrice: number; total: number }> = [];
    for (const item of rx.items) {
      const med = store.medicines.find((m) => m.id === item.medicineId);
      if (med) {
        if (med.stockQty < item.quantity) {
          res.status(400).json({ error: `Insufficient stock for ${med.brandName}: available ${med.stockQty}, required ${item.quantity}.` });
          return;
        }
        med.stockQty -= item.quantity;
        const lineTotal = item.quantity * med.salePrice;
        totalCost += lineTotal;
        invoiceItems.push({ description: `${med.brandName} ${med.strength}`, qty: item.quantity, unitPrice: med.salePrice, total: lineTotal });
        if (med.stockQty <= med.reorderLevel) {
          pushHmsNotification(store, 'pharmacy', `Low stock: ${med.brandName}`, `Stock fell to ${med.stockQty} (reorder level ${med.reorderLevel}).`, 'warning');
          pushHmsNotification(store, 'inventory', `Restock requested: ${med.brandName}`, `Pharmacy stock at ${med.stockQty}.`, 'warning');
        }
      }
    }

    rx.status = 'Dispensed';
    rx.dispensedBy = req.hmsUser!.fullName;
    rx.dispensedAt = new Date().toISOString();

    if (totalCost > 0) {
      store.counters.inv += 1;
      const now = new Date().toISOString();
      store.invoices.unshift({
        id: nextId('inv'),
        invoiceNumber: `INV-${store.counters.inv}`,
        patientId: rx.patientId,
        patientName: rx.patientName,
        department: 'Pharmacy',
        items: invoiceItems,
        discount: 0,
        total: totalCost,
        paid: 0,
        balance: totalCost,
        status: 'Unpaid',
        payments: [],
        refundAmount: 0,
        refundReason: '',
        createdAt: now,
        updatedAt: now,
      });
    }

    pushHmsNotification(store, 'billing', `Pharmacy invoice generated`, `Dispensed medications for ${rx.patientName} (${store.hospitalProfile.currency} ${totalCost}).`, 'info');
    addHmsAudit(store, req.hmsUser!, 'dispense_prescription', 'prescriptions', rx.id, `Dispensed Rx for ${rx.patientName} (total=${totalCost})`);
    saveHmsStore(store);
    res.json(rx);
  });

  // ---------------------------------------------------------------------------
  // Laboratory Orders & Workflow
  // ---------------------------------------------------------------------------
  app.post('/api/hms/lab-orders', requireHmsAuth, requireAnyPerm([['lab_orders', 'create'], ['laboratory', 'create']]), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    const test = store.labCatalog.find((t) => t.id === req.body?.testId);
    if (!patient || !test) {
      res.status(400).json({ error: 'Valid patient and lab test are required.' });
      return;
    }
    store.counters.lab += 1;
    const now = new Date().toISOString();
    const order = {
      id: nextId('lo'),
      orderNumber: `LAB-${store.counters.lab}`,
      patientId: patient.id,
      patientName: patient.fullName,
      doctorId: req.hmsUser!.id,
      doctorName: str(req.body?.doctorName, 120) || req.hmsUser!.fullName,
      departmentId: req.hmsUser!.departmentId,
      testId: test.id,
      testCode: test.code,
      testName: test.name,
      specimenType: test.specimenType,
      sampleId: `SMP-${store.counters.lab}`,
      priority: (['Routine', 'Urgent', 'STAT'].includes(req.body?.priority) ? req.body.priority : 'Routine') as 'Routine' | 'Urgent' | 'STAT',
      status: 'Requested' as const,
      rejectionReason: '',
      resultValue: '',
      unit: test.unit,
      referenceRange: test.referenceRange,
      qcNote: '',
      verifiedBy: '',
      approvedBy: '',
      price: test.price,
      billed: true,
      createdAt: now,
      updatedAt: now,
    };
    store.labOrders.unshift(order);
    createOrAppendInvoice(store, patient.id, patient.fullName, 'Laboratory', test.name, 1, test.price);
    pushHmsNotification(store, 'laboratory', `New ${order.priority} Lab Order ${order.orderNumber}`, `${test.name} for ${patient.fullName}.`, order.priority === 'STAT' ? 'urgent' : order.priority === 'Urgent' ? 'warning' : 'info');
    addHmsAudit(store, req.hmsUser!, 'create_lab_order', 'labOrders', order.id, `Ordered ${test.name} (${order.orderNumber}) for ${patient.fullName}`);
    saveHmsStore(store);
    res.status(201).json(order);
  });

  app.patch('/api/hms/lab-orders/:id', requireHmsAuth, requirePerm('laboratory', 'edit'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const order = store.labOrders.find((o) => o.id === req.params.id);
    if (!order) { res.status(404).json({ error: 'Lab order not found.' }); return; }
    const nextStatus = req.body?.status;

    if (nextStatus === 'Approved' || nextStatus === 'Verified') {
      if (!hasPermission(store, req.hmsUser!.roleKey, 'laboratory', 'approve')) {
        res.status(403).json({ error: 'Forbidden: requires laboratory approve permission.' });
        return;
      }
      if (nextStatus === 'Verified') order.verifiedBy = req.hmsUser!.fullName;
      if (nextStatus === 'Approved') {
        order.approvedBy = req.hmsUser!.fullName;
        if (!order.verifiedBy) order.verifiedBy = req.hmsUser!.fullName;
        pushHmsNotification(store, 'doctor', `Lab Result Approved: ${order.orderNumber}`, `${order.testName} for ${order.patientName}: ${order.resultValue} ${order.unit}`, 'info');
      }
    }

    const validStatuses = ['Requested', 'Sample Collected', 'Processing', 'Rejected', 'Result Entered', 'Verified', 'Approved'];
    if (validStatuses.includes(nextStatus)) order.status = nextStatus;
    if (typeof req.body?.resultValue === 'string') order.resultValue = str(req.body.resultValue, 400);
    if (typeof req.body?.qcNote === 'string') order.qcNote = str(req.body.qcNote, 300);
    if (typeof req.body?.rejectionReason === 'string') order.rejectionReason = str(req.body.rejectionReason, 240);
    order.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'update_lab_order', 'labOrders', order.id, `${order.orderNumber} -> ${order.status}`);
    saveHmsStore(store);
    res.json(order);
  });

  // ---------------------------------------------------------------------------
  // Radiology Orders & Workflow
  // ---------------------------------------------------------------------------
  app.post('/api/hms/radiology-orders', requireHmsAuth, requireAnyPerm([['radiology_orders', 'create'], ['radiology', 'create']]), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    const proc = store.imagingCatalog.find((p) => p.id === req.body?.procedureId);
    if (!patient || !proc) {
      res.status(400).json({ error: 'Valid patient and imaging procedure are required.' });
      return;
    }
    store.counters.rad += 1;
    const now = new Date().toISOString();
    const order = {
      id: nextId('ro'),
      orderNumber: `RAD-${store.counters.rad}`,
      patientId: patient.id,
      patientName: patient.fullName,
      doctorId: req.hmsUser!.id,
      doctorName: req.hmsUser!.fullName,
      procedureId: proc.id,
      modality: proc.modality,
      procedureName: proc.name,
      scheduledDate: str(req.body?.scheduledDate, 20) || now.slice(0, 10),
      prepInstructions: proc.prepInstructions,
      assignedRadiologist: str(req.body?.assignedRadiologist, 120) || 'Dr. Kamran Siddiqui',
      status: 'Requested' as const,
      reportText: '',
      verifiedBy: '',
      approvedBy: '',
      price: proc.price,
      billed: true,
      createdAt: now,
      updatedAt: now,
    };
    store.radiologyOrders.unshift(order);
    createOrAppendInvoice(store, patient.id, patient.fullName, 'Radiology', proc.name, 1, proc.price);
    pushHmsNotification(store, 'radiology', `New Imaging Request ${order.orderNumber}`, `${proc.modality}: ${proc.name} for ${patient.fullName}.`, 'info');
    addHmsAudit(store, req.hmsUser!, 'create_radiology_order', 'radiologyOrders', order.id, `Ordered ${proc.name} (${order.orderNumber})`);
    saveHmsStore(store);
    res.status(201).json(order);
  });

  app.patch('/api/hms/radiology-orders/:id', requireHmsAuth, requirePerm('radiology', 'edit'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const order = store.radiologyOrders.find((o) => o.id === req.params.id);
    if (!order) { res.status(404).json({ error: 'Radiology order not found.' }); return; }
    const nextStatus = req.body?.status;

    if (nextStatus === 'Approved' || nextStatus === 'Verified') {
      if (!hasPermission(store, req.hmsUser!.roleKey, 'radiology', 'approve')) {
        res.status(403).json({ error: 'Forbidden: requires radiology approve permission.' });
        return;
      }
      if (nextStatus === 'Verified') order.verifiedBy = req.hmsUser!.fullName;
      if (nextStatus === 'Approved') {
        order.approvedBy = req.hmsUser!.fullName;
        if (!order.verifiedBy) order.verifiedBy = req.hmsUser!.fullName;
        pushHmsNotification(store, 'doctor', `Radiology Report Approved: ${order.orderNumber}`, `${order.procedureName} report ready for ${order.patientName}.`, 'info');
      }
    }

    const validStatuses = ['Requested', 'Scheduled', 'In Progress', 'Reported', 'Verified', 'Approved'];
    if (validStatuses.includes(nextStatus)) order.status = nextStatus;
    if (typeof req.body?.reportText === 'string') order.reportText = str(req.body.reportText, 1200);
    if (typeof req.body?.scheduledDate === 'string') order.scheduledDate = str(req.body.scheduledDate, 20);
    order.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'update_radiology_order', 'radiologyOrders', order.id, `${order.orderNumber} -> ${order.status}`);
    saveHmsStore(store);
    res.json(order);
  });

  // ---------------------------------------------------------------------------
  // Nursing Records
  // ---------------------------------------------------------------------------
  app.post('/api/hms/nursing-records', requireHmsAuth, requirePerm('nursing', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    if (!patient) { res.status(400).json({ error: 'Valid patient is required.' }); return; }
    const rec = {
      id: nextId('nr'),
      patientId: patient.id,
      patientName: patient.fullName,
      nurseId: req.hmsUser!.id,
      nurseName: req.hmsUser!.fullName,
      recordType: (str(req.body?.recordType, 40) || 'Vital Signs') as 'Vital Signs',
      wardBed: str(req.body?.wardBed, 80) || 'OPD',
      bp: str(req.body?.bp, 20),
      temperature: str(req.body?.temperature, 20),
      pulse: str(req.body?.pulse, 20),
      spo2: str(req.body?.spo2, 20),
      shift: (['Morning', 'Evening', 'Night'].includes(req.body?.shift) ? req.body.shift : 'Morning') as 'Morning' | 'Evening' | 'Night',
      status: (req.body?.status === 'Open' ? 'Open' : 'Completed') as 'Open' | 'Completed',
      notes: str(req.body?.notes, 600),
      createdAt: new Date().toISOString(),
    };
    store.nursingRecords.unshift(rec);
    addHmsAudit(store, req.hmsUser!, 'create_nursing_record', 'nursingRecords', rec.id, `${rec.recordType} logged for ${patient.fullName}`);
    saveHmsStore(store);
    res.status(201).json(rec);
  });

  // ---------------------------------------------------------------------------
  // Emergency Cases
  // ---------------------------------------------------------------------------
  app.post('/api/hms/emergency-cases', requireHmsAuth, requirePerm('emergency', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    let patient = store.patients.find((p) => p.id === req.body?.patientId);
    if (!patient) {
      const name = str(req.body?.patientName, 140);
      if (!name) { res.status(400).json({ error: 'Patient or patient name is required.' }); return; }
      store.counters.mrn += 1;
      const now = new Date().toISOString();
      patient = {
        id: nextId('pat'),
        mrn: `HMS-${new Date().getFullYear()}-${store.counters.mrn}`,
        fullName: name,
        cnicOrId: '',
        dateOfBirth: '',
        gender: 'Other',
        phone: str(req.body?.phone, 40) || 'ER Walk-in',
        email: '',
        address: '',
        bloodGroup: '',
        allergies: 'Pending verification',
        emergencyContact: '',
        status: 'Active',
        registeredBy: req.hmsUser!.fullName,
        createdAt: now,
        updatedAt: now,
      };
      store.patients.unshift(patient);
    }

    store.counters.er += 1;
    const now = new Date().toISOString();
    const erCase = {
      id: nextId('er'),
      caseNumber: `ER-${store.counters.er}`,
      patientId: patient.id,
      patientName: patient.fullName,
      triageLevel: (['Red (Immediate)', 'Orange (Urgent)', 'Yellow (Moderate)', 'Green (Minor)'].includes(req.body?.triageLevel)
        ? req.body.triageLevel
        : 'Yellow (Moderate)') as 'Red (Immediate)' | 'Orange (Urgent)' | 'Yellow (Moderate)' | 'Green (Minor)',
      chiefComplaint: str(req.body?.chiefComplaint, 300),
      assignedDoctor: str(req.body?.assignedDoctor, 120) || 'Dr. Usman Farooq',
      vitals: str(req.body?.vitals, 200),
      initialAssessment: str(req.body?.initialAssessment, 500),
      treatmentNotes: str(req.body?.treatmentNotes, 500),
      status: 'Waiting' as const,
      disposition: '',
      createdBy: req.hmsUser!.fullName,
      createdAt: now,
      updatedAt: now,
    };
    store.emergencyCases.unshift(erCase);
    if (erCase.triageLevel.startsWith('Red')) {
      pushHmsNotification(store, 'emergency', `CRITICAL TRIAGE: ${erCase.caseNumber}`, `${patient.fullName} — ${erCase.chiefComplaint}`, 'urgent');
    }
    addHmsAudit(store, req.hmsUser!, 'create_er_case', 'emergencyCases', erCase.id, `Registered ${erCase.caseNumber} (${erCase.triageLevel})`);
    saveHmsStore(store);
    res.status(201).json(erCase);
  });

  app.patch('/api/hms/emergency-cases/:id', requireHmsAuth, requirePerm('emergency', 'edit'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const erCase = store.emergencyCases.find((e) => e.id === req.params.id);
    if (!erCase) { res.status(404).json({ error: 'Emergency case not found.' }); return; }
    if (['Waiting', 'In Treatment', 'Admitted', 'Transferred', 'Discharged'].includes(req.body?.status)) erCase.status = req.body.status;
    if (typeof req.body?.treatmentNotes === 'string') erCase.treatmentNotes = str(req.body.treatmentNotes, 600);
    if (typeof req.body?.vitals === 'string') erCase.vitals = str(req.body.vitals, 200);
    if (typeof req.body?.disposition === 'string') erCase.disposition = str(req.body.disposition, 200);
    erCase.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'update_er_case', 'emergencyCases', erCase.id, `${erCase.caseNumber} -> ${erCase.status}`);
    saveHmsStore(store);
    res.json(erCase);
  });

  // ---------------------------------------------------------------------------
  // IPD Admissions, Bed Allocation & Discharge
  // ---------------------------------------------------------------------------
  app.post('/api/hms/admissions', requireHmsAuth, requirePerm('ipd', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    const ward = store.wards.find((w) => w.id === req.body?.wardId);
    const bed = ward?.beds.find((b) => b.id === req.body?.bedId);
    if (!patient || !ward || !bed) {
      res.status(400).json({ error: 'Valid patient, ward, and bed are required.' });
      return;
    }
    if (bed.status !== 'Available') {
      res.status(400).json({ error: `Bed ${bed.number} is currently ${bed.status}.` });
      return;
    }
    store.counters.adm += 1;
    const now = new Date().toISOString();
    bed.status = 'Occupied';
    bed.patientId = patient.id;
    bed.patientName = patient.fullName;
    patient.status = 'Admitted';

    const adm = {
      id: nextId('adm'),
      admissionNumber: `ADM-${store.counters.adm}`,
      patientId: patient.id,
      patientName: patient.fullName,
      wardId: ward.id,
      wardName: ward.name,
      bedId: bed.id,
      bedNumber: bed.number,
      admittingDoctor: str(req.body?.admittingDoctor, 120) || 'Dr. Ayesha Tariq',
      reason: str(req.body?.reason, 300),
      status: 'Admitted' as const,
      roundsNotes: '',
      dailyProgress: '',
      treatmentSummary: '',
      dischargeSummary: '',
      admittedAt: now,
      dischargedAt: '',
    };
    store.admissions.unshift(adm);
    createOrAppendInvoice(store, patient.id, patient.fullName, 'IPD & Wards', `Bed Charge (${ward.name} / ${bed.number}) - Day 1`, 1, bed.dailyRate);
    pushHmsNotification(store, 'nursing', `New IPD Admission: ${adm.bedNumber}`, `${patient.fullName} admitted to ${ward.name}.`, 'info');
    addHmsAudit(store, req.hmsUser!, 'create_admission', 'admissions', adm.id, `Admitted ${patient.fullName} to ${ward.name} / ${bed.number}`);
    saveHmsStore(store);
    res.status(201).json(adm);
  });

  app.patch('/api/hms/admissions/:id', requireHmsAuth, requirePerm('ipd', 'edit'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const adm = store.admissions.find((a) => a.id === req.params.id);
    if (!adm) { res.status(404).json({ error: 'Admission not found.' }); return; }
    if (typeof req.body?.roundsNotes === 'string') adm.roundsNotes = str(req.body.roundsNotes, 600);
    if (typeof req.body?.dailyProgress === 'string') adm.dailyProgress = str(req.body.dailyProgress, 600);
    if (typeof req.body?.treatmentSummary === 'string') adm.treatmentSummary = str(req.body.treatmentSummary, 600);
    if (typeof req.body?.dischargeSummary === 'string') adm.dischargeSummary = str(req.body.dischargeSummary, 600);

    if (req.body?.status === 'Discharged' && adm.status !== 'Discharged') {
      adm.status = 'Discharged';
      adm.dischargedAt = new Date().toISOString();
      const ward = store.wards.find((w) => w.id === adm.wardId);
      const bed = ward?.beds.find((b) => b.id === adm.bedId);
      if (bed) {
        bed.status = 'Available';
        bed.patientId = '';
        bed.patientName = '';
      }
      const patient = store.patients.find((p) => p.id === adm.patientId);
      if (patient) patient.status = 'Discharged';
      pushHmsNotification(store, 'billing', `Discharge Billing Check: ${adm.admissionNumber}`, `${adm.patientName} discharged from ${adm.bedNumber}. Finalize balance.`, 'warning');
    } else if (['Requested', 'Admitted', 'Transferred', 'Discharge Requested'].includes(req.body?.status)) {
      adm.status = req.body.status;
    }

    addHmsAudit(store, req.hmsUser!, 'update_admission', 'admissions', adm.id, `${adm.admissionNumber} -> ${adm.status}`);
    saveHmsStore(store);
    res.json(adm);
  });

  // ---------------------------------------------------------------------------
  // Operation Theatre (OT)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/ot-bookings', requireHmsAuth, requirePerm('ot', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    if (!patient) { res.status(400).json({ error: 'Valid patient is required.' }); return; }
    store.counters.ot += 1;
    const now = new Date().toISOString();
    const booking = {
      id: nextId('ot'),
      bookingNumber: `OT-${store.counters.ot}`,
      patientId: patient.id,
      patientName: patient.fullName,
      roomName: str(req.body?.roomName, 60) || 'OT Suite 1',
      procedureName: str(req.body?.procedureName, 160),
      surgeon: str(req.body?.surgeon, 120) || 'Dr. Bilal Ahmed',
      anesthetist: str(req.body?.anesthetist, 120),
      scheduledDate: str(req.body?.scheduledDate, 20) || now.slice(0, 10),
      scheduledTime: str(req.body?.scheduledTime, 10) || '09:00',
      status: 'Scheduled' as const,
      preOpAssessment: str(req.body?.preOpAssessment, 500),
      consentSigned: Boolean(req.body?.consentSigned),
      safetyChecklistDone: Boolean(req.body?.safetyChecklistDone),
      anesthesiaNotes: '',
      operationNotes: '',
      postOpNotes: '',
      consumables: str(req.body?.consumables, 300),
      fee: Math.max(0, num(req.body?.fee, 50000)),
      createdAt: now,
      updatedAt: now,
    };
    if (!booking.procedureName) { res.status(400).json({ error: 'Procedure name is required.' }); return; }
    store.otBookings.unshift(booking);
    addHmsAudit(store, req.hmsUser!, 'create_ot_booking', 'otBookings', booking.id, `Scheduled ${booking.procedureName} (${booking.bookingNumber})`);
    saveHmsStore(store);
    res.status(201).json(booking);
  });

  app.patch('/api/hms/ot-bookings/:id', requireHmsAuth, requirePerm('ot', 'edit'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const bk = store.otBookings.find((b) => b.id === req.params.id);
    if (!bk) { res.status(404).json({ error: 'OT booking not found.' }); return; }
    const prevStatus = bk.status;
    if (['Requested', 'Scheduled', 'Pre-Op', 'In Surgery', 'Post-Op', 'Completed', 'Cancelled'].includes(req.body?.status)) bk.status = req.body.status;
    if (typeof req.body?.consentSigned === 'boolean') bk.consentSigned = req.body.consentSigned;
    if (typeof req.body?.safetyChecklistDone === 'boolean') bk.safetyChecklistDone = req.body.safetyChecklistDone;
    if (typeof req.body?.anesthesiaNotes === 'string') bk.anesthesiaNotes = str(req.body.anesthesiaNotes, 600);
    if (typeof req.body?.operationNotes === 'string') bk.operationNotes = str(req.body.operationNotes, 800);
    if (typeof req.body?.postOpNotes === 'string') bk.postOpNotes = str(req.body.postOpNotes, 600);
    bk.updatedAt = new Date().toISOString();

    if (bk.status === 'Completed' && prevStatus !== 'Completed' && bk.fee > 0) {
      createOrAppendInvoice(store, bk.patientId, bk.patientName, 'Operation Theatre', `Surgery: ${bk.procedureName} (${bk.bookingNumber})`, 1, bk.fee);
      pushHmsNotification(store, 'billing', `OT Invoice Generated: ${bk.bookingNumber}`, `${bk.procedureName} completed for ${bk.patientName}.`, 'info');
    }

    addHmsAudit(store, req.hmsUser!, 'update_ot_booking', 'otBookings', bk.id, `${bk.bookingNumber} -> ${bk.status}`);
    saveHmsStore(store);
    res.json(bk);
  });

  // ---------------------------------------------------------------------------
  // Billing & Finance (Invoices, Payments, Discounts, Refunds)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/invoices', requireHmsAuth, requirePerm('billing', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    const description = str(req.body?.description, 200);
    const unitPrice = Math.max(0, num(req.body?.amount));
    if (!patient || !description || unitPrice <= 0) {
      res.status(400).json({ error: 'Valid patient, description, and positive amount are required.' });
      return;
    }
    const inv = createOrAppendInvoice(
      store,
      patient.id,
      patient.fullName,
      str(req.body?.department, 60) || 'General',
      description,
      Math.max(1, num(req.body?.qty, 1)),
      unitPrice
    );
    addHmsAudit(store, req.hmsUser!, 'create_invoice', 'invoices', inv.id, `Created ${inv.invoiceNumber} (${inv.total})`);
    saveHmsStore(store);
    res.status(201).json(inv);
  });

  app.post('/api/hms/invoices/:id/pay', requireHmsAuth, requirePerm('billing', 'edit'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const inv = store.invoices.find((i) => i.id === req.params.id);
    if (!inv) { res.status(404).json({ error: 'Invoice not found.' }); return; }
    const amount = Math.round(num(req.body?.amount));
    if (amount <= 0) { res.status(400).json({ error: 'Payment amount must be greater than zero.' }); return; }
    const discount = Math.max(0, Math.round(num(req.body?.discount, 0)));
    if (discount > 0 && hasPermission(store, req.hmsUser!.roleKey, 'billing', 'approve')) {
      inv.discount = Math.min(inv.total, inv.discount + discount);
    }
    const method = str(req.body?.method, 40) || 'Cash';
    inv.payments.push({
      id: nextId('pay'),
      amount,
      method,
      date: new Date().toISOString().slice(0, 10),
      receivedBy: req.hmsUser!.fullName,
    });
    inv.paid += amount;
    inv.balance = Math.max(0, inv.total - inv.discount - inv.paid);
    inv.status = inv.balance === 0 ? 'Paid' : 'Partial';
    inv.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'record_payment', 'invoices', inv.id, `Received ${amount} (${method}) on ${inv.invoiceNumber}`);
    saveHmsStore(store);
    res.json(inv);
  });

  app.post('/api/hms/invoices/:id/refund', requireHmsAuth, requirePerm('billing', 'approve'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const inv = store.invoices.find((i) => i.id === req.params.id);
    if (!inv) { res.status(404).json({ error: 'Invoice not found.' }); return; }
    const refundAmount = Math.max(0, Math.round(num(req.body?.refundAmount)));
    if (refundAmount <= 0 || refundAmount > inv.paid) {
      res.status(400).json({ error: 'Refund amount must be between 1 and total paid amount.' });
      return;
    }
    inv.refundAmount = refundAmount;
    inv.refundReason = str(req.body?.refundReason, 240);
    inv.status = 'Refunded';
    inv.updatedAt = new Date().toISOString();
    addHmsAudit(store, req.hmsUser!, 'refund_invoice', 'invoices', inv.id, `Approved refund ${refundAmount} on ${inv.invoiceNumber}`);
    saveHmsStore(store);
    res.json(inv);
  });

  // ---------------------------------------------------------------------------
  // Inventory & Procurement
  // ---------------------------------------------------------------------------
  app.post('/api/hms/inventory', requireHmsAuth, requirePerm('inventory', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const quantity = Math.max(0, Math.round(num(req.body?.quantity)));
    const reorderLevel = Math.max(0, Math.round(num(req.body?.reorderLevel, 10)));
    const item = {
      id: nextId('itm'),
      sku: str(req.body?.sku, 30).toUpperCase() || `SKU-${Date.now().toString().slice(-4)}`,
      name: str(req.body?.name, 140),
      category: (['Medical Supply', 'Surgical Supply', 'Lab Consumable', 'Equipment'].includes(req.body?.category) ? req.body.category : 'Medical Supply') as 'Medical Supply' | 'Surgical Supply' | 'Lab Consumable' | 'Equipment',
      quantity,
      unit: str(req.body?.unit, 30) || 'Unit',
      reorderLevel,
      supplierName: str(req.body?.supplierName, 120),
      location: str(req.body?.location, 100) || 'Central Store',
      maintenanceDue: str(req.body?.maintenanceDue, 20),
      status: (quantity <= reorderLevel ? 'Low Stock' : 'In Stock') as 'In Stock' | 'Low Stock' | 'Maintenance Due',
    };
    if (!item.name) { res.status(400).json({ error: 'Item name is required.' }); return; }
    store.inventoryItems.unshift(item);
    addHmsAudit(store, req.hmsUser!, 'create_inventory_item', 'inventory', item.id, `Added ${item.name} (${item.quantity} ${item.unit})`);
    saveHmsStore(store);
    res.status(201).json(item);
  });

  app.post('/api/hms/purchase-orders', requireHmsAuth, requirePerm('inventory', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    store.counters.po += 1;
    const po = {
      id: nextId('po'),
      poNumber: `PO-${store.counters.po}`,
      supplierName: str(req.body?.supplierName, 120),
      department: str(req.body?.department, 80) || 'Central Store',
      itemSummary: str(req.body?.itemSummary, 240),
      amount: Math.max(0, num(req.body?.amount)),
      status: 'Requested' as const,
      createdBy: req.hmsUser!.fullName,
      createdAt: new Date().toISOString(),
      receivedAt: '',
    };
    if (!po.supplierName || !po.itemSummary) { res.status(400).json({ error: 'Supplier and item summary are required.' }); return; }
    store.purchaseOrders.unshift(po);
    addHmsAudit(store, req.hmsUser!, 'create_po', 'purchaseOrders', po.id, `Created ${po.poNumber} for ${po.supplierName}`);
    saveHmsStore(store);
    res.status(201).json(po);
  });

  app.patch('/api/hms/purchase-orders/:id', requireHmsAuth, requirePerm('inventory', 'edit'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const po = store.purchaseOrders.find((p) => p.id === req.params.id);
    if (!po) { res.status(404).json({ error: 'Purchase order not found.' }); return; }
    if (['Requested', 'Ordered', 'Received', 'Cancelled'].includes(req.body?.status)) {
      po.status = req.body.status;
      if (po.status === 'Received') po.receivedAt = new Date().toISOString();
    }
    addHmsAudit(store, req.hmsUser!, 'update_po', 'purchaseOrders', po.id, `${po.poNumber} -> ${po.status}`);
    saveHmsStore(store);
    res.json(po);
  });

  // ---------------------------------------------------------------------------
  // HR (Employees, Attendance, Leaves, Payroll)
  // ---------------------------------------------------------------------------
  app.post('/api/hms/hr/employees', requireHmsAuth, requirePerm('hr', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const emp = {
      id: nextId('emp'),
      employeeCode: `EMP-${101 + store.hrEmployees.length}`,
      fullName: str(req.body?.fullName, 120),
      designation: str(req.body?.designation, 100),
      departmentId: str(req.body?.departmentId, 50) || 'doctor',
      phone: str(req.body?.phone, 40),
      email: str(req.body?.email, 120),
      shift: (['Morning', 'Evening', 'Night', 'Rotational'].includes(req.body?.shift) ? req.body.shift : 'Morning') as 'Morning' | 'Evening' | 'Night' | 'Rotational',
      baseSalary: Math.max(0, num(req.body?.baseSalary)),
      status: 'Active' as const,
      joinedDate: str(req.body?.joinedDate, 20) || new Date().toISOString().slice(0, 10),
    };
    if (!emp.fullName) { res.status(400).json({ error: 'Employee name is required.' }); return; }
    store.hrEmployees.unshift(emp);
    addHmsAudit(store, req.hmsUser!, 'create_employee', 'hrEmployees', emp.id, `Added employee ${emp.fullName}`);
    saveHmsStore(store);
    res.status(201).json(emp);
  });

  app.post('/api/hms/hr/attendance', requireHmsAuth, requirePerm('hr', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const emp = store.hrEmployees.find((e) => e.id === req.body?.employeeId);
    if (!emp) { res.status(400).json({ error: 'Valid employee is required.' }); return; }
    const entry = {
      id: nextId('att'),
      employeeId: emp.id,
      employeeName: emp.fullName,
      date: str(req.body?.date, 20) || new Date().toISOString().slice(0, 10),
      status: (['Present', 'Absent', 'Late', 'Leave'].includes(req.body?.status) ? req.body.status : 'Present') as 'Present' | 'Absent' | 'Late' | 'Leave',
      checkIn: str(req.body?.checkIn, 10) || '09:00',
      checkOut: str(req.body?.checkOut, 10) || '17:00',
    };
    store.hrAttendance.unshift(entry);
    saveHmsStore(store);
    res.status(201).json(entry);
  });

  app.post('/api/hms/hr/leaves', requireHmsAuth, requirePerm('hr', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const emp = store.hrEmployees.find((e) => e.id === req.body?.employeeId);
    if (!emp) { res.status(400).json({ error: 'Valid employee is required.' }); return; }
    const leave = {
      id: nextId('lv'),
      employeeId: emp.id,
      employeeName: emp.fullName,
      leaveType: (['Annual', 'Sick', 'Casual', 'Emergency'].includes(req.body?.leaveType) ? req.body.leaveType : 'Casual') as 'Annual' | 'Sick' | 'Casual' | 'Emergency',
      startDate: str(req.body?.startDate, 20),
      endDate: str(req.body?.endDate, 20),
      reason: str(req.body?.reason, 240),
      status: 'Pending' as const,
      reviewedBy: '',
      createdAt: new Date().toISOString(),
    };
    store.hrLeaves.unshift(leave);
    saveHmsStore(store);
    res.status(201).json(leave);
  });

  app.patch('/api/hms/hr/leaves/:id', requireHmsAuth, requirePerm('hr', 'approve'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const lv = store.hrLeaves.find((l) => l.id === req.params.id);
    if (!lv) { res.status(404).json({ error: 'Leave request not found.' }); return; }
    if (req.body?.status === 'Approved' || req.body?.status === 'Rejected') {
      lv.status = req.body.status;
      lv.reviewedBy = req.hmsUser!.fullName;
    }
    addHmsAudit(store, req.hmsUser!, 'review_leave', 'hrLeaves', lv.id, `${lv.employeeName} leave -> ${lv.status}`);
    saveHmsStore(store);
    res.json(lv);
  });

  app.post('/api/hms/hr/payroll', requireHmsAuth, requirePerm('hr', 'create'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const emp = store.hrEmployees.find((e) => e.id === req.body?.employeeId);
    if (!emp) { res.status(400).json({ error: 'Valid employee is required.' }); return; }
    const bonus = Math.max(0, num(req.body?.bonus));
    const deductions = Math.max(0, num(req.body?.deductions));
    const entry = {
      id: nextId('prl'),
      employeeId: emp.id,
      employeeName: emp.fullName,
      month: str(req.body?.month, 20) || new Date().toISOString().slice(0, 7),
      baseSalary: emp.baseSalary,
      bonus,
      deductions,
      netPay: Math.max(0, emp.baseSalary + bonus - deductions),
      status: 'Draft' as const,
    };
    store.hrPayroll.unshift(entry);
    saveHmsStore(store);
    res.status(201).json(entry);
  });

  app.patch('/api/hms/hr/payroll/:id', requireHmsAuth, requirePerm('hr', 'approve'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const p = store.hrPayroll.find((x) => x.id === req.params.id);
    if (!p) { res.status(404).json({ error: 'Payroll entry not found.' }); return; }
    if (['Draft', 'Approved', 'Paid'].includes(req.body?.status)) p.status = req.body.status;
    addHmsAudit(store, req.hmsUser!, 'update_payroll', 'hrPayroll', p.id, `${p.employeeName} (${p.month}) -> ${p.status}`);
    saveHmsStore(store);
    res.json(p);
  });

  // ---------------------------------------------------------------------------
  // Specialty Departments Records
  // ---------------------------------------------------------------------------
  app.post('/api/hms/specialty-records', requireHmsAuth, requireAnyPerm([['specialty', 'create'], ['doctor', 'create']]), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const patient = store.patients.find((p) => p.id === req.body?.patientId);
    const deptId = str(req.body?.departmentId, 40);
    const title = str(req.body?.title, 160);
    if (!deptId || !title) { res.status(400).json({ error: 'Department and record title are required.' }); return; }
    const rec = {
      id: nextId('sp'),
      departmentId: deptId,
      patientId: patient?.id || '',
      patientName: patient?.fullName || str(req.body?.patientName, 120) || 'Unit / General',
      recordType: str(req.body?.recordType, 80) || 'Clinical Note',
      title,
      summary: str(req.body?.summary, 800),
      followUpDate: str(req.body?.followUpDate, 20),
      status: (['Open', 'In Progress', 'Completed'].includes(req.body?.status) ? req.body.status : 'Open') as 'Open' | 'In Progress' | 'Completed',
      createdBy: req.hmsUser!.fullName,
      createdAt: new Date().toISOString(),
    };
    store.specialtyRecords.unshift(rec);
    addHmsAudit(store, req.hmsUser!, 'create_specialty_record', deptId, rec.id, `Added ${rec.title} in ${deptId}`);
    saveHmsStore(store);
    res.status(201).json(rec);
  });

  // ---------------------------------------------------------------------------
  // Custom Forms Builder & Submissions
  // ---------------------------------------------------------------------------
  app.post('/api/hms/custom-forms', requireHmsAuth, requirePerm('forms', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const title = str(req.body?.title, 140);
    if (!title) { res.status(400).json({ error: 'Form title is required.' }); return; }
    const rawFields = Array.isArray(req.body?.fields) ? req.body.fields : [];
    const fields: HmsCustomFormField[] = rawFields.slice(0, 20).map((f: Record<string, unknown>, idx: number) => ({
      name: str(f.name, 40) || `field_${idx + 1}`,
      label: str(f.label, 100) || `Field ${idx + 1}`,
      type: (['text', 'number', 'date', 'select', 'textarea', 'checkbox'].includes(String(f.type)) ? f.type : 'text') as HmsCustomFormField['type'],
      required: Boolean(f.required),
      options: Array.isArray(f.options) ? f.options.map((o) => str(o, 60)).filter(Boolean) : undefined,
    }));
    const form = {
      id: nextId('frm'),
      title,
      departmentId: str(req.body?.departmentId, 50) || 'super_admin',
      description: str(req.body?.description, 260),
      requiresApproval: Boolean(req.body?.requiresApproval),
      active: req.body?.active !== false,
      fields: fields.length ? fields : [{ name: 'notes', label: 'Details', type: 'textarea' as const, required: true }],
      createdBy: req.hmsUser!.fullName,
      createdAt: new Date().toISOString(),
    };
    store.customForms.unshift(form);
    addHmsAudit(store, req.hmsUser!, 'create_custom_form', 'customForms', form.id, `Created dynamic form: ${form.title}`);
    saveHmsStore(store);
    res.status(201).json(form);
  });

  app.post('/api/hms/form-submissions', requireHmsAuth, (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const form = store.customForms.find((f) => f.id === req.body?.formId && f.active);
    if (!form) { res.status(404).json({ error: 'Form not found or inactive.' }); return; }
    const values: Record<string, string | boolean | number> = {};
    if (req.body?.values && typeof req.body.values === 'object') {
      for (const field of form.fields) {
        const raw = req.body.values[field.name];
        if (field.type === 'checkbox') values[field.name] = Boolean(raw);
        else if (field.type === 'number') values[field.name] = num(raw);
        else values[field.name] = str(raw, 600);
      }
    }
    const sub = {
      id: nextId('sub'),
      formId: form.id,
      formTitle: form.title,
      departmentId: form.departmentId,
      patientName: str(req.body?.patientName, 140) || 'N/A',
      values,
      status: 'Submitted' as const,
      submittedBy: req.hmsUser!.fullName,
      submittedAt: new Date().toISOString(),
    };
    store.formSubmissions.unshift(sub);
    pushHmsNotification(store, form.departmentId, `Form Submitted: ${form.title}`, `Submitted by ${sub.submittedBy} for ${sub.patientName}.`, 'info');
    saveHmsStore(store);
    res.status(201).json(sub);
  });

  app.patch('/api/hms/form-submissions/:id', requireHmsAuth, requirePerm('forms', 'manage'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const sub = store.formSubmissions.find((s) => s.id === req.params.id);
    if (!sub) { res.status(404).json({ error: 'Submission not found.' }); return; }
    if (req.body?.status === 'Approved' || req.body?.status === 'Rejected') sub.status = req.body.status;
    saveHmsStore(store);
    res.json(sub);
  });

  // ---------------------------------------------------------------------------
  // Complaints, Feedback & Incidents
  // ---------------------------------------------------------------------------
  app.post('/api/hms/complaints', requireHmsAuth, (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const subject = str(req.body?.subject, 160);
    if (!subject) { res.status(400).json({ error: 'Subject is required.' }); return; }
    const item = {
      id: nextId('cmp'),
      type: (['Complaint', 'Feedback', 'Incident'].includes(req.body?.type) ? req.body.type : 'Complaint') as 'Complaint' | 'Feedback' | 'Incident',
      departmentId: str(req.body?.departmentId, 50) || req.hmsUser!.departmentId,
      subject,
      details: str(req.body?.details, 800),
      patientName: str(req.body?.patientName, 140),
      status: 'Open' as const,
      createdBy: req.hmsUser!.fullName,
      createdAt: new Date().toISOString(),
    };
    store.complaints.unshift(item);
    pushHmsNotification(store, 'super_admin', `New ${item.type}: ${item.subject}`, `Logged by ${item.createdBy} (${item.departmentId}).`, item.type === 'Incident' ? 'urgent' : 'warning');
    addHmsAudit(store, req.hmsUser!, 'create_complaint', 'complaints', item.id, `${item.type}: ${item.subject}`);
    saveHmsStore(store);
    res.status(201).json(item);
  });

  app.patch('/api/hms/complaints/:id', requireHmsAuth, requireAnyPerm([['complaints', 'edit'], ['settings', 'manage']]), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const item = store.complaints.find((c) => c.id === req.params.id);
    if (!item) { res.status(404).json({ error: 'Record not found.' }); return; }
    if (['Open', 'Investigating', 'Resolved'].includes(req.body?.status)) item.status = req.body.status;
    saveHmsStore(store);
    res.json(item);
  });

  // ---------------------------------------------------------------------------
  // Notifications
  // ---------------------------------------------------------------------------
  app.post('/api/hms/notifications/:id/read', requireHmsAuth, (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const n = store.notifications.find((x) => x.id === req.params.id);
    if (n && !n.readBy.includes(req.hmsUser!.id)) {
      n.readBy.push(req.hmsUser!.id);
      saveHmsStore(store);
    }
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Audit Logs
  // ---------------------------------------------------------------------------
  app.get('/api/hms/audit-logs', requireHmsAuth, requirePerm('audit_logs', 'view'), (_req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    res.json(store.auditLogs);
  });

  // ---------------------------------------------------------------------------
  // Safe CSV Export (permission-checked + formula-injection escaped)
  // ---------------------------------------------------------------------------
  app.get('/api/hms/export/:dataset', requireHmsAuth, requirePerm('reports', 'export'), (req: HmsRequest, res: Response) => {
    const store = loadHmsStore();
    const ds = req.params.dataset;
    const isAdmin = req.hmsUser!.roleKey === 'super_admin';
    const can = (mod: string) => isAdmin || hasPermission(store, req.hmsUser!.roleKey, mod, 'view');

    let headers: string[] = [];
    let rows: unknown[][] = [];

    if (ds === 'patients' && can('patients')) {
      headers = ['MRN', 'Name', 'Gender', 'Phone', 'Blood Group', 'Status', 'Allergies'];
      rows = store.patients.map((p) => [p.mrn, p.fullName, p.gender, p.phone, p.bloodGroup, p.status, p.allergies]);
    } else if (ds === 'appointments' && (can('appointments') || can('reception') || can('doctor'))) {
      headers = ['Token', 'Patient', 'Department', 'Doctor', 'Date', 'Time', 'Type', 'Status', 'Fee'];
      rows = store.appointments.map((a) => [a.tokenNumber, a.patientName, a.departmentName, a.doctorName, a.date, a.time, a.visitType, a.status, a.fee]);
    } else if (ds === 'invoices' && can('billing')) {
      headers = ['Invoice #', 'Patient', 'Department', 'Total', 'Discount', 'Paid', 'Balance', 'Refund', 'Status'];
      rows = store.invoices.map((i) => [i.invoiceNumber, i.patientName, i.department, i.total, i.discount, i.paid, i.balance, i.refundAmount, i.status]);
    } else if (ds === 'lab_orders' && (can('laboratory') || can('lab_orders'))) {
      headers = ['Order #', 'Patient', 'Test', 'Priority', 'Status', 'Result', 'Verified By', 'Approved By'];
      rows = store.labOrders.map((l) => [l.orderNumber, l.patientName, l.testName, l.priority, l.status, l.resultValue, l.verifiedBy, l.approvedBy]);
    } else if (ds === 'inventory' && can('inventory')) {
      headers = ['SKU', 'Name', 'Category', 'Quantity', 'Unit', 'Reorder Level', 'Location', 'Status'];
      rows = store.inventoryItems.map((i) => [i.sku, i.name, i.category, i.quantity, i.unit, i.reorderLevel, i.location, i.status]);
    } else {
      res.status(403).json({ error: 'Export unavailable or forbidden for this dataset.' });
      return;
    }

    const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="hms_${ds}_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csv);
  });
}
