import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardPlus,
  Download,
  FileText,
  KeyRound,
  Plus,
  Shield,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { clientCan, hmsApi, type HmsBootstrap, type HmsPermAction, type HmsRole } from '../hmsApi';
import { ALL_PERM_MODULES } from '../hmsConfig';
import { HmsDataTable, StatusBadge } from './HmsDataTable';
import { HmsDynamicFormModal } from './HmsDynamicFormModal';

const PERM_ACTIONS: HmsPermAction[] = ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'];

export function HospitalProfileView({ data, onRefresh, notify }: { data: HmsBootstrap; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [form, setForm] = useState({ ...data.hospitalProfile });
  const [branchName, setBranchName] = useState('');
  const [branchAddr, setBranchAddr] = useState('');
  const [branchPhone, setBranchPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const canManage = clientCan(data.role, 'settings', 'manage');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await hmsApi.updateProfile(form);
      await onRefresh();
      notify('Hospital profile saved.');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const addBranch = () => {
    if (!branchName.trim()) return;
    setForm((prev) => ({
      ...prev,
      branches: [
        ...prev.branches,
        { id: `br_${Date.now()}`, name: branchName.trim(), address: branchAddr.trim(), phone: branchPhone.trim(), active: true },
      ],
    }));
    setBranchName('');
    setBranchAddr('');
    setBranchPhone('');
  };

  return (
    <form onSubmit={save} className="space-y-5 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Hospital Profile & Operations</h2>
          <p className="text-xs text-slate-500">Centralized hospital identity, branches, timezone, currency, and integration status.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Hospital Name</span>
            <input disabled={!canManage} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Phone</span>
            <input disabled={!canManage} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Email</span>
            <input disabled={!canManage} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Operating Hours</span>
            <input disabled={!canManage} value={form.operatingHours} onChange={(e) => setForm({ ...form, operatingHours: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </label>
          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-slate-700">Address</span>
            <input disabled={!canManage} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">City</span>
            <input disabled={!canManage} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Currency</span>
            <input disabled={!canManage} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </label>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold text-slate-800 mb-2">Hospital Branches</h3>
          <div className="space-y-2 mb-3">
            {form.branches.map((br) => (
              <div key={br.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <div className="font-semibold text-slate-800">{br.name}</div>
                  <div className="text-slate-500">{br.address} · {br.phone}</div>
                </div>
                <StatusBadge value={br.active ? 'Active' : 'Inactive'} />
              </div>
            ))}
          </div>
          {canManage && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="Branch name" className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg" />
              <input value={branchAddr} onChange={(e) => setBranchAddr(e.target.value)} placeholder="Address" className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg" />
              <input value={branchPhone} onChange={(e) => setBranchPhone(e.target.value)} placeholder="Phone" className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg" />
              <button type="button" onClick={addBranch} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-teal-600 text-teal-700 hover:bg-teal-50 cursor-pointer">
                + Add Branch
              </button>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 pt-4 text-xs text-slate-600">
          <strong>Optional Integrations:</strong> PACS/DICOM Server (<strong>Not configured</strong> — requires external DICOM/PACS endpoint) · WhatsApp MCP (<strong>{form.whatsappConfigured ? 'Configured' : 'Not configured'}</strong>)
        </div>

        {canManage && (
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer">
              {saving ? 'Saving...' : 'Save Hospital Profile'}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

export function DepartmentsView({ data, onRefresh, notify }: { data: HmsBootstrap; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const canManage = clientCan(data.role, 'departments', 'manage');

  const toggleDept = async (id: string, enabled: boolean) => {
    try {
      await hmsApi.updateDepartment(id, { enabled: !enabled });
      await onRefresh();
      notify(`Department ${!enabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  return (
    <div className="space-y-4">
      <HmsDataTable
        title="Department Management (Core & Toggleable Specialty Units)"
        subtitle="Enable or disable specialty modules centrally without redeploying."
        rows={data.departments}
        filterOptions={{ label: 'Category', key: 'category', values: ['core', 'clinical', 'diagnostic', 'support', 'specialty'] }}
        headerActions={
          canManage && (
            <button type="button" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Department
            </button>
          )
        }
        pageSize={15}
        columns={[
          { key: 'code', label: 'Code', render: (r) => <span className="font-mono font-semibold text-slate-800">{r.code}</span> },
          { key: 'name', label: 'Department', render: (r) => <div><div className="font-semibold text-slate-900">{r.name}</div><div className="text-[11px] text-slate-500">{r.location}</div></div> },
          { key: 'category', label: 'Category', render: (r) => <span className="capitalize">{r.category}</span> },
          { key: 'headName', label: 'Department Head' },
          { key: 'enabled', label: 'Status', render: (r) => <StatusBadge value={r.enabled ? 'Active' : 'Inactive'} /> },
          {
            key: 'actions',
            label: 'Action',
            render: (r) =>
              canManage && r.id !== 'super_admin' ? (
                <button
                  type="button"
                  onClick={() => toggleDept(r.id, r.enabled)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                >
                  {r.enabled ? <ToggleRight className="w-4 h-4 text-emerald-600" /> : <ToggleLeft className="w-4 h-4 text-slate-400" />}
                  {r.enabled ? 'Disable' : 'Enable'}
                </button>
              ) : (
                <span className="text-slate-400 text-[11px]">Locked</span>
              ),
          },
        ]}
      />

      {showAdd && (
        <HmsDynamicFormModal
          title="Add Department"
          fields={[
            { name: 'name', label: 'Department Name', type: 'text', required: true },
            { name: 'code', label: 'Short Code', type: 'text', required: true, placeholder: 'e.g. NEU' },
            { name: 'category', label: 'Category', type: 'select', options: ['core', 'clinical', 'diagnostic', 'support', 'specialty'].map((c) => ({ value: c, label: c })) },
            { name: 'headName', label: 'Department Head', type: 'text' },
            { name: 'location', label: 'Location / Floor', type: 'text' },
            { name: 'description', label: 'Description', type: 'textarea' },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => {
            await hmsApi.createDepartment(v);
            await onRefresh();
            notify('Department created.');
          }}
        />
      )}
    </div>
  );
}

export function UsersView({ data, subTab, onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const [resetUser, setResetUser] = useState<any | null>(null);
  const canManage = clientCan(data.role, 'users', 'manage');
  const rows = subTab === 'doctors' ? data.users.filter((u) => ['doctor', 'emergency', 'ot'].includes(u.roleKey)) : data.users;

  const toggleActive = async (u: any) => {
    try {
      await hmsApi.updateUser(u.id, { active: !u.active });
      await onRefresh();
      notify(`Account ${u.username} ${!u.active ? 'activated' : 'deactivated'}.`);
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  return (
    <div className="space-y-4">
      <HmsDataTable
        title={subTab === 'doctors' ? 'Doctor Management' : 'User Management (Individual Staff Accounts)'}
        subtitle="Every employee uses an individual username and salted scrypt-hashed password."
        rows={rows}
        filterOptions={{ label: 'Role', key: 'roleKey', values: data.roles.map((r) => r.key) }}
        headerActions={
          canManage && (
            <button type="button" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Create Staff Account
            </button>
          )
        }
        columns={[
          { key: 'username', label: 'Username', render: (r) => <span className="font-mono font-semibold">{r.username}</span> },
          { key: 'fullName', label: 'Full Name', render: (r) => <div><div className="font-medium text-slate-900">{r.fullName}</div><div className="text-[11px] text-slate-500">{r.designation || r.email}</div></div> },
          { key: 'roleKey', label: 'Role' },
          { key: 'departmentId', label: 'Department' },
          { key: 'active', label: 'Status', render: (r) => <StatusBadge value={r.active ? 'Active' : 'Inactive'} /> },
          { key: 'lastLoginAt', label: 'Last Login', render: (r) => r.lastLoginAt ? new Date(r.lastLoginAt).toLocaleString() : 'Never' },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) =>
              canManage && (
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setResetUser(r)} className="px-2 py-1 rounded border border-slate-200 text-[11px] hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer">
                    <KeyRound className="w-3 h-3" /> Reset PW
                  </button>
                  {r.id !== data.user.id && (
                    <button type="button" onClick={() => toggleActive(r)} className="px-2 py-1 rounded border border-slate-200 text-[11px] hover:bg-slate-50 cursor-pointer">
                      {r.active ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </div>
              ),
          },
        ]}
      />

      {showAdd && (
        <HmsDynamicFormModal
          title="Create Individual Staff Account"
          fields={[
            { name: 'username', label: 'Username', type: 'text', required: true, placeholder: 'e.g. dr.sara' },
            { name: 'fullName', label: 'Full Name', type: 'text', required: true },
            { name: 'email', label: 'Email', type: 'text', required: true },
            { name: 'roleKey', label: 'Role', type: 'select', required: true, options: data.roles.map((r) => ({ value: r.key, label: r.label })) },
            { name: 'departmentId', label: 'Department', type: 'select', required: true, options: data.departments.map((d) => ({ value: d.id, label: d.name })) },
            { name: 'designation', label: 'Designation', type: 'text' },
            { name: 'phone', label: 'Phone', type: 'text' },
            { name: 'password', label: 'Temporary Password (min 8 chars)', type: 'password', required: true },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => {
            await hmsApi.createUser(v);
            await onRefresh();
            notify(`Account ${v.username} created.`);
          }}
        />
      )}

      {resetUser && (
        <HmsDynamicFormModal
          title={`Reset Password — ${resetUser.username}`}
          fields={[{ name: 'resetPassword', label: 'New Password (min 8 chars)', type: 'password', required: true }]}
          submitLabel="Reset Password"
          onClose={() => setResetUser(null)}
          onSubmit={async (v) => {
            await hmsApi.updateUser(resetUser.id, { resetPassword: v.resetPassword });
            await onRefresh();
            notify(`Password reset for ${resetUser.username}.`);
          }}
        />
      )}
    </div>
  );
}

export function RolesMatrixView({ data, onRefresh, notify }: { data: HmsBootstrap; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [selectedKey, setSelectedKey] = useState(data.roles.find((r) => r.key !== 'super_admin')?.key || 'super_admin');
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const role: HmsRole | undefined = data.roles.find((r) => r.key === selectedKey);
  const [draftPerms, setDraftPerms] = useState<Record<string, HmsPermAction[]>>(role?.permissions || {});

  const selectRole = (key: string) => {
    setSelectedKey(key);
    const r = data.roles.find((x) => x.key === key);
    setDraftPerms(r ? { ...r.permissions } : {});
  };

  const toggle = (mod: string, act: HmsPermAction) => {
    if (!role || role.key === 'super_admin') return;
    setDraftPerms((prev) => {
      const cur = new Set(prev[mod] || []);
      if (cur.has(act)) cur.delete(act);
      else cur.add(act);
      return { ...prev, [mod]: Array.from(cur) };
    });
  };

  const saveMatrix = async () => {
    if (!role || role.key === 'super_admin') return;
    setSaving(true);
    try {
      await hmsApi.updateRole(role.key, { permissions: draftPerms });
      await onRefresh();
      notify(`Saved permissions for ${role.label}.`);
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-teal-600" /> Roles & Permissions Matrix
          </h2>
          <p className="text-xs text-slate-500">Server-enforced access control (view, create, edit, delete, approve, export, manage).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50 cursor-pointer">
            + Custom Role
          </button>
          {role && role.key !== 'super_admin' && (
            <button type="button" disabled={saving} onClick={saveMatrix} className="px-3.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer">
              {saving ? 'Saving...' : 'Save Permissions'}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {data.roles.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => selectRole(r.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${selectedKey === r.key ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <th className="px-3.5 py-2.5 font-semibold">Module</th>
              {PERM_ACTIONS.map((a) => (
                <th key={a} className="px-2.5 py-2.5 font-semibold text-center capitalize">{a}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ALL_PERM_MODULES.map((m) => (
              <tr key={m.key} className="hover:bg-slate-50/60">
                <td className="px-3.5 py-2 font-medium text-slate-800">{m.label}</td>
                {PERM_ACTIONS.map((act) => {
                  const checked = role?.key === 'super_admin' || Boolean(draftPerms[m.key]?.includes(act));
                  return (
                    <td key={act} className="px-2.5 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={role?.key === 'super_admin'}
                        onChange={() => toggle(m.key, act)}
                        className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <HmsDynamicFormModal
          title="Create Custom Role"
          fields={[
            { name: 'label', label: 'Role Name', type: 'text', required: true },
            { name: 'key', label: 'Role Key (lowercase)', type: 'text', required: true, placeholder: 'e.g. ward_clerk' },
            { name: 'defaultDepartmentId', label: 'Default Department', type: 'select', options: data.departments.map((d) => ({ value: d.id, label: d.name })) },
            { name: 'description', label: 'Description', type: 'textarea' },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => {
            await hmsApi.createRole(v);
            await onRefresh();
            notify(`Custom role ${v.label} created.`);
          }}
        />
      )}
    </div>
  );
}

export function CatalogsView({ data, initialTab = 'lab', onRefresh, notify }: { data: HmsBootstrap; initialTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [tab, setTab] = useState(initialTab);
  const [showAdd, setShowAdd] = useState(false);

  const tabs = [
    { key: 'lab', label: 'Lab Tests' },
    { key: 'imaging', label: 'Imaging Procedures' },
    { key: 'medicines', label: 'Medicines' },
    { key: 'services', label: 'Services & Fees' },
    { key: 'diagnoses', label: 'Diagnoses (ICD)' },
    { key: 'otProcedures', label: 'OT Procedures' },
    { key: 'designations', label: 'Designations' },
    { key: 'suppliers', label: 'Suppliers' },
    { key: 'wards', label: 'Wards & Beds' },
  ];

  const rowsMap: Record<string, any[]> = {
    lab: data.labCatalog,
    imaging: data.imagingCatalog,
    medicines: data.medicines,
    services: data.catalogServices,
    diagnoses: data.catalogDiagnoses,
    otProcedures: data.catalogOtProcedures,
    designations: data.catalogDesignations,
    suppliers: data.suppliers,
    wards: data.wards.map((w) => ({ ...w, bedCount: w.beds.length, available: w.beds.filter((b) => b.status === 'Available').length })),
  };

  const fieldsByTab: Record<string, any[]> = {
    lab: [
      { name: 'code', label: 'Code', type: 'text', required: true },
      { name: 'name', label: 'Test Name', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'text', required: true },
      { name: 'specimenType', label: 'Specimen Type', type: 'text' },
      { name: 'unit', label: 'Unit', type: 'text' },
      { name: 'referenceRange', label: 'Reference Range', type: 'text' },
      { name: 'price', label: 'Price', type: 'number', required: true },
    ],
    imaging: [
      { name: 'code', label: 'Code', type: 'text', required: true },
      { name: 'name', label: 'Procedure Name', type: 'text', required: true },
      { name: 'modality', label: 'Modality', type: 'select', options: ['X-ray', 'Ultrasound', 'CT Scan', 'MRI', 'ECG', 'Echocardiography'].map((x) => ({ value: x, label: x })) },
      { name: 'prepInstructions', label: 'Prep Instructions', type: 'textarea' },
      { name: 'price', label: 'Price', type: 'number', required: true },
    ],
    medicines: [
      { name: 'code', label: 'Code', type: 'text', required: true },
      { name: 'genericName', label: 'Generic Name', type: 'text', required: true },
      { name: 'brandName', label: 'Brand Name', type: 'text', required: true },
      { name: 'strength', label: 'Strength', type: 'text', required: true },
      { name: 'dosageForm', label: 'Dosage Form', type: 'text' },
      { name: 'batchNumber', label: 'Batch #', type: 'text' },
      { name: 'expiryDate', label: 'Expiry Date', type: 'date' },
      { name: 'stockQty', label: 'Initial Stock Qty', type: 'number', required: true },
      { name: 'reorderLevel', label: 'Reorder Level', type: 'number', defaultValue: 20 },
      { name: 'salePrice', label: 'Sale Price', type: 'number', required: true },
      { name: 'controlled', label: 'Controlled Medicine', type: 'checkbox' },
    ],
    services: [
      { name: 'code', label: 'Code', type: 'text', required: true },
      { name: 'name', label: 'Service Name', type: 'text', required: true },
      { name: 'departmentId', label: 'Department', type: 'select', options: data.departments.map((d) => ({ value: d.id, label: d.name })) },
      { name: 'price', label: 'Fee', type: 'number', required: true },
    ],
    diagnoses: [
      { name: 'code', label: 'ICD Code', type: 'text', required: true },
      { name: 'label', label: 'Diagnosis Label', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'text' },
    ],
    otProcedures: [
      { name: 'code', label: 'Code', type: 'text', required: true },
      { name: 'name', label: 'Procedure Name', type: 'text', required: true },
      { name: 'specialty', label: 'Specialty', type: 'text' },
      { name: 'fee', label: 'Fee', type: 'number', required: true },
    ],
    designations: [
      { name: 'title', label: 'Designation Title', type: 'text', required: true },
      { name: 'departmentId', label: 'Department', type: 'select', options: data.departments.map((d) => ({ value: d.id, label: d.name })) },
    ],
    suppliers: [
      { name: 'name', label: 'Supplier Name', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'text' },
      { name: 'contactPerson', label: 'Contact Person', type: 'text' },
      { name: 'phone', label: 'Phone', type: 'text' },
      { name: 'email', label: 'Email', type: 'text' },
    ],
    wards: [
      { name: 'name', label: 'Ward Name', type: 'text', required: true },
      { name: 'floor', label: 'Floor', type: 'text', required: true },
      { name: 'prefix', label: 'Bed Prefix', type: 'text', defaultValue: 'B' },
      { name: 'bedCount', label: 'Number of Beds', type: 'number', defaultValue: 4 },
      { name: 'bedType', label: 'Bed Type', type: 'select', options: ['General', 'Private', 'Semi-Private', 'ICU', 'ER'].map((x) => ({ value: x, label: x })) },
      { name: 'dailyRate', label: 'Daily Rate', type: 'number', defaultValue: 5000 },
    ],
  };

  const sampleRow = rowsMap[tab]?.[0] || { code: '', name: '' };
  const autoCols = Object.keys(sampleRow)
    .filter((k) => k !== 'id' && k !== 'beds' && typeof sampleRow[k] !== 'object')
    .slice(0, 7)
    .map((k) => ({ key: k, label: k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()) }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${tab === t.key ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <HmsDataTable
        title={`Master Catalog — ${tabs.find((t) => t.key === tab)?.label}`}
        rows={rowsMap[tab] || []}
        columns={autoCols.length ? autoCols : [{ key: 'name', label: 'Name' }]}
        headerActions={
          <button type="button" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Item
          </button>
        }
      />

      {showAdd && (
        <HmsDynamicFormModal
          title={`Add to ${tabs.find((t) => t.key === tab)?.label}`}
          fields={fieldsByTab[tab] || []}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => {
            await hmsApi.addCatalogItem(tab, v);
            await onRefresh();
            notify('Catalog item added.');
          }}
        />
      )}
    </div>
  );
}

export function FormsBuilderView({ data, initialTab = 'builder', onRefresh, notify }: { data: HmsBootstrap; initialTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [tab, setTab] = useState<'builder' | 'submit' | 'submissions'>(
    initialTab === 'submit' ? 'submit' : initialTab === 'submissions' ? 'submissions' : 'builder'
  );
  const [showCreate, setShowCreate] = useState(false);
  const [fillForm, setFillForm] = useState<any | null>(null);
  const canManage = clientCan(data.role, 'forms', 'manage');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(['builder', 'submit', 'submissions'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-lg text-xs font-medium border capitalize cursor-pointer ${tab === t ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'}`}>
            {t === 'builder' ? 'Form Templates' : t === 'submit' ? 'Fill a Form' : 'Submissions'}
          </button>
        ))}
      </div>

      {(tab === 'builder' || tab === 'submit') && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.customForms.map((f) => (
            <div key={f.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-teal-600" /> {f.title}
                  </h3>
                  <StatusBadge value={f.active ? 'Active' : 'Inactive'} />
                </div>
                <p className="text-xs text-slate-500 mt-1">{f.description}</p>
                <p className="text-[11px] text-slate-400 mt-2">Department: {f.departmentId} · {f.fields.length} field(s)</p>
              </div>
              <button
                type="button"
                onClick={() => setFillForm(f)}
                className="self-start px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardPlus className="w-3.5 h-3.5" /> Open & Submit Form
              </button>
            </div>
          ))}
          {canManage && tab === 'builder' && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-sm text-slate-500 hover:border-teal-500 hover:text-teal-700 flex flex-col items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-5 h-5" /> Create New Dynamic Form
            </button>
          )}
        </div>
      )}

      {tab === 'submissions' && (
        <HmsDataTable
          title="Submitted Dynamic Forms"
          rows={data.formSubmissions}
          columns={[
            { key: 'formTitle', label: 'Form' },
            { key: 'departmentId', label: 'Department' },
            { key: 'patientName', label: 'Patient' },
            { key: 'submittedBy', label: 'Submitted By' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            {
              key: 'actions',
              label: 'Review',
              render: (r) =>
                canManage && r.status === 'Submitted' ? (
                  <div className="flex gap-1.5">
                    <button type="button" onClick={async () => { await hmsApi.patch(`form-submissions/${r.id}`, { status: 'Approved' }); await onRefresh(); notify('Submission approved.'); }} className="px-2 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded cursor-pointer">Approve</button>
                    <button type="button" onClick={async () => { await hmsApi.patch(`form-submissions/${r.id}`, { status: 'Rejected' }); await onRefresh(); notify('Submission rejected.'); }} className="px-2 py-1 text-[11px] bg-rose-50 text-rose-700 border border-rose-200 rounded cursor-pointer">Reject</button>
                  </div>
                ) : null,
            },
          ]}
        />
      )}

      {showCreate && (
        <HmsDynamicFormModal
          title="Create Custom Hospital Form"
          fields={[
            { name: 'title', label: 'Form Title', type: 'text', required: true },
            { name: 'departmentId', label: 'Department', type: 'select', options: data.departments.map((d) => ({ value: d.id, label: d.name })) },
            { name: 'description', label: 'Description', type: 'textarea' },
            { name: 'fieldList', label: 'Fields (comma-separated labels)', type: 'text', required: true, defaultValue: 'Chief Concern, Allergies Checked, Consent Signed, Notes' },
            { name: 'requiresApproval', label: 'Requires Supervisor Approval', type: 'checkbox' },
          ]}
          onClose={() => setShowCreate(false)}
          onSubmit={async (v) => {
            const fields = String(v.fieldList).split(',').map((lbl: string, i: number) => ({
              name: `f_${i + 1}`,
              label: lbl.trim(),
              type: lbl.toLowerCase().includes('date') ? 'date' : lbl.toLowerCase().includes('consent') ? 'checkbox' : lbl.toLowerCase().includes('note') ? 'textarea' : 'text',
              required: i === 0,
            }));
            await hmsApi.post('custom-forms', { ...v, fields });
            await onRefresh();
            notify('Custom form created.');
          }}
        />
      )}

      {fillForm && (
        <HmsDynamicFormModal
          title={fillForm.title}
          subtitle={fillForm.description}
          fields={[
            { name: 'patientName', label: 'Patient Name', type: 'text', required: true },
            ...fillForm.fields.map((f: any) => ({
              name: f.name,
              label: f.label,
              type: f.type,
              required: f.required,
              options: f.options?.map((o: string) => ({ value: o, label: o })),
            })),
          ]}
          submitLabel="Submit Form"
          onClose={() => setFillForm(null)}
          onSubmit={async (v) => {
            const { patientName, ...rest } = v;
            await hmsApi.post('form-submissions', { formId: fillForm.id, patientName, values: rest });
            await onRefresh();
            notify('Form submitted successfully.');
          }}
        />
      )}
    </div>
  );
}

export function ReportsView({ data, notify }: { data: HmsBootstrap; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const canExport = clientCan(data.role, 'reports', 'export');
  const exportDatasets = ['patients', 'appointments', 'invoices', 'lab_orders', 'inventory'];

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Reports, Analytics & CSV Exports</h2>
          <p className="text-xs text-slate-500">Server-validated exports filtered by your department permissions.</p>
        </div>
        {canExport && (
          <div className="flex flex-wrap gap-2">
            {exportDatasets.map((ds) => (
              <button
                key={ds}
                type="button"
                onClick={() => hmsApi.exportCsv(ds).then(() => notify(`Exported ${ds}.csv`)).catch((e) => notify(e.message, 'err'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium cursor-pointer capitalize"
              >
                <Download className="w-3.5 h-3.5" /> {ds.replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 h-72">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Revenue Collected by Department ({data.hospitalProfile.currency})</h3>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={data.analytics.revenueByDepartment}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="department" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="revenue" fill="#0d9488" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 h-72">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Appointments by Status</h3>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={data.analytics.appointmentsByStatus}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="status" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#0f172a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export function NotificationsView({ data, onRefresh }: { data: HmsBootstrap; onRefresh: () => Promise<void> }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
      <h2 className="text-base font-bold text-slate-900">Notifications & Operational Alerts</h2>
      {data.notifications.length === 0 ? (
        <p className="text-xs text-slate-400 py-8 text-center">No notifications.</p>
      ) : (
        data.notifications.map((n) => {
          const isRead = (n.readBy || []).includes(data.user.id);
          return (
            <div key={n.id} className={`p-3.5 rounded-lg border flex flex-wrap items-start justify-between gap-3 ${isRead ? 'bg-slate-50 border-slate-200' : 'bg-white border-teal-200 shadow-xs'}`}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                  <StatusBadge value={n.severity} />
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                <p className="text-[11px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()} · Target: {n.targetDepartmentId}</p>
              </div>
              {!isRead ? (
                <button
                  type="button"
                  onClick={async () => { await hmsApi.markNotificationRead(n.id); await onRefresh(); }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-xs hover:bg-slate-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Mark read
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Read
                </span>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

export function ComplaintsView({ data, onRefresh, notify }: { data: HmsBootstrap; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const canEdit = clientCan(data.role, 'complaints', 'edit') || clientCan(data.role, 'settings', 'manage');
  return (
    <div className="space-y-4">
      <HmsDataTable
        title="Complaints, Feedback & Incident Tracking"
        rows={data.complaints}
        filterOptions={{ label: 'Type', key: 'type', values: ['Complaint', 'Feedback', 'Incident'] }}
        headerActions={
          <button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer">
            + Log Entry
          </button>
        }
        columns={[
          { key: 'type', label: 'Type', render: (r) => <StatusBadge value={r.type} /> },
          { key: 'subject', label: 'Subject', render: (r) => <div><div className="font-semibold">{r.subject}</div><div className="text-[11px] text-slate-500">{r.details}</div></div> },
          { key: 'departmentId', label: 'Department' },
          { key: 'patientName', label: 'Patient' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Action',
            render: (r) =>
              canEdit && r.status !== 'Resolved' ? (
                <button type="button" onClick={async () => { await hmsApi.patch(`complaints/${r.id}`, { status: 'Resolved' }); await onRefresh(); notify('Marked resolved.'); }} className="px-2 py-1 text-[11px] rounded border border-emerald-200 bg-emerald-50 text-emerald-700 cursor-pointer">
                  Resolve
                </button>
              ) : null,
          },
        ]}
      />
      {showAdd && (
        <HmsDynamicFormModal
          title="Log Complaint / Feedback / Incident"
          fields={[
            { name: 'type', label: 'Type', type: 'select', options: ['Complaint', 'Feedback', 'Incident'].map((x) => ({ value: x, label: x })) },
            { name: 'departmentId', label: 'Department', type: 'select', options: data.departments.map((d) => ({ value: d.id, label: d.name })) },
            { name: 'patientName', label: 'Patient Name (optional)', type: 'text' },
            { name: 'subject', label: 'Subject', type: 'text', required: true },
            { name: 'details', label: 'Details', type: 'textarea', required: true },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => {
            await hmsApi.post('complaints', v);
            await onRefresh();
            notify('Entry logged.');
          }}
        />
      )}
    </div>
  );
}

export function AuditLogsView({ data }: { data: HmsBootstrap }) {
  return (
    <HmsDataTable
      title="Audit Logs"
      subtitle="Immutable trail of authentication, configuration, clinical, and financial actions."
      rows={data.auditLogs}
      filterOptions={{ label: 'Resource', key: 'resource', values: Array.from(new Set(data.auditLogs.map((a) => a.resource))) }}
      pageSize={15}
      columns={[
        { key: 'timestamp', label: 'Timestamp', render: (r) => new Date(r.timestamp).toLocaleString() },
        { key: 'actorName', label: 'Actor', render: (r) => <div><div className="font-medium">{r.actorName}</div><div className="text-[11px] text-slate-400">{r.actorRole}</div></div> },
        { key: 'action', label: 'Action', render: (r) => <span className="font-mono text-[11px]">{r.action}</span> },
        { key: 'resource', label: 'Resource' },
        { key: 'summary', label: 'Summary' },
      ]}
    />
  );
}
