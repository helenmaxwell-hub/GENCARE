import { useState } from 'react';
import { BedDouble, Plus } from 'lucide-react';
import { clientCan, hmsApi, type HmsBootstrap } from '../hmsApi';
import { HmsDataTable, StatusBadge } from './HmsDataTable';
import { HmsDynamicFormModal } from './HmsDynamicFormModal';

export function PatientsView({ data, onRefresh, notify }: { data: HmsBootstrap; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const canCreate = clientCan(data.role, 'patients', 'create');

  return (
    <div className="space-y-4">
      <HmsDataTable
        title="Central Patient Registry (Shared Across All Departments)"
        rows={data.patients}
        filterOptions={{ label: 'Status', key: 'status', values: ['Active', 'Admitted', 'Discharged', 'Inactive'] }}
        onExportCsv={clientCan(data.role, 'reports', 'export') ? () => hmsApi.exportCsv('patients').catch((e) => notify(e.message, 'err')) : undefined}
        headerActions={
          canCreate && (
            <button type="button" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Register Patient
            </button>
          )
        }
        columns={[
          { key: 'mrn', label: 'MRN', render: (r) => <span className="font-mono font-semibold text-slate-800">{r.mrn}</span> },
          { key: 'fullName', label: 'Patient Name', render: (r) => <div><div className="font-semibold text-slate-900">{r.fullName}</div><div className="text-[11px] text-slate-500">{r.gender} · {r.dateOfBirth || 'DOB N/A'}</div></div> },
          { key: 'phone', label: 'Phone' },
          { key: 'bloodGroup', label: 'Blood' },
          { key: 'allergies', label: 'Allergies' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      {showAdd && (
        <HmsDynamicFormModal
          title="Register New Patient"
          fields={[
            { name: 'fullName', label: 'Full Name', type: 'text', required: true },
            { name: 'phone', label: 'Phone Number', type: 'text', required: true },
            { name: 'cnicOrId', label: 'CNIC / National ID', type: 'text' },
            { name: 'dateOfBirth', label: 'Date of Birth', type: 'date' },
            { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'].map((x) => ({ value: x, label: x })) },
            { name: 'bloodGroup', label: 'Blood Group', type: 'text', placeholder: 'e.g. O+' },
            { name: 'allergies', label: 'Known Allergies', type: 'text' },
            { name: 'emergencyContact', label: 'Emergency Contact', type: 'text' },
            { name: 'address', label: 'Address', type: 'textarea' },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => {
            await hmsApi.post('patients', v);
            await onRefresh();
            notify('Patient registered.');
          }}
        />
      )}
    </div>
  );
}

export function ReceptionView({ data, subTab = 'appointments', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showBook, setShowBook] = useState(false);
  const canCreate = clientCan(data.role, 'appointments', 'create') || clientCan(data.role, 'reception', 'create');
  const canEdit = clientCan(data.role, 'appointments', 'edit') || clientCan(data.role, 'reception', 'edit');

  let rows = data.appointments;
  if (subTab === 'queue' || subTab === 'waiting') rows = rows.filter((a) => ['Checked In', 'Waiting'].includes(a.status));
  else if (subTab === 'cancelled') rows = rows.filter((a) => ['Cancelled', 'No Show'].includes(a.status));
  else if (subTab === 'referrals') rows = rows.filter((a) => a.visitType === 'Referral' || a.referralTo);

  if (subTab === 'doctors') {
    return (
      <HmsDataTable
        title="Doctor Availability & Roster"
        rows={data.doctorsList}
        columns={[
          { key: 'fullName', label: 'Doctor' },
          { key: 'designation', label: 'Designation' },
          { key: 'departmentId', label: 'Department' },
        ]}
      />
    );
  }

  return (
    <div className="space-y-4">
      <HmsDataTable
        title={`Reception — ${subTab === 'queue' ? 'Waiting Queue' : subTab === 'tokens' ? 'Token Management' : 'Appointments & Front Desk'}`}
        rows={rows}
        filterOptions={{ label: 'Status', key: 'status', values: ['Scheduled', 'Checked In', 'Waiting', 'In Consultation', 'Completed', 'Cancelled'] }}
        onExportCsv={clientCan(data.role, 'reports', 'export') ? () => hmsApi.exportCsv('appointments').catch((e) => notify(e.message, 'err')) : undefined}
        headerActions={
          canCreate && (
            <button type="button" onClick={() => setShowBook(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> {subTab === 'walkin' ? 'Register Walk-in' : 'Book Appointment / Token'}
            </button>
          )
        }
        columns={[
          { key: 'tokenNumber', label: 'Token', render: (r) => <span className="font-mono font-bold text-teal-700">{r.tokenNumber}</span> },
          { key: 'patientName', label: 'Patient' },
          { key: 'doctorName', label: 'Doctor' },
          { key: 'visitType', label: 'Type' },
          { key: 'date', label: 'Schedule', render: (r) => `${r.date} ${r.time}` },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) =>
              canEdit && (
                <div className="flex flex-wrap gap-1">
                  {r.status === 'Scheduled' && (
                    <button type="button" onClick={async () => { await hmsApi.patch(`appointments/${r.id}`, { status: 'Checked In' }); await onRefresh(); notify(`Token ${r.tokenNumber} checked in.`); }} className="px-2 py-1 text-[11px] bg-sky-50 text-sky-700 border border-sky-200 rounded cursor-pointer">Check In</button>
                  )}
                  {(r.status === 'Checked In' || r.status === 'Waiting') && (
                    <button type="button" onClick={async () => { await hmsApi.patch(`appointments/${r.id}`, { status: 'Completed' }); await onRefresh(); notify(`Token ${r.tokenNumber} checked out.`); }} className="px-2 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded cursor-pointer">Check Out</button>
                  )}
                  {r.status !== 'Cancelled' && r.status !== 'Completed' && (
                    <button type="button" onClick={async () => { await hmsApi.patch(`appointments/${r.id}`, { status: 'Cancelled' }); await onRefresh(); notify('Appointment cancelled.'); }} className="px-2 py-1 text-[11px] bg-rose-50 text-rose-700 border border-rose-200 rounded cursor-pointer">Cancel</button>
                  )}
                </div>
              ),
          },
        ]}
      />
      {showBook && (
        <HmsDynamicFormModal
          title="Book Appointment & Generate Token"
          subtitle="Automatically notifies doctor queue and creates OPD invoice."
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: `${p.fullName} (${p.mrn})` })) },
            { name: 'doctorId', label: 'Doctor', type: 'select', required: true, options: data.doctorsList.map((d) => ({ value: d.id, label: d.fullName })) },
            { name: 'visitType', label: 'Visit Type', type: 'select', defaultValue: subTab === 'walkin' ? 'Walk-in' : 'OPD', options: ['OPD', 'Walk-in', 'Follow-up', 'Referral'].map((x) => ({ value: x, label: x })) },
            { name: 'date', label: 'Date', type: 'date', defaultValue: new Date().toISOString().slice(0, 10) },
            { name: 'time', label: 'Time', type: 'text', defaultValue: '11:00' },
            { name: 'fee', label: 'Consultation Fee', type: 'number', defaultValue: 3500 },
            { name: 'referralTo', label: 'Referral Department (optional)', type: 'text' },
            { name: 'notes', label: 'Notes', type: 'textarea' },
          ]}
          onClose={() => setShowBook(false)}
          onSubmit={async (v) => {
            await hmsApi.post('appointments', v);
            await onRefresh();
            notify('Appointment booked and token generated.');
          }}
        />
      )}
    </div>
  );
}

export function DoctorWorkspaceView({ data, subTab = 'queue', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [modal, setModal] = useState<'consult' | 'rx' | 'lab' | 'rad' | null>(null);

  if (subTab === 'diagnoses') {
    return (
      <HmsDataTable
        title="Master Diagnoses Catalog (ICD)"
        rows={data.catalogDiagnoses}
        columns={[{ key: 'code', label: 'ICD Code' }, { key: 'label', label: 'Diagnosis' }, { key: 'category', label: 'Category' }]}
      />
    );
  }

  if (subTab === 'prescriptions') {
    return (
      <div className="space-y-4">
        <HmsDataTable
          title="Doctor Prescriptions"
          rows={data.prescriptions}
          headerActions={
            <button type="button" onClick={() => setModal('rx')} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ New Prescription</button>
          }
          columns={[
            { key: 'patientName', label: 'Patient' },
            { key: 'doctorName', label: 'Doctor' },
            { key: 'items', label: 'Medicines', render: (r) => (r.items || []).map((i: any) => `${i.medicineName} (${i.quantity})`).join(', ') },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          ]}
        />
        {modal === 'rx' && (
          <HmsDynamicFormModal
            title="Write Prescription"
            subtitle="Automatically notifies Pharmacy queue."
            fields={[
              { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: `${p.fullName} (${p.mrn})` })) },
              { name: 'medicineId', label: 'Medicine', type: 'select', required: true, options: data.medicines.map((m) => ({ value: m.id, label: `${m.brandName} ${m.strength} (Stock: ${m.stockQty})` })) },
              { name: 'dosage', label: 'Dosage', type: 'text', defaultValue: '1 tab' },
              { name: 'frequency', label: 'Frequency', type: 'text', defaultValue: 'Twice daily' },
              { name: 'duration', label: 'Duration', type: 'text', defaultValue: '5 days' },
              { name: 'quantity', label: 'Quantity', type: 'number', defaultValue: 10 },
              { name: 'instructions', label: 'Special Instructions', type: 'textarea' },
            ]}
            onClose={() => setModal(null)}
            onSubmit={async (v) => {
              await hmsApi.post('prescriptions', v);
              await onRefresh();
              notify('Prescription sent to Pharmacy.');
            }}
          />
        )}
      </div>
    );
  }

  if (subTab === 'consultations' || subTab === 'followups') {
    const rows = subTab === 'followups' ? data.consultations.filter((c) => c.followUpDate) : data.consultations;
    return (
      <div className="space-y-4">
        <HmsDataTable
          title={subTab === 'followups' ? 'Scheduled Follow-ups' : 'Clinical Consultations'}
          rows={rows}
          headerActions={
            <button type="button" onClick={() => setModal('consult')} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ New Consultation</button>
          }
          columns={[
            { key: 'date', label: 'Date' },
            { key: 'patientName', label: 'Patient' },
            { key: 'chiefComplaint', label: 'Chief Complaint' },
            { key: 'diagnosis', label: 'Diagnosis' },
            { key: 'followUpDate', label: 'Follow-up' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          ]}
        />
        {modal === 'consult' && (
          <HmsDynamicFormModal
            title="Record Consultation Note"
            fields={[
              { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
              { name: 'chiefComplaint', label: 'Chief Complaint', type: 'text', required: true },
              { name: 'medicalHistory', label: 'Medical History', type: 'textarea' },
              { name: 'diagnosis', label: 'Diagnosis', type: 'text', required: true },
              { name: 'treatmentPlan', label: 'Treatment Plan', type: 'textarea' },
              { name: 'followUpDate', label: 'Follow-up Date', type: 'date' },
              { name: 'referralDepartment', label: 'Refer to Department (optional)', type: 'select', options: data.departments.map((d) => ({ value: d.id, label: d.name })) },
            ]}
            onClose={() => setModal(null)}
            onSubmit={async (v) => {
              await hmsApi.post('consultations', v);
              await onRefresh();
              notify('Consultation saved.');
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setModal('consult')} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Consultation</button>
        <button type="button" onClick={() => setModal('rx')} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer">+ Prescription</button>
        <button type="button" onClick={() => setModal('lab')} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium cursor-pointer">+ Order Lab Test</button>
        <button type="button" onClick={() => setModal('rad')} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium cursor-pointer">+ Order Radiology</button>
      </div>

      <HmsDataTable
        title="Doctor Waiting Queue & Appointments"
        rows={data.appointments}
        columns={[
          { key: 'tokenNumber', label: 'Token', render: (r) => <span className="font-mono font-bold text-teal-700">{r.tokenNumber}</span> },
          { key: 'patientName', label: 'Patient' },
          { key: 'visitType', label: 'Type' },
          { key: 'date', label: 'Schedule', render: (r) => `${r.date} ${r.time}` },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Action',
            render: (r) =>
              r.status !== 'Completed' && r.status !== 'Cancelled' ? (
                <button type="button" onClick={async () => { await hmsApi.patch(`appointments/${r.id}`, { status: 'In Consultation' }); await onRefresh(); notify(`Started consultation for ${r.patientName}`); }} className="px-2 py-1 text-[11px] bg-teal-50 text-teal-700 border border-teal-200 rounded cursor-pointer">
                  Call Patient
                </button>
              ) : null,
          },
        ]}
      />

      {modal === 'consult' && (
        <HmsDynamicFormModal
          title="Record Consultation"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'chiefComplaint', label: 'Chief Complaint', type: 'text', required: true },
            { name: 'diagnosis', label: 'Diagnosis', type: 'text', required: true },
            { name: 'treatmentPlan', label: 'Treatment Plan', type: 'textarea' },
            { name: 'followUpDate', label: 'Follow-up Date', type: 'date' },
          ]}
          onClose={() => setModal(null)}
          onSubmit={async (v) => { await hmsApi.post('consultations', v); await onRefresh(); notify('Consultation recorded.'); }}
        />
      )}
      {modal === 'rx' && (
        <HmsDynamicFormModal
          title="Send Prescription to Pharmacy"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'medicineId', label: 'Medicine', type: 'select', required: true, options: data.medicines.map((m) => ({ value: m.id, label: `${m.brandName} ${m.strength} (Stock: ${m.stockQty})` })) },
            { name: 'quantity', label: 'Quantity', type: 'number', defaultValue: 10 },
            { name: 'instructions', label: 'Instructions', type: 'textarea' },
          ]}
          onClose={() => setModal(null)}
          onSubmit={async (v) => { await hmsApi.post('prescriptions', v); await onRefresh(); notify('Prescription sent to Pharmacy.'); }}
        />
      )}
      {modal === 'lab' && (
        <HmsDynamicFormModal
          title="Order Laboratory Test"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'testId', label: 'Lab Test', type: 'select', required: true, options: data.labCatalog.map((t) => ({ value: t.id, label: `${t.name} (${data.hospitalProfile.currency} ${t.price})` })) },
            { name: 'priority', label: 'Priority', type: 'select', options: ['Routine', 'Urgent', 'STAT'].map((x) => ({ value: x, label: x })) },
          ]}
          onClose={() => setModal(null)}
          onSubmit={async (v) => { await hmsApi.post('lab-orders', v); await onRefresh(); notify('Lab order sent & invoiced.'); }}
        />
      )}
      {modal === 'rad' && (
        <HmsDynamicFormModal
          title="Order Radiology / Imaging"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'procedureId', label: 'Imaging Procedure', type: 'select', required: true, options: data.imagingCatalog.map((p) => ({ value: p.id, label: `${p.modality}: ${p.name}` })) },
            { name: 'scheduledDate', label: 'Scheduled Date', type: 'date', defaultValue: new Date().toISOString().slice(0, 10) },
          ]}
          onClose={() => setModal(null)}
          onSubmit={async (v) => { await hmsApi.post('radiology-orders', v); await onRefresh(); notify('Radiology order sent & invoiced.'); }}
        />
      )}
    </div>
  );
}

export function NursingView({ data, subTab = 'all', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const rows = subTab && subTab !== 'all' && subTab !== 'vitals' ? data.nursingRecords.filter((n) => n.recordType === subTab) : data.nursingRecords;
  return (
    <div className="space-y-4">
      <HmsDataTable
        title={`Nursing & Patient Care — ${subTab === 'all' ? 'All Records' : subTab}`}
        rows={rows}
        headerActions={
          <button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Add Nursing Record</button>
        }
        columns={[
          { key: 'recordType', label: 'Type', render: (r) => <StatusBadge value={r.recordType} /> },
          { key: 'patientName', label: 'Patient' },
          { key: 'wardBed', label: 'Ward / Bed' },
          { key: 'vitals', label: 'Vitals (BP/T/P/SpO2)', render: (r) => `${r.bp || '-'} / ${r.temperature || '-'} / ${r.pulse || '-'} / ${r.spo2 || '-'}` },
          { key: 'shift', label: 'Shift' },
          { key: 'notes', label: 'Notes' },
        ]}
      />
      {showAdd && (
        <HmsDynamicFormModal
          title="Log Nursing Record / Vitals"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'recordType', label: 'Record Type', type: 'select', defaultValue: subTab !== 'all' && subTab !== 'vitals' ? subTab : 'Vital Signs', options: ['Admission', 'Assessment', 'Vital Signs', 'Nursing Note', 'Care Plan', 'Medication Administration', 'Doctor Instruction', 'Monitoring', 'Shift Handover', 'Transfer', 'Discharge Prep', 'Task'].map((x) => ({ value: x, label: x })) },
            { name: 'wardBed', label: 'Ward / Bed', type: 'text', defaultValue: 'Medical Ward A / A-101' },
            { name: 'bp', label: 'Blood Pressure', type: 'text', placeholder: '120/80' },
            { name: 'temperature', label: 'Temperature', type: 'text', placeholder: '98.6°F' },
            { name: 'pulse', label: 'Pulse', type: 'text', placeholder: '76' },
            { name: 'spo2', label: 'SpO2', type: 'text', placeholder: '98%' },
            { name: 'shift', label: 'Shift', type: 'select', options: ['Morning', 'Evening', 'Night'].map((x) => ({ value: x, label: x })) },
            { name: 'notes', label: 'Notes / Instructions', type: 'textarea', required: true },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => { await hmsApi.post('nursing-records', v); await onRefresh(); notify('Nursing record logged.'); }}
        />
      )}
    </div>
  );
}

export function EmergencyView({ data, subTab = 'cases', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const rows = subTab === 'critical' ? data.emergencyCases.filter((c) => c.triageLevel.startsWith('Red')) : data.emergencyCases;
  return (
    <div className="space-y-4">
      <HmsDataTable
        title="Emergency Department & Triage Queue"
        rows={rows}
        headerActions={
          <button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer">+ Register ER Case</button>
        }
        columns={[
          { key: 'caseNumber', label: 'Case #', render: (r) => <span className="font-mono font-bold">{r.caseNumber}</span> },
          { key: 'triageLevel', label: 'Triage', render: (r) => <StatusBadge value={r.triageLevel} /> },
          { key: 'patientName', label: 'Patient' },
          { key: 'chiefComplaint', label: 'Complaint' },
          { key: 'vitals', label: 'Vitals' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Disposition',
            render: (r) =>
              r.status !== 'Discharged' && r.status !== 'Admitted' ? (
                <div className="flex gap-1">
                  <button type="button" onClick={async () => { await hmsApi.patch(`emergency-cases/${r.id}`, { status: 'In Treatment' }); await onRefresh(); notify('Moved to treatment.'); }} className="px-2 py-1 text-[11px] bg-amber-50 border border-amber-200 text-amber-800 rounded cursor-pointer">Treat</button>
                  <button type="button" onClick={async () => { await hmsApi.patch(`emergency-cases/${r.id}`, { status: 'Discharged' }); await onRefresh(); notify('ER case discharged.'); }} className="px-2 py-1 text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-700 rounded cursor-pointer">Discharge</button>
                </div>
              ) : null,
          },
        ]}
      />
      {showAdd && (
        <HmsDynamicFormModal
          title="Register Emergency Case (Triage)"
          fields={[
            { name: 'patientName', label: 'Patient Name (or walk-in ID)', type: 'text', required: true },
            { name: 'triageLevel', label: 'Triage Level', type: 'select', options: ['Red (Immediate)', 'Orange (Urgent)', 'Yellow (Moderate)', 'Green (Minor)'].map((x) => ({ value: x, label: x })) },
            { name: 'chiefComplaint', label: 'Chief Complaint', type: 'text', required: true },
            { name: 'vitals', label: 'Initial Vitals', type: 'text', placeholder: 'BP / HR / SpO2 / Temp' },
            { name: 'initialAssessment', label: 'Initial Assessment', type: 'textarea' },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => { await hmsApi.post('emergency-cases', v); await onRefresh(); notify('ER case registered.'); }}
        />
      )}
    </div>
  );
}

export function IpdView({ data, subTab = 'beds', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdmit, setShowAdmit] = useState(false);
  const availableBeds: Array<Record<string, any>> = data.wards.flatMap((w) =>
    w.beds.filter((b) => b.status === 'Available').map((b) => ({ wardId: w.id, wardName: w.name, ...b }))
  );
  const admRows = subTab === 'discharged' ? data.admissions.filter((a) => a.status === 'Discharged') : data.admissions;

  return (
    <div className="space-y-4">
      {subTab === 'beds' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Wards & Live Bed Allocation Map</h2>
            <button type="button" onClick={() => setShowAdmit(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Admit Patient</button>
          </div>
          {data.wards.map((w) => (
            <div key={w.id} className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900">{w.name} · <span className="text-slate-500 font-normal">{w.floor}</span></h3>
                <span className="text-xs text-slate-500">{w.beds.filter((b) => b.status === 'Available').length}/{w.beds.length} available</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {w.beds.map((b) => (
                  <div key={b.id} className={`p-3 rounded-lg border text-xs ${b.status === 'Available' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : b.status === 'Occupied' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-100 border-slate-200 text-slate-500'}`}>
                    <div className="flex items-center justify-between font-bold">
                      <span className="inline-flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" /> {b.number}</span>
                      <span>{b.type}</span>
                    </div>
                    <div className="mt-1 text-[11px] truncate">{b.patientName || b.status}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <HmsDataTable
        title="IPD Admissions & Discharge Records"
        rows={admRows}
        headerActions={
          subTab !== 'beds' && (
            <button type="button" onClick={() => setShowAdmit(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Admit Patient</button>
          )
        }
        columns={[
          { key: 'admissionNumber', label: 'Adm #', render: (r) => <span className="font-mono font-bold">{r.admissionNumber}</span> },
          { key: 'patientName', label: 'Patient' },
          { key: 'wardName', label: 'Ward / Bed', render: (r) => `${r.wardName} / ${r.bedNumber}` },
          { key: 'admittingDoctor', label: 'Doctor' },
          { key: 'reason', label: 'Reason' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Action',
            render: (r) =>
              r.status === 'Admitted' ? (
                <button type="button" onClick={async () => { await hmsApi.patch(`admissions/${r.id}`, { status: 'Discharged', dischargeSummary: 'Discharged in stable condition.' }); await onRefresh(); notify(`${r.patientName} discharged; bed released & Billing alerted.`); }} className="px-2 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded cursor-pointer">
                  Discharge & Release Bed
                </button>
              ) : null,
          },
        ]}
      />

      {showAdmit && (
        <HmsDynamicFormModal
          title="Admit Patient to Bed"
          subtitle="Automatically reserves bed, notifies Nursing, and posts Day-1 bed charge."
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: `${p.fullName} (${p.mrn})` })) },
            { name: 'wardBed', label: 'Available Ward & Bed', type: 'select', required: true, options: availableBeds.map((b) => ({ value: `${b.wardId}::${b.id}`, label: `${b.wardName} — ${b.number} (${b.type})` })) },
            { name: 'admittingDoctor', label: 'Admitting Doctor', type: 'text', defaultValue: 'Dr. Ayesha Tariq' },
            { name: 'reason', label: 'Admission Reason', type: 'textarea', required: true },
          ]}
          onClose={() => setShowAdmit(false)}
          onSubmit={async (v) => {
            const [wardId, bedId] = String(v.wardBed).split('::');
            await hmsApi.post('admissions', { patientId: v.patientId, wardId, bedId, admittingDoctor: v.admittingDoctor, reason: v.reason });
            await onRefresh();
            notify('Patient admitted and bed occupied.');
          }}
        />
      )}
    </div>
  );
}

export function OtView({ data, subTab = 'bookings', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const rows = subTab === 'completed' ? data.otBookings.filter((b) => b.status === 'Completed') : data.otBookings;
  return (
    <div className="space-y-4">
      <HmsDataTable
        title="Operation Theatre (OT) Bookings & Checklists"
        rows={rows}
        headerActions={
          <button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Schedule Surgery</button>
        }
        columns={[
          { key: 'bookingNumber', label: 'OT #', render: (r) => <span className="font-mono font-bold">{r.bookingNumber}</span> },
          { key: 'patientName', label: 'Patient' },
          { key: 'procedureName', label: 'Procedure' },
          { key: 'roomName', label: 'Room' },
          { key: 'surgeon', label: 'Surgeon' },
          { key: 'scheduledDate', label: 'Schedule', render: (r) => `${r.scheduledDate} ${r.scheduledTime}` },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Action',
            render: (r) =>
              r.status !== 'Completed' && r.status !== 'Cancelled' ? (
                <button type="button" onClick={async () => { await hmsApi.patch(`ot-bookings/${r.id}`, { status: 'Completed', consentSigned: true, safetyChecklistDone: true }); await onRefresh(); notify('Surgery completed & OT invoice generated.'); }} className="px-2 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded cursor-pointer">
                  Complete & Bill
                </button>
              ) : null,
          },
        ]}
      />
      {showAdd && (
        <HmsDynamicFormModal
          title="Schedule OT Surgery"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'procedureName', label: 'Surgical Procedure', type: 'text', required: true },
            { name: 'roomName', label: 'OT Room', type: 'select', options: ['OT Suite 1', 'OT Suite 2', 'Daycare OT'].map((x) => ({ value: x, label: x })) },
            { name: 'surgeon', label: 'Lead Surgeon', type: 'text', defaultValue: 'Dr. Bilal Ahmed' },
            { name: 'anesthetist', label: 'Anesthetist', type: 'text' },
            { name: 'scheduledDate', label: 'Date', type: 'date', defaultValue: new Date().toISOString().slice(0, 10) },
            { name: 'scheduledTime', label: 'Time', type: 'text', defaultValue: '09:00' },
            { name: 'fee', label: 'Procedure Fee', type: 'number', defaultValue: 65000 },
            { name: 'consentSigned', label: 'Consent Signed', type: 'checkbox' },
            { name: 'safetyChecklistDone', label: 'Safety Checklist Complete', type: 'checkbox' },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => { await hmsApi.post('ot-bookings', v); await onRefresh(); notify('OT surgery scheduled.'); }}
        />
      )}
    </div>
  );
}
