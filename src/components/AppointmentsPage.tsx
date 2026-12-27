import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  downloadProtectedReport,
  fetchStaffBookings,
  fetchStaffDoctors,
  updateStaffBooking,
} from '../lib/api';
import { formatClinicDate, formatCurrency, getTranslations } from '../lib/i18n';
import type { AppointmentStatus, DoctorProfile, NavRoute, PublicAppointment } from '../types';
import { StatusText } from './StatusText';

export function AppointmentsPage({ onNavigate: _onNavigate }: { onNavigate?: (route: NavRoute) => void }) {
  const { staffSession, publicConfig, lang } = useAuth();
  const t = getTranslations(lang);
  const role = staffSession?.role || 'doctor';
  const timezone = publicConfig?.timezone || 'Asia/Karachi';
  const currency = publicConfig?.currency || 'PKR';

  const [bookings, setBookings] = useState<PublicAppointment[]>([]);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reschedule inline state
  const [rescheduleTarget, setRescheduleTarget] = useState<PublicAppointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, dRes] = await Promise.all([fetchStaffBookings(), fetchStaffDoctors()]);
      setBookings(bRes.appointments);
      setDoctors(dRes.doctors);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (doctorFilter !== 'all' && a.doctorId !== doctorFilter) return false;
      if (
        q &&
        !a.patientName.toLowerCase().includes(q) &&
        !a.referenceNumber.toLowerCase().includes(q) &&
        !a.patientMobile.includes(q) &&
        !a.doctorName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [bookings, statusFilter, doctorFilter, search]);

  const handleAction = async (
    appt: PublicAppointment,
    nextStatus: AppointmentStatus,
    extra?: { date?: string; startTime?: string; note?: string }
  ) => {
    setError(null);
    setBanner(null);
    try {
      const res = await updateStaffBooking(appt.id, { status: nextStatus, ...extra });
      const waNote = res.whatsappStatus
        ? ` WhatsApp log status: ${res.whatsappStatus}.`
        : '';
      setBanner(`Updated ${appt.referenceNumber} → ${nextStatus}.${waNote}`);
      setRescheduleTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update appointment.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <p className="text-xs text-[#5B6B7C]">
          Live bookings submitted from the public patient website and managed by authorized clinic staff.
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer w-fit"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {t.common.refresh}
        </button>
      </div>

      {banner && (
        <div className="p-3.5 rounded-xl bg-[#EAF5F4] border border-[#BBDCD8] text-xs text-[#102A43]">{banner}</div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]">{error}</div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 bg-white border border-[#DCE4EC] rounded-xl p-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5B6B7C] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ref #, name, mobile, or doctor..."
            className="w-full ps-9 pe-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-[#F5F7FA] focus:bg-white focus:border-[#167D89] outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white"
        >
          <option value="all">All statuses</option>
          {(['pending', 'confirmed', 'reschedule_requested', 'rescheduled', 'checked_in', 'in_consultation', 'completed', 'cancelled', 'no_show'] as const).map((s) => (
            <option key={s} value={s}>{t.status[s]}</option>
          ))}
        </select>
        {role === 'super_admin' && (
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg bg-white"
          >
            <option value="all">All doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{d.fullName}</option>
            ))}
          </select>
        )}
      </div>

      {/* Inline Reschedule Panel */}
      {rescheduleTarget && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAction(rescheduleTarget, 'rescheduled', {
              date: rescheduleDate,
              startTime: rescheduleTime,
              note: `Rescheduled by staff to ${rescheduleDate} ${rescheduleTime}`,
            });
          }}
          className="bg-[#EAF5F4] border border-[#BBDCD8] rounded-xl p-5 flex flex-wrap items-end gap-4"
        >
          <div className="min-w-[200px]">
            <p className="text-xs font-semibold text-[#102A43]">
              Reschedule {rescheduleTarget.referenceNumber} ({rescheduleTarget.patientName})
            </p>
            <p className="text-[11px] text-[#5B6B7C]">
              Current: {rescheduleTarget.date} at {rescheduleTarget.startTime}
            </p>
          </div>
          <div>
            <label className="block text-[11px] text-[#5B6B7C] mb-1">New date</label>
            <input
              type="date"
              required
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="px-3 py-2 text-xs border border-[#BBDCD8] bg-white rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#5B6B7C] mb-1">New time (HH:MM)</label>
            <input
              type="time"
              required
              value={rescheduleTime}
              onChange={(e) => setRescheduleTime(e.target.value)}
              className="px-3 py-2 text-xs border border-[#BBDCD8] bg-white rounded-lg font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#167D89] rounded-lg cursor-pointer"
          >
            Confirm reschedule
          </button>
          <button
            type="button"
            onClick={() => setRescheduleTarget(null)}
            className="px-3 py-2 text-xs text-[#5B6B7C] cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Bookings Table */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                <th className="text-start font-medium px-5 py-3">Ref & Slot</th>
                <th className="text-start font-medium px-4 py-3">Patient</th>
                <th className="text-start font-medium px-4 py-3">Doctor & Service</th>
                <th className="text-start font-medium px-4 py-3">Status</th>
                <th className="text-end font-medium px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC]">
              {loading && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.loading}</td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#5B6B7C]">
                    No appointments match your filter.
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((appt) => {
                  const isOpen = expandedId === appt.id;
                  return (
                    <tr key={appt.id} className="align-top hover:bg-[#F5F7FA]/50">
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs tabular-nums">
                        <div className="font-semibold text-[#102A43]">{appt.referenceNumber}</div>
                        <div className="text-[#5B6B7C]">
                          {formatClinicDate(appt.date, lang, timezone)}
                        </div>
                        <div className="text-[#5B6B7C]">
                          {appt.startTime} – {appt.endTime}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#102A43]">{appt.patientName}</div>
                        <div className="text-xs font-mono text-[#5B6B7C]">{appt.patientMobile}</div>
                        <div className="text-[11px] text-[#5B6B7C]">
                          WhatsApp consent: {appt.whatsappConsent ? 'Yes' : 'No'}
                        </div>
                        {isOpen && (
                          <div className="mt-3 p-3 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs space-y-2 max-w-md">
                            {appt.reason && (
                              <p><strong>Reason:</strong> {appt.reason}</p>
                            )}
                            {appt.additionalInfo && (
                              <p><strong>Patient update:</strong> {appt.additionalInfo}</p>
                            )}
                            {appt.requestedNewDate && (
                              <p className="text-[#D97706]">
                                <strong>Requested reschedule:</strong> {appt.requestedNewDate} at {appt.requestedNewTime}
                              </p>
                            )}
                            {appt.attachedReportRefs.length > 0 && (
                              <div className="space-y-1">
                                <p className="font-semibold text-[#102A43]">Attached reports:</p>
                                {appt.attachedReportRefs.map((rep) => (
                                  <button
                                    key={rep.storageRef}
                                    type="button"
                                    onClick={() => void downloadProtectedReport(rep.storageRef, rep.fileName)}
                                    className="inline-flex items-center gap-1 text-[#167D89] hover:underline mr-3 cursor-pointer"
                                  >
                                    <Download className="w-3 h-3" />
                                    {rep.fileName}
                                  </button>
                                ))}
                              </div>
                            )}
                            <div className="pt-2 border-t border-[#DCE4EC] space-y-1">
                              <p className="font-semibold text-[#102A43]">History:</p>
                              {appt.history.map((h, i) => (
                                <p key={i} className="text-[11px] text-[#5B6B7C]">
                                  {h.timestamp.slice(0, 16).replace('T', ' ')} · {h.actor}: {h.note}
                                </p>
                              ))}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-medium text-[#243447]">{appt.doctorName}</div>
                        <div className="text-[#5B6B7C]">{appt.serviceName}</div>
                        <div className="font-mono text-[#5B6B7C] mt-0.5">
                          {formatCurrency(appt.feePkr, currency)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusText status={appt.status} label={t.status[appt.status] || appt.status} />
                      </td>
                      <td className="px-5 py-3.5 text-end whitespace-nowrap text-xs">
                        <div className="inline-flex flex-wrap justify-end items-center gap-2.5">
                          {(appt.status === 'pending' || appt.status === 'reschedule_requested') && (
                            <button
                              type="button"
                              onClick={() => void handleAction(appt, 'confirmed')}
                              className="text-[#167D89] font-medium hover:underline cursor-pointer"
                            >
                              Confirm
                            </button>
                          )}
                          {(appt.status === 'pending' || appt.status === 'confirmed' || appt.status === 'rescheduled') && (
                            <button
                              type="button"
                              onClick={() => void handleAction(appt, 'checked_in')}
                              className="text-[#102A43] font-medium hover:underline cursor-pointer"
                            >
                              Check in
                            </button>
                          )}
                          {appt.status === 'checked_in' && (
                            <button
                              type="button"
                              onClick={() => void handleAction(appt, 'in_consultation')}
                              className="text-[#167D89] font-medium hover:underline cursor-pointer"
                            >
                              Start visit
                            </button>
                          )}
                          {(appt.status === 'checked_in' || appt.status === 'in_consultation') && (
                            <button
                              type="button"
                              onClick={() => void handleAction(appt, 'completed')}
                              className="text-[#159B78] font-medium hover:underline cursor-pointer"
                            >
                              Complete
                            </button>
                          )}
                          {!['cancelled', 'completed', 'no_show'].includes(appt.status) && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRescheduleTarget(appt);
                                  setRescheduleDate(appt.requestedNewDate || appt.date);
                                  setRescheduleTime(appt.requestedNewTime || appt.startTime);
                                }}
                                className="text-[#5B6B7C] font-medium hover:text-[#102A43] hover:underline cursor-pointer"
                              >
                                Reschedule
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleAction(appt, 'no_show')}
                                className="text-[#D97706] font-medium hover:underline cursor-pointer"
                              >
                                No-show
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleAction(appt, 'cancelled')}
                                className="text-[#DC2626] font-medium hover:underline cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : appt.id)}
                            className="text-[#5B6B7C] hover:text-[#102A43] inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            Details
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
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
