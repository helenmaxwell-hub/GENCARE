import { useState } from 'react';
import { AlertCircle, Plus } from 'lucide-react';
import { clientCan, hmsApi, type HmsBootstrap } from '../hmsApi';
import { HmsDataTable, StatusBadge } from './HmsDataTable';
import { HmsDynamicFormModal } from './HmsDynamicFormModal';

export function LabView({ data, subTab = 'orders', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showOrder, setShowOrder] = useState(false);
  const [resultRow, setResultRow] = useState<any | null>(null);
  const canCreate = clientCan(data.role, 'lab_orders', 'create') || clientCan(data.role, 'laboratory', 'create');
  const canEdit = clientCan(data.role, 'laboratory', 'edit');
  const canApprove = clientCan(data.role, 'laboratory', 'approve');

  let rows = data.labOrders;
  if (subTab === 'samples') rows = rows.filter((o) => ['Requested', 'Sample Collected'].includes(o.status));
  else if (subTab === 'processing') rows = rows.filter((o) => o.status === 'Processing');
  else if (subTab === 'rejected') rows = rows.filter((o) => o.status === 'Rejected');
  else if (subTab === 'results') rows = rows.filter((o) => ['Result Entered', 'Verified', 'Approved'].includes(o.status));
  else if (subTab === 'verify') rows = rows.filter((o) => ['Result Entered', 'Verified'].includes(o.status));

  return (
    <div className="space-y-4">
      <HmsDataTable
        title={`Laboratory & Pathology — ${subTab}`}
        rows={rows}
        onExportCsv={clientCan(data.role, 'reports', 'export') ? () => hmsApi.exportCsv('lab_orders').catch((e) => notify(e.message, 'err')) : undefined}
        headerActions={
          canCreate && (
            <button type="button" onClick={() => setShowOrder(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ New Lab Order</button>
          )
        }
        columns={[
          { key: 'orderNumber', label: 'Order #', render: (r) => <span className="font-mono font-bold">{r.orderNumber}</span> },
          { key: 'patientName', label: 'Patient' },
          { key: 'testName', label: 'Test', render: (r) => <div><div className="font-medium">{r.testName}</div><div className="text-[11px] text-slate-400">Sample: {r.sampleId}</div></div> },
          { key: 'priority', label: 'Priority', render: (r) => <StatusBadge value={r.priority} /> },
          { key: 'resultValue', label: 'Result', render: (r) => r.resultValue ? `${r.resultValue} ${r.unit}` : 'Pending' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Workflow Actions',
            render: (r) => (
              <div className="flex flex-wrap gap-1">
                {canEdit && r.status === 'Requested' && (
                  <button type="button" onClick={async () => { await hmsApi.patch(`lab-orders/${r.id}`, { status: 'Sample Collected' }); await onRefresh(); notify('Sample collected.'); }} className="px-2 py-1 text-[11px] bg-sky-50 border border-sky-200 text-sky-700 rounded cursor-pointer">Collect</button>
                )}
                {canEdit && r.status === 'Sample Collected' && (
                  <button type="button" onClick={async () => { await hmsApi.patch(`lab-orders/${r.id}`, { status: 'Processing' }); await onRefresh(); notify('Processing started.'); }} className="px-2 py-1 text-[11px] bg-amber-50 border border-amber-200 text-amber-800 rounded cursor-pointer">Process</button>
                )}
                {canEdit && (r.status === 'Sample Collected' || r.status === 'Processing') && (
                  <button type="button" onClick={() => setResultRow(r)} className="px-2 py-1 text-[11px] bg-indigo-50 border border-indigo-200 text-indigo-700 rounded cursor-pointer">Enter Result</button>
                )}
                {canApprove && (r.status === 'Result Entered' || r.status === 'Verified') && (
                  <button type="button" onClick={async () => { await hmsApi.patch(`lab-orders/${r.id}`, { status: 'Approved' }); await onRefresh(); notify('Result approved & Doctor notified.'); }} className="px-2 py-1 text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-700 rounded cursor-pointer">Approve</button>
                )}
              </div>
            ),
          },
        ]}
      />

      {showOrder && (
        <HmsDynamicFormModal
          title="Create Lab Order"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'testId', label: 'Test', type: 'select', required: true, options: data.labCatalog.map((t) => ({ value: t.id, label: `${t.name} (${t.price})` })) },
            { name: 'priority', label: 'Priority', type: 'select', options: ['Routine', 'Urgent', 'STAT'].map((x) => ({ value: x, label: x })) },
          ]}
          onClose={() => setShowOrder(false)}
          onSubmit={async (v) => { await hmsApi.post('lab-orders', v); await onRefresh(); notify('Lab order created & invoiced.'); }}
        />
      )}

      {resultRow && (
        <HmsDynamicFormModal
          title={`Enter Result — ${resultRow.orderNumber}`}
          subtitle={`${resultRow.testName} (Ref: ${resultRow.referenceRange} ${resultRow.unit})`}
          fields={[
            { name: 'resultValue', label: 'Result Value', type: 'text', required: true },
            { name: 'qcNote', label: 'QC / Technician Note', type: 'textarea' },
          ]}
          onClose={() => setResultRow(null)}
          onSubmit={async (v) => { await hmsApi.patch(`lab-orders/${resultRow.id}`, { status: 'Result Entered', ...v }); await onRefresh(); notify('Result entered; awaiting verification/approval.'); }}
        />
      )}
    </div>
  );
}

export function RadiologyView({ data, subTab = 'orders', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showOrder, setShowOrder] = useState(false);
  const [reportRow, setReportRow] = useState<any | null>(null);
  const canCreate = clientCan(data.role, 'radiology_orders', 'create') || clientCan(data.role, 'radiology', 'create');
  const canEdit = clientCan(data.role, 'radiology', 'edit');
  const canApprove = clientCan(data.role, 'radiology', 'approve');

  const modalities = ['X-ray', 'Ultrasound', 'CT Scan', 'MRI', 'ECG', 'Echocardiography'];
  let rows = data.radiologyOrders;
  if (modalities.includes(subTab)) rows = rows.filter((r) => r.modality === subTab);
  else if (subTab === 'scheduled') rows = rows.filter((r) => r.status === 'Scheduled');
  else if (subTab === 'reports') rows = rows.filter((r) => ['Reported', 'Verified', 'Approved'].includes(r.status));

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span><strong>PACS / DICOM Integration:</strong> Not configured yet. Diagnostic reporting, verification, and archiving operate inside the HMS; connect an external PACS/DICOM viewer later for live imaging streams.</span>
      </div>

      <HmsDataTable
        title={`Radiology & Imaging — ${subTab}`}
        rows={rows}
        headerActions={
          canCreate && (
            <button type="button" onClick={() => setShowOrder(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ New Imaging Order</button>
          )
        }
        columns={[
          { key: 'orderNumber', label: 'Order #', render: (r) => <span className="font-mono font-bold">{r.orderNumber}</span> },
          { key: 'modality', label: 'Modality' },
          { key: 'procedureName', label: 'Procedure' },
          { key: 'patientName', label: 'Patient' },
          { key: 'scheduledDate', label: 'Scheduled' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Workflow Actions',
            render: (r) => (
              <div className="flex flex-wrap gap-1">
                {canEdit && r.status === 'Requested' && (
                  <button type="button" onClick={async () => { await hmsApi.patch(`radiology-orders/${r.id}`, { status: 'Scheduled' }); await onRefresh(); notify('Scheduled imaging.'); }} className="px-2 py-1 text-[11px] bg-sky-50 border border-sky-200 text-sky-700 rounded cursor-pointer">Schedule</button>
                )}
                {canEdit && ['Scheduled', 'In Progress', 'Requested'].includes(r.status) && (
                  <button type="button" onClick={() => setReportRow(r)} className="px-2 py-1 text-[11px] bg-indigo-50 border border-indigo-200 text-indigo-700 rounded cursor-pointer">Add Report</button>
                )}
                {canApprove && (r.status === 'Reported' || r.status === 'Verified') && (
                  <button type="button" onClick={async () => { await hmsApi.patch(`radiology-orders/${r.id}`, { status: 'Approved' }); await onRefresh(); notify('Report approved & Doctor notified.'); }} className="px-2 py-1 text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-700 rounded cursor-pointer">Approve</button>
                )}
              </div>
            ),
          },
        ]}
      />

      {showOrder && (
        <HmsDynamicFormModal
          title="Order Imaging Procedure"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'procedureId', label: 'Procedure', type: 'select', required: true, options: data.imagingCatalog.map((p) => ({ value: p.id, label: `${p.modality}: ${p.name}` })) },
            { name: 'scheduledDate', label: 'Date', type: 'date', defaultValue: new Date().toISOString().slice(0, 10) },
          ]}
          onClose={() => setShowOrder(false)}
          onSubmit={async (v) => { await hmsApi.post('radiology-orders', v); await onRefresh(); notify('Radiology order created & invoiced.'); }}
        />
      )}
      {reportRow && (
        <HmsDynamicFormModal
          title={`Radiology Report — ${reportRow.orderNumber}`}
          subtitle={reportRow.procedureName}
          fields={[{ name: 'reportText', label: 'Findings & Impression', type: 'textarea', required: true }]}
          onClose={() => setReportRow(null)}
          onSubmit={async (v) => { await hmsApi.patch(`radiology-orders/${reportRow.id}`, { status: 'Reported', ...v }); await onRefresh(); notify('Report saved; awaiting approval.'); }}
        />
      )}
    </div>
  );
}

export function PharmacyView({ data, subTab = 'prescriptions', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAddMed, setShowAddMed] = useState(false);
  const canApprove = clientCan(data.role, 'pharmacy', 'approve');

  if (subTab === 'medicines' || subTab === 'low_stock' || subTab === 'expiry' || subTab === 'controlled') {
    let meds = data.medicines;
    if (subTab === 'low_stock') meds = meds.filter((m) => m.stockQty <= m.reorderLevel);
    if (subTab === 'controlled') meds = meds.filter((m) => m.controlled);
    if (subTab === 'expiry') meds = [...meds].sort((a, b) => String(a.expiryDate).localeCompare(String(b.expiryDate)));
    return (
      <div className="space-y-4">
        <HmsDataTable
          title={`Pharmacy Inventory — ${subTab.replace('_', ' ')}`}
          rows={meds}
          headerActions={
            <button type="button" onClick={() => setShowAddMed(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Add Medicine</button>
          }
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'brandName', label: 'Medicine', render: (r) => <div><div className="font-semibold">{r.brandName} {r.strength}</div><div className="text-[11px] text-slate-500">{r.genericName} · Batch {r.batchNumber}</div></div> },
            { key: 'expiryDate', label: 'Expiry' },
            { key: 'stockQty', label: 'Stock', render: (r) => <span className={r.stockQty <= r.reorderLevel ? 'text-rose-600 font-bold' : 'font-semibold'}>{r.stockQty} (min {r.reorderLevel})</span> },
            { key: 'salePrice', label: 'Price' },
            { key: 'controlled', label: 'Type', render: (r) => <StatusBadge value={r.controlled ? 'Controlled' : 'Standard'} /> },
          ]}
        />
        {showAddMed && (
          <HmsDynamicFormModal
            title="Add Medicine to Catalog"
            fields={[
              { name: 'code', label: 'Code', type: 'text', required: true },
              { name: 'genericName', label: 'Generic Name', type: 'text', required: true },
              { name: 'brandName', label: 'Brand Name', type: 'text', required: true },
              { name: 'strength', label: 'Strength', type: 'text', required: true },
              { name: 'batchNumber', label: 'Batch #', type: 'text' },
              { name: 'expiryDate', label: 'Expiry Date', type: 'date' },
              { name: 'stockQty', label: 'Stock Qty', type: 'number', required: true },
              { name: 'reorderLevel', label: 'Reorder Level', type: 'number', defaultValue: 20 },
              { name: 'salePrice', label: 'Sale Price', type: 'number', required: true },
              { name: 'controlled', label: 'Controlled Drug', type: 'checkbox' },
            ]}
            onClose={() => setShowAddMed(false)}
            onSubmit={async (v) => { await hmsApi.addCatalogItem('medicines', v); await onRefresh(); notify('Medicine added.'); }}
          />
        )}
      </div>
    );
  }

  const rows = subTab === 'dispensed' ? data.prescriptions.filter((p) => p.status === 'Dispensed') : data.prescriptions;
  return (
    <HmsDataTable
      title={`Pharmacy Prescriptions Queue — ${subTab}`}
      subtitle="Dispensing automatically decrements stock, flags low stock, and posts Pharmacy invoices."
      rows={rows}
      columns={[
        { key: 'patientName', label: 'Patient' },
        { key: 'doctorName', label: 'Doctor' },
        { key: 'items', label: 'Items', render: (r) => (r.items || []).map((i: any) => `${i.medicineName} ×${i.quantity}`).join(', ') },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        { key: 'dispensedBy', label: 'Dispensed By' },
        {
          key: 'actions',
          label: 'Action',
          render: (r) =>
            canApprove && r.status === 'Ordered' ? (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await hmsApi.post(`prescriptions/${r.id}/dispense`, {});
                    await onRefresh();
                    notify('Dispensed! Stock updated & Pharmacy invoice created.');
                  } catch (e: any) {
                    notify(e.message, 'err');
                  }
                }}
                className="px-2.5 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded font-medium cursor-pointer"
              >
                Dispense & Bill
              </button>
            ) : null,
        },
      ]}
    />
  );
}

export function BillingView({ data, subTab = 'invoices', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showNew, setShowNew] = useState(false);
  const [payRow, setPayRow] = useState<any | null>(null);
  const [refundRow, setRefundRow] = useState<any | null>(null);
  const canEdit = clientCan(data.role, 'billing', 'edit');
  const canApprove = clientCan(data.role, 'billing', 'approve');
  const currency = data.hospitalProfile.currency || 'PKR';

  let rows = data.invoices;
  if (subTab === 'unpaid') rows = rows.filter((i) => ['Unpaid', 'Partial'].includes(i.status));
  else if (subTab === 'paid') rows = rows.filter((i) => i.status === 'Paid');
  else if (subTab === 'refunded') rows = rows.filter((i) => i.status === 'Refunded');

  return (
    <div className="space-y-4">
      <HmsDataTable
        title={`Billing & Finance — ${subTab}`}
        rows={rows}
        onExportCsv={clientCan(data.role, 'reports', 'export') ? () => hmsApi.exportCsv('invoices').catch((e) => notify(e.message, 'err')) : undefined}
        headerActions={
          clientCan(data.role, 'billing', 'create') && (
            <button type="button" onClick={() => setShowNew(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ New Invoice</button>
          )
        }
        columns={[
          { key: 'invoiceNumber', label: 'Invoice #', render: (r) => <span className="font-mono font-bold">{r.invoiceNumber}</span> },
          { key: 'patientName', label: 'Patient' },
          { key: 'department', label: 'Department' },
          { key: 'total', label: 'Total', render: (r) => `${currency} ${Number(r.total).toLocaleString()}` },
          { key: 'paid', label: 'Paid', render: (r) => `${currency} ${Number(r.paid).toLocaleString()}` },
          { key: 'balance', label: 'Balance', render: (r) => <span className={r.balance > 0 ? 'font-bold text-rose-600' : 'text-emerald-700'}>{currency} {Number(r.balance).toLocaleString()}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex gap-1">
                {canEdit && r.balance > 0 && (
                  <button type="button" onClick={() => setPayRow(r)} className="px-2 py-1 text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-700 rounded cursor-pointer">Pay</button>
                )}
                {canApprove && r.paid > 0 && r.status !== 'Refunded' && (
                  <button type="button" onClick={() => setRefundRow(r)} className="px-2 py-1 text-[11px] bg-rose-50 border border-rose-200 text-rose-700 rounded cursor-pointer">Refund</button>
                )}
              </div>
            ),
          },
        ]}
      />
      {showNew && (
        <HmsDynamicFormModal
          title="Create Manual Invoice"
          fields={[
            { name: 'patientId', label: 'Patient', type: 'select', required: true, options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'department', label: 'Department', type: 'text', defaultValue: 'General' },
            { name: 'description', label: 'Service Description', type: 'text', required: true },
            { name: 'qty', label: 'Quantity', type: 'number', defaultValue: 1 },
            { name: 'amount', label: 'Unit Price', type: 'number', required: true },
          ]}
          onClose={() => setShowNew(false)}
          onSubmit={async (v) => { await hmsApi.post('invoices', v); await onRefresh(); notify('Invoice created.'); }}
        />
      )}
      {payRow && (
        <HmsDynamicFormModal
          title={`Record Payment — ${payRow.invoiceNumber}`}
          subtitle={`Remaining balance: ${currency} ${payRow.balance}`}
          fields={[
            { name: 'amount', label: 'Payment Amount', type: 'number', required: true, defaultValue: payRow.balance },
            { name: 'method', label: 'Method', type: 'select', options: ['Cash', 'Card / POS', 'Bank Transfer', 'EasyPaisa', 'JazzCash'].map((x) => ({ value: x, label: x })) },
            { name: 'discount', label: 'Approved Discount (optional)', type: 'number', defaultValue: 0 },
          ]}
          onClose={() => setPayRow(null)}
          onSubmit={async (v) => { await hmsApi.post(`invoices/${payRow.id}/pay`, v); await onRefresh(); notify('Payment recorded.'); }}
        />
      )}
      {refundRow && (
        <HmsDynamicFormModal
          title={`Approve Refund — ${refundRow.invoiceNumber}`}
          fields={[
            { name: 'refundAmount', label: 'Refund Amount', type: 'number', required: true, defaultValue: refundRow.paid },
            { name: 'refundReason', label: 'Reason', type: 'textarea', required: true },
          ]}
          onClose={() => setRefundRow(null)}
          onSubmit={async (v) => { await hmsApi.post(`invoices/${refundRow.id}/refund`, v); await onRefresh(); notify('Refund approved.'); }}
        />
      )}
    </div>
  );
}

export function InventoryView({ data, subTab = 'items', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState<'item' | 'po' | null>(null);
  if (subTab === 'po') {
    return (
      <div className="space-y-4">
        <HmsDataTable
          title="Purchase Orders & Receiving"
          rows={data.purchaseOrders}
          headerActions={<button type="button" onClick={() => setShowAdd('po')} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ New PO</button>}
          columns={[
            { key: 'poNumber', label: 'PO #' },
            { key: 'supplierName', label: 'Supplier' },
            { key: 'itemSummary', label: 'Items' },
            { key: 'amount', label: 'Amount' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            {
              key: 'actions',
              label: 'Action',
              render: (r) =>
                r.status !== 'Received' && r.status !== 'Cancelled' ? (
                  <button type="button" onClick={async () => { await hmsApi.patch(`purchase-orders/${r.id}`, { status: 'Received' }); await onRefresh(); notify('PO marked Received.'); }} className="px-2 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded cursor-pointer">Mark Received</button>
                ) : null,
            },
          ]}
        />
        {showAdd === 'po' && (
          <HmsDynamicFormModal
            title="Create Purchase Order"
            fields={[
              { name: 'supplierName', label: 'Supplier', type: 'select', required: true, options: data.suppliers.map((s) => ({ value: s.name, label: s.name })) },
              { name: 'department', label: 'Department', type: 'text', defaultValue: 'Central Store' },
              { name: 'itemSummary', label: 'Item Summary', type: 'textarea', required: true },
              { name: 'amount', label: 'Estimated Amount', type: 'number', required: true },
            ]}
            onClose={() => setShowAdd(null)}
            onSubmit={async (v) => { await hmsApi.post('purchase-orders', v); await onRefresh(); notify('PO created.'); }}
          />
        )}
      </div>
    );
  }

  const rows = subTab === 'low_stock' ? data.inventoryItems.filter((i) => i.quantity <= i.reorderLevel) : data.inventoryItems;
  return (
    <div className="space-y-4">
      <HmsDataTable
        title="Inventory & Medical Equipment"
        rows={rows}
        onExportCsv={clientCan(data.role, 'reports', 'export') ? () => hmsApi.exportCsv('inventory').catch((e) => notify(e.message, 'err')) : undefined}
        headerActions={<button type="button" onClick={() => setShowAdd('item')} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Add Item</button>}
        columns={[
          { key: 'sku', label: 'SKU' },
          { key: 'name', label: 'Item' },
          { key: 'category', label: 'Category' },
          { key: 'quantity', label: 'Qty', render: (r) => `${r.quantity} ${r.unit} (min ${r.reorderLevel})` },
          { key: 'location', label: 'Location' },
          { key: 'maintenanceDue', label: 'Maint. Due' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      {showAdd === 'item' && (
        <HmsDynamicFormModal
          title="Add Inventory / Equipment Item"
          fields={[
            { name: 'sku', label: 'SKU', type: 'text', required: true },
            { name: 'name', label: 'Item Name', type: 'text', required: true },
            { name: 'category', label: 'Category', type: 'select', options: ['Medical Supply', 'Surgical Supply', 'Lab Consumable', 'Equipment'].map((x) => ({ value: x, label: x })) },
            { name: 'quantity', label: 'Quantity', type: 'number', required: true },
            { name: 'unit', label: 'Unit', type: 'text', defaultValue: 'Box' },
            { name: 'reorderLevel', label: 'Reorder Level', type: 'number', defaultValue: 10 },
            { name: 'location', label: 'Location', type: 'text', defaultValue: 'Central Store' },
            { name: 'maintenanceDue', label: 'Maintenance Due (optional)', type: 'date' },
          ]}
          onClose={() => setShowAdd(null)}
          onSubmit={async (v) => { await hmsApi.post('inventory', v); await onRefresh(); notify('Inventory item added.'); }}
        />
      )}
    </div>
  );
}

export function HrView({ data, subTab = 'employees', onRefresh, notify }: { data: HmsBootstrap; subTab?: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const canApprove = clientCan(data.role, 'hr', 'approve');

  if (subTab === 'leaves') {
    return (
      <div className="space-y-4">
        <HmsDataTable
          title="HR Leave Requests"
          rows={data.hrLeaves}
          headerActions={<button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Request Leave</button>}
          columns={[
            { key: 'employeeName', label: 'Employee' },
            { key: 'leaveType', label: 'Type' },
            { key: 'startDate', label: 'Dates', render: (r) => `${r.startDate} → ${r.endDate}` },
            { key: 'reason', label: 'Reason' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            {
              key: 'actions',
              label: 'Review',
              render: (r) =>
                canApprove && r.status === 'Pending' ? (
                  <div className="flex gap-1">
                    <button type="button" onClick={async () => { await hmsApi.patch(`hr/leaves/${r.id}`, { status: 'Approved' }); await onRefresh(); notify('Leave approved.'); }} className="px-2 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded cursor-pointer">Approve</button>
                    <button type="button" onClick={async () => { await hmsApi.patch(`hr/leaves/${r.id}`, { status: 'Rejected' }); await onRefresh(); notify('Leave rejected.'); }} className="px-2 py-1 text-[11px] bg-rose-50 text-rose-700 border border-rose-200 rounded cursor-pointer">Reject</button>
                  </div>
                ) : null,
            },
          ]}
        />
        {showAdd && (
          <HmsDynamicFormModal
            title="Submit Leave Request"
            fields={[
              { name: 'employeeId', label: 'Employee', type: 'select', required: true, options: data.hrEmployees.map((e) => ({ value: e.id, label: e.fullName })) },
              { name: 'leaveType', label: 'Leave Type', type: 'select', options: ['Annual', 'Sick', 'Casual', 'Emergency'].map((x) => ({ value: x, label: x })) },
              { name: 'startDate', label: 'Start Date', type: 'date', required: true },
              { name: 'endDate', label: 'End Date', type: 'date', required: true },
              { name: 'reason', label: 'Reason', type: 'textarea', required: true },
            ]}
            onClose={() => setShowAdd(false)}
            onSubmit={async (v) => { await hmsApi.post('hr/leaves', v); await onRefresh(); notify('Leave request submitted.'); }}
          />
        )}
      </div>
    );
  }

  if (subTab === 'attendance') {
    return (
      <div className="space-y-4">
        <HmsDataTable
          title="HR Attendance Register"
          rows={data.hrAttendance}
          headerActions={<button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Log Attendance</button>}
          columns={[
            { key: 'date', label: 'Date' },
            { key: 'employeeName', label: 'Employee' },
            { key: 'checkIn', label: 'Check In' },
            { key: 'checkOut', label: 'Check Out' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          ]}
        />
        {showAdd && (
          <HmsDynamicFormModal
            title="Log Attendance"
            fields={[
              { name: 'employeeId', label: 'Employee', type: 'select', required: true, options: data.hrEmployees.map((e) => ({ value: e.id, label: e.fullName })) },
              { name: 'date', label: 'Date', type: 'date', defaultValue: new Date().toISOString().slice(0, 10) },
              { name: 'status', label: 'Status', type: 'select', options: ['Present', 'Late', 'Absent', 'Leave'].map((x) => ({ value: x, label: x })) },
              { name: 'checkIn', label: 'Check In', type: 'text', defaultValue: '09:00' },
              { name: 'checkOut', label: 'Check Out', type: 'text', defaultValue: '17:00' },
            ]}
            onClose={() => setShowAdd(false)}
            onSubmit={async (v) => { await hmsApi.post('hr/attendance', v); await onRefresh(); notify('Attendance logged.'); }}
          />
        )}
      </div>
    );
  }

  if (subTab === 'payroll') {
    return (
      <div className="space-y-4">
        <HmsDataTable
          title="HR Payroll Runs"
          rows={data.hrPayroll}
          headerActions={<button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Generate Payslip</button>}
          columns={[
            { key: 'month', label: 'Month' },
            { key: 'employeeName', label: 'Employee' },
            { key: 'baseSalary', label: 'Base Salary' },
            { key: 'netPay', label: 'Net Pay' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            {
              key: 'actions',
              label: 'Action',
              render: (r) =>
                canApprove && r.status !== 'Paid' ? (
                  <button type="button" onClick={async () => { await hmsApi.patch(`hr/payroll/${r.id}`, { status: 'Paid' }); await onRefresh(); notify('Marked Paid.'); }} className="px-2 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded cursor-pointer">Mark Paid</button>
                ) : null,
            },
          ]}
        />
        {showAdd && (
          <HmsDynamicFormModal
            title="Generate Monthly Payroll Entry"
            fields={[
              { name: 'employeeId', label: 'Employee', type: 'select', required: true, options: data.hrEmployees.map((e) => ({ value: e.id, label: `${e.fullName} (${e.baseSalary})` })) },
              { name: 'month', label: 'Month (YYYY-MM)', type: 'text', defaultValue: new Date().toISOString().slice(0, 7) },
              { name: 'bonus', label: 'Bonus', type: 'number', defaultValue: 0 },
              { name: 'deductions', label: 'Deductions', type: 'number', defaultValue: 0 },
            ]}
            onClose={() => setShowAdd(null as any)}
            onSubmit={async (v) => { await hmsApi.post('hr/payroll', v); await onRefresh(); notify('Payroll draft generated.'); }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <HmsDataTable
        title="HR Employee Directory"
        rows={data.hrEmployees}
        headerActions={<button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">+ Add Employee</button>}
        columns={[
          { key: 'employeeCode', label: 'Code' },
          { key: 'fullName', label: 'Name' },
          { key: 'designation', label: 'Designation' },
          { key: 'departmentId', label: 'Department' },
          { key: 'shift', label: 'Shift' },
          { key: 'baseSalary', label: 'Base Salary' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      {showAdd && (
        <HmsDynamicFormModal
          title="Add Employee"
          fields={[
            { name: 'fullName', label: 'Full Name', type: 'text', required: true },
            { name: 'designation', label: 'Designation', type: 'text', required: true },
            { name: 'departmentId', label: 'Department', type: 'select', options: data.departments.map((d) => ({ value: d.id, label: d.name })) },
            { name: 'shift', label: 'Shift', type: 'select', options: ['Morning', 'Evening', 'Night', 'Rotational'].map((x) => ({ value: x, label: x })) },
            { name: 'baseSalary', label: 'Base Salary', type: 'number', required: true },
            { name: 'phone', label: 'Phone', type: 'text' },
            { name: 'email', label: 'Email', type: 'text' },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => { await hmsApi.post('hr/employees', v); await onRefresh(); notify('Employee added.'); }}
        />
      )}
    </div>
  );
}

export function MedicalRecordsView({ data }: { data: HmsBootstrap }) {
  const [selectedId, setSelectedId] = useState(data.patients[0]?.id || '');
  const patient = data.patients.find((p) => p.id === selectedId);

  const timeline = [
    ...data.consultations.filter((c) => c.patientId === selectedId).map((c) => ({ type: 'Consultation', date: c.date, title: c.diagnosis, detail: c.chiefComplaint })),
    ...data.prescriptions.filter((p) => p.patientId === selectedId).map((p) => ({ type: 'Prescription', date: p.createdAt?.slice(0, 10), title: p.status, detail: (p.items || []).map((i: any) => i.medicineName).join(', ') })),
    ...data.labOrders.filter((l) => l.patientId === selectedId).map((l) => ({ type: 'Lab', date: l.createdAt?.slice(0, 10), title: `${l.testName} (${l.status})`, detail: l.resultValue || 'Pending result' })),
    ...data.radiologyOrders.filter((r) => r.patientId === selectedId).map((r) => ({ type: 'Radiology', date: r.scheduledDate, title: `${r.procedureName} (${r.status})`, detail: r.reportText || 'Pending report' })),
    ...data.admissions.filter((a) => a.patientId === selectedId).map((a) => ({ type: 'IPD', date: a.admittedAt?.slice(0, 10), title: `${a.wardName} / ${a.bedNumber} (${a.status})`, detail: a.reason })),
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-slate-700">Select Patient Record:</span>
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs">
          {data.patients.map((p) => (
            <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
          ))}
        </select>
        {patient && (
          <span className="text-xs text-slate-500">Blood: {patient.bloodGroup || 'N/A'} · Allergies: {patient.allergies}</span>
        )}
      </div>

      <HmsDataTable
        title={`Longitudinal Medical Record — ${patient?.fullName || 'Patient'}`}
        rows={timeline}
        emptyText="No linked clinical records yet for this patient."
        columns={[
          { key: 'date', label: 'Date' },
          { key: 'type', label: 'Department', render: (r) => <StatusBadge value={r.type} /> },
          { key: 'title', label: 'Event / Record' },
          { key: 'detail', label: 'Clinical Detail' },
        ]}
      />
    </div>
  );
}

export function SpecialtyView({ data, departmentId, onRefresh, notify }: { data: HmsBootstrap; departmentId: string; onRefresh: () => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const dept = data.departments.find((d) => d.id === departmentId);
  const rows = departmentId === 'doctor' || departmentId === 'super_admin'
    ? data.specialtyRecords
    : data.specialtyRecords.filter((r) => r.departmentId === departmentId);

  return (
    <div className="space-y-4">
      <HmsDataTable
        title={`${dept?.name || 'Specialty Department'} — Clinical Records`}
        subtitle={dept?.description || 'Centralized specialty documentation connected to the patient registry.'}
        rows={rows}
        headerActions={
          <button type="button" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Record
          </button>
        }
        columns={[
          { key: 'departmentId', label: 'Unit' },
          { key: 'patientName', label: 'Patient' },
          { key: 'recordType', label: 'Type' },
          { key: 'title', label: 'Title' },
          { key: 'summary', label: 'Summary' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
        ]}
      />
      {showAdd && (
        <HmsDynamicFormModal
          title={`Add ${dept?.name || 'Specialty'} Record`}
          fields={[
            { name: 'patientId', label: 'Patient (optional for CSSD/Fleet)', type: 'select', options: data.patients.map((p) => ({ value: p.id, label: p.fullName })) },
            { name: 'recordType', label: 'Record Type', type: 'text', required: true, placeholder: 'e.g. Session Note / Screening / Trip Log' },
            { name: 'title', label: 'Title', type: 'text', required: true },
            { name: 'summary', label: 'Clinical / Operational Summary', type: 'textarea', required: true },
            { name: 'followUpDate', label: 'Follow-up Date', type: 'date' },
          ]}
          onClose={() => setShowAdd(false)}
          onSubmit={async (v) => {
            await hmsApi.post('specialty-records', { ...v, departmentId: departmentId === 'doctor' || departmentId === 'super_admin' ? 'cardiology' : departmentId });
            await onRefresh();
            notify('Specialty record saved.');
          }}
        />
      )}
    </div>
  );
}
