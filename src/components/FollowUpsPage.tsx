import { useEffect, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { createFollowUp, fetchFollowUps, fetchPatients, updateFollowUpStatus } from '../lib/db';
import { formatClinicDate, getTranslations } from '../lib/i18n';
import type { FollowUpTask, Patient } from '../types';
import { StatusText } from './StatusText';

export function FollowUpsPage() {
  const { appUser, clinicians, clinicSettings, lang } = useAuth();
  const t = getTranslations(lang);
  const role = appUser?.role || 'patient';

  const [tasks, setTasks] = useState<FollowUpTask[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [patientId, setPatientId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [title, setTitle] = useState('');
  const [taskType, setTaskType] = useState<FollowUpTask['taskType']>('report_review');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');

  const load = async () => {
    if (!appUser) return;
    setLoading(true);
    try {
      const [list, pts] = await Promise.all([
        fetchFollowUps(role, appUser.uid),
        fetchPatients(role, appUser.uid),
      ]);
      setTasks(list);
      setPatients(pts);
      if (!patientId && pts[0]) setPatientId(pts[0].id);
      if (!assignedTo && clinicians[0]) setAssignedTo(clinicians[0].fullName);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appUser?.uid, role]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser) return;
    const pt = patients.find((p) => p.id === patientId);
    if (!pt) return;
    await createFollowUp({
      patientId: pt.id,
      patientName: pt.fullName,
      ...(pt.ownerUserId ? { patientUserId: pt.ownerUserId } : {}),
      assignedToName: assignedTo || appUser.displayName,
      title: title.trim(),
      taskType,
      dueDate,
      status: 'pending',
      notes: notes.trim(),
      createdBy: appUser.uid,
    });
    setShowForm(false);
    setTitle('');
    setNotes('');
    await load();
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-[#5B6B7C]">
          {lang === 'ur' ? 'زیر التوا رپورٹس، ٹیسٹ اور فالو اپ ملاقاتوں کی نگرانی کریں۔' : 'Track pending investigations, report reviews, and scheduled follow-ups.'}
        </p>
        {role !== 'patient' && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {lang === 'ur' ? 'نیا ٹاسک' : 'New follow-up'}
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-[#DCE4EC] rounded-xl p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.fullName}</option>
            ))}
          </select>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task title (e.g. Review karyotype)" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <select value={taskType} onChange={(e) => setTaskType(e.target.value as FollowUpTask['taskType'])} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
            <option value="report_review">Report review</option>
            <option value="investigation">Pending investigation</option>
            <option value="appointment">Follow-up appointment</option>
            <option value="counseling">Counseling session</option>
            <option value="patient_instruction">Patient instruction</option>
          </select>
          <input value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} placeholder="Assigned clinician" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <input required type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-[#5B6B7C] cursor-pointer">{t.common.cancel}</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#102A43] rounded-lg cursor-pointer">{t.common.save}</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                <th className="text-start font-medium px-5 py-3">Task</th>
                <th className="text-start font-medium px-4 py-3">{t.common.patient}</th>
                <th className="text-start font-medium px-4 py-3">Assigned</th>
                <th className="text-start font-medium px-4 py-3">Due</th>
                <th className="text-start font-medium px-4 py-3">{t.common.status}</th>
                <th className="text-end font-medium px-5 py-3">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC]">
              {loading && <tr><td colSpan={6} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.loading}</td></tr>}
              {!loading && tasks.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.noData}</td></tr>}
              {!loading &&
                tasks.map((task) => {
                  const computedStatus = task.status !== 'completed' && task.dueDate < today ? 'overdue' : task.status;
                  return (
                    <tr key={task.id} className="hover:bg-[#F5F7FA]/60">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#102A43]">{task.title}</div>
                        {task.notes && <div className="text-xs text-[#5B6B7C]">{task.notes}</div>}
                      </td>
                      <td className="px-4 py-3.5 text-[#243447]">{task.patientName}</td>
                      <td className="px-4 py-3.5 text-xs text-[#5B6B7C]">{task.assignedToName}</td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums whitespace-nowrap">
                        {formatClinicDate(task.dueDate, lang, clinicSettings?.timezone)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusText status={computedStatus} label={t.status[computedStatus]} />
                      </td>
                      <td className="px-5 py-3.5 text-end text-xs">
                        {role !== 'patient' && task.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => void updateFollowUpStatus(task.id, 'completed').then(load)}
                            className="inline-flex items-center gap-1 text-[#159B78] font-medium hover:underline cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark done
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
