import { useEffect, useState } from 'react';
import { Plus, Printer } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  createInvoice,
  fetchInvoices,
  fetchPatients,
  generateInvoiceNumber,
  updateInvoicePayment,
} from '../lib/db';
import { formatCurrency, getTranslations } from '../lib/i18n';
import type { Invoice, Patient } from '../types';
import { StatusText } from './StatusText';

export function BillingPage() {
  const { appUser, clinicSettings, lang } = useAuth();
  const t = getTranslations(lang);
  const role = appUser?.role || 'patient';
  const canManage = role === 'super_admin' || role === 'receptionist';

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [patientId, setPatientId] = useState('');
  const [serviceDesc, setServiceDesc] = useState('Clinical Genetics Consultation');
  const [fee, setFee] = useState(6500);
  const [extra, setExtra] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [paid, setPaid] = useState(6500);
  const [method, setMethod] = useState<Invoice['paymentMethod']>('cash');
  const [notes, setNotes] = useState('');

  const load = async () => {
    if (!appUser) return;
    setLoading(true);
    try {
      const [invs, pts] = await Promise.all([
        fetchInvoices(role, appUser.uid),
        fetchPatients(role, appUser.uid),
      ]);
      setInvoices(invs);
      setPatients(pts);
      if (!patientId && pts[0]) setPatientId(pts[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appUser?.uid, role]);

  const totalCalc = Math.max(0, Number(fee || 0) + Number(extra || 0) - Number(discount || 0));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser || !canManage) return;
    const pt = patients.find((p) => p.id === patientId);
    if (!pt) return;
    const paidNum = Math.max(0, Number(paid || 0));
    const status: Invoice['status'] =
      paidNum === 0 ? 'unpaid' : paidNum >= totalCalc ? 'paid' : 'partial';

    await createInvoice(
      {
        invoiceNumber: generateInvoiceNumber(),
        patientId: pt.id,
        patientName: pt.fullName,
        ...(pt.ownerUserId ? { patientUserId: pt.ownerUserId } : {}),
        serviceDescription: serviceDesc.trim(),
        consultationFeePkr: Number(fee || 0),
        additionalChargesPkr: Number(extra || 0),
        discountPkr: Number(discount || 0),
        totalPkr: totalCalc,
        paidPkr: paidNum,
        paymentMethod: paidNum === 0 ? 'pending' : method,
        status,
        notes: notes.trim(),
        createdBy: appUser.uid,
      },
      appUser
    );
    setShowForm(false);
    setNotes('');
    await load();
  };

  const handleMarkPaid = async (inv: Invoice) => {
    if (!appUser || !canManage) return;
    await updateInvoicePayment(
      inv.id,
      {
        paidPkr: inv.totalPkr,
        paymentMethod: inv.paymentMethod === 'pending' ? 'cash' : inv.paymentMethod,
        status: 'paid',
        notes: inv.notes || '',
      },
      appUser
    );
    await load();
  };

  const handleRefund = async (inv: Invoice) => {
    if (!appUser || !canManage) return;
    await updateInvoicePayment(
      inv.id,
      {
        paidPkr: inv.paidPkr,
        paymentMethod: inv.paymentMethod,
        status: 'refunded',
        refundAmountPkr: inv.paidPkr,
        notes: 'Refund processed by clinic billing desk',
      },
      appUser
    );
    await load();
  };

  const collected = invoices.reduce((s, i) => (i.status === 'refunded' ? s : s + (i.paidPkr || 0)), 0);
  const outstanding = invoices.reduce(
    (s, i) => (i.status === 'refunded' ? s : s + Math.max(0, (i.totalPkr || 0) - (i.paidPkr || 0))),
    0
  );

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">Collected revenue</p>
          <p className="text-2xl font-bold text-[#159B78] mt-1 font-mono tabular-nums">
            {formatCurrency(collected, clinicSettings?.currency || 'PKR')}
          </p>
        </div>
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
          <p className="text-xs text-[#5B6B7C]">Outstanding balance</p>
          <p className="text-2xl font-bold text-[#D97706] mt-1 font-mono tabular-nums">
            {formatCurrency(outstanding, clinicSettings?.currency || 'PKR')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <p className="text-xs text-[#5B6B7C]">
          Billing permissions are isolated from confidential clinical notes. Raw payment card numbers are never stored.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Receipt
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New invoice
            </button>
          )}
        </div>
      </div>

      {showForm && canManage && (
        <form onSubmit={handleCreate} className="bg-white border border-[#DCE4EC] rounded-xl p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4 no-print">
          <select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
            ))}
          </select>
          <input required value={serviceDesc} onChange={(e) => setServiceDesc(e.target.value)} placeholder="Service description" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <select value={method} onChange={(e) => setMethod(e.target.value as Invoice['paymentMethod'])} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="card_pos">POS Card (terminal ref only)</option>
            <option value="easypaisa">Easypaisa</option>
            <option value="jazzcash">JazzCash</option>
          </select>
          <input type="number" min={0} value={fee} onChange={(e) => setFee(Number(e.target.value))} placeholder="Consultation fee" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
          <input type="number" min={0} value={extra} onChange={(e) => setExtra(Number(e.target.value))} placeholder="Additional charges" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
          <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} placeholder="Discount" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
          <input type="number" min={0} value={paid} onChange={(e) => setPaid(Number(e.target.value))} placeholder="Amount received" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono" />
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reference / receipt note" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <div className="flex items-center justify-between text-sm font-semibold text-[#102A43]">
            <span>Total: {formatCurrency(totalCalc)}</span>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#102A43] rounded-lg cursor-pointer">
              Save
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                <th className="text-start font-medium px-5 py-3">Invoice</th>
                <th className="text-start font-medium px-4 py-3">{t.common.patient}</th>
                <th className="text-start font-medium px-4 py-3">Method</th>
                <th className="text-end font-medium px-4 py-3">Total</th>
                <th className="text-end font-medium px-4 py-3">Paid</th>
                <th className="text-start font-medium px-4 py-3">{t.common.status}</th>
                <th className="text-end font-medium px-5 py-3 no-print">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC]">
              {loading && <tr><td colSpan={7} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.loading}</td></tr>}
              {!loading && invoices.length === 0 && <tr><td colSpan={7} className="px-5 py-8 text-center text-[#5B6B7C]">{t.common.noData}</td></tr>}
              {!loading &&
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#F5F7FA]/60">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#102A43] whitespace-nowrap">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-[#102A43]">{inv.patientName}</div>
                      <div className="text-xs text-[#5B6B7C]">{inv.serviceDescription}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5B6B7C] capitalize">{inv.paymentMethod.replace('_', ' ')}</td>
                    <td className="px-4 py-3.5 text-end font-mono text-xs tabular-nums">{formatCurrency(inv.totalPkr)}</td>
                    <td className="px-4 py-3.5 text-end font-mono text-xs tabular-nums">{formatCurrency(inv.paidPkr)}</td>
                    <td className="px-4 py-3.5">
                      <StatusText status={inv.status} label={t.status[inv.status]} />
                    </td>
                    <td className="px-5 py-3.5 text-end text-xs space-x-3 whitespace-nowrap no-print">
                      {canManage && inv.status !== 'paid' && inv.status !== 'refunded' && (
                        <button type="button" onClick={() => void handleMarkPaid(inv)} className="text-[#159B78] font-medium hover:underline cursor-pointer">
                          Mark paid
                        </button>
                      )}
                      {canManage && inv.status === 'paid' && (
                        <button type="button" onClick={() => void handleRefund(inv)} className="text-[#DC2626] font-medium hover:underline cursor-pointer">
                          Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
