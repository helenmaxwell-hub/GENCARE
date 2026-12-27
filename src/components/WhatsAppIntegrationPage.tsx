import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, MessageSquare, RefreshCw, RotateCcw, Save, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchWhatsAppConfig,
  fetchWhatsAppLogs,
  retryWhatsAppLog,
  saveWhatsAppConfig,
  sendWhatsAppTest,
} from '../lib/api';
import { getTranslations } from '../lib/i18n';
import type { NotificationLog, NotificationTemplate, WhatsAppConfig } from '../types';
import { StatusText } from './StatusText';

export function WhatsAppIntegrationPage() {
  const { lang } = useAuth();
  const t = getTranslations(lang);

  const [tab, setTab] = useState<'config' | 'templates' | 'logs'>('config');
  const [config, setConfig] = useState<WhatsAppConfig | null>(null);
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testNumber, setTestNumber] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [cfgRes, logRes] = await Promise.all([fetchWhatsAppConfig(), fetchWhatsAppLogs()]);
      setConfig(cfgRes.whatsappConfig);
      setTemplates(cfgRes.templates);
      setLogs(logRes.logs);
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Could not load WhatsApp settings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await saveWhatsAppConfig({
        whatsappConfig: {
          enabled: config.enabled,
          senderNumber: config.senderNumber.trim(),
          adminAlertNumber: config.adminAlertNumber.trim(),
          reminderHoursBefore: Number(config.reminderHoursBefore || 24),
          retryLimit: Number(config.retryLimit || 3),
        },
        templates,
      });
      setConfig(res.whatsappConfig);
      setTemplates(res.templates);
      setBanner({ kind: 'ok', text: 'WhatsApp MCP configuration and templates saved.' });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to save WhatsApp configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testNumber.trim()) return;
    setTestBusy(true);
    setBanner(null);
    try {
      const { log } = await sendWhatsAppTest(testNumber.trim());
      if (log.status === 'sent') {
        setBanner({ kind: 'ok', text: `Test message accepted by WhatsApp provider (${log.destinationNumber}).` });
      } else if (log.status === 'not_configured') {
        setBanner({ kind: 'warn', text: `Logged honestly as Not Configured: ${log.lastError}` });
      } else {
        setBanner({ kind: 'err', text: `Delivery failed: ${log.lastError}` });
      }
      const logRes = await fetchWhatsAppLogs();
      setLogs(logRes.logs);
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to send test message.' });
    } finally {
      setTestBusy(false);
    }
  };

  const handleRetry = async (logId: string) => {
    setBanner(null);
    try {
      const { log } = await retryWhatsAppLog(logId);
      setBanner({
        kind: log.status === 'sent' ? 'ok' : log.status === 'not_configured' ? 'warn' : 'err',
        text: `Retry attempt #${log.attempts}: status is ${log.status}.${log.lastError ? ` ${log.lastError}` : ''}`,
      });
      const logRes = await fetchWhatsAppLogs();
      setLogs(logRes.logs);
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Retry failed.' });
    }
  };

  const updateTemplate = (id: string, patch: Partial<NotificationTemplate>) => {
    setTemplates((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const envReady = Boolean(config?.mcpEndpointConfigured && config?.apiTokenConfigured && config?.senderNumber);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-[#E6EDF3] rounded-lg w-fit">
          {(['config', 'templates', 'logs'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-4 py-1.5 text-sm font-medium rounded-md cursor-pointer capitalize ${
                tab === k ? 'bg-white text-[#102A43]' : 'text-[#5B6B7C]'
              }`}
            >
              {k === 'config' ? 'Provider Setup' : k === 'templates' ? `Templates (${templates.length})` : `Delivery Logs (${logs.length})`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#102A43] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#EAF5F4] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t.common.refresh}
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !config}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? t.common.loading : t.common.save}
          </button>
        </div>
      </div>

      {/* Honest Server Integration Banner */}
      <div
        className={`p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
          envReady
            ? 'bg-[#EAF5F4] border-[#BBDCD8] text-[#102A43]'
            : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
        }`}
      >
        {envReady ? (
          <CheckCircle2 className="w-4 h-4 text-[#159B78] shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
        )}
        <div className="space-y-1">
          <p className="font-semibold">
            {envReady
              ? 'WhatsApp MCP endpoint credentials are detected in server secrets.'
              : 'WhatsApp MCP gateway is not yet configured in server environment variables.'}
          </p>
          <p className="leading-relaxed">
            Webhook URL: <strong>{config?.mcpEndpointConfigured ? 'Set' : 'Missing'}</strong> · API Token:{' '}
            <strong>{config?.apiTokenConfigured ? 'Set' : 'Missing'}</strong> · Clinic Sender Number:{' '}
            <strong>{config?.senderNumber || 'Not set'}</strong>. Outbound messages are logged honestly as{' '}
            <span className="font-mono">not_configured</span> until real credentials are provided in server secrets (<span className="font-mono">WHATSAPP_MCP_URL</span>, <span className="font-mono">WHATSAPP_API_TOKEN</span>, <span className="font-mono">WHATSAPP_SENDER_NUMBER</span>). Delivery is never simulated.
          </p>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3 rounded-lg text-xs border ${
            banner.kind === 'ok'
              ? 'bg-[#EAF5F4] border-[#BBDCD8] text-[#102A43]'
              : banner.kind === 'warn'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {loading && (
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 text-center text-sm text-[#5B6B7C]">
          {t.common.loading}
        </div>
      )}

      {!loading && config && tab === 'config' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#167D89]" />
              <h2 className="text-base font-bold text-[#102A43]">Adapter Configuration</h2>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#102A43]">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
              />
              Enable outbound WhatsApp notifications when provider credentials are active
            </label>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                  Official Clinic Sender Number
                </label>
                <input
                  value={config.senderNumber}
                  onChange={(e) => setConfig({ ...config, senderNumber: e.target.value })}
                  placeholder="+92 300 0000000"
                  className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono"
                />
                <p className="text-[11px] text-[#5B6B7C] mt-1">
                  Kept strictly separate from patient destination mobile numbers.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                  Super Admin Alert Number (Optional)
                </label>
                <input
                  value={config.adminAlertNumber}
                  onChange={(e) => setConfig({ ...config, adminAlertNumber: e.target.value })}
                  placeholder="+92 300 1111111"
                  className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                  Reminder Lead Time (Hours before visit)
                </label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={config.reminderHoursBefore}
                  onChange={(e) => setConfig({ ...config, reminderHoursBefore: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B6B7C] mb-1">
                  Retry Limit
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={config.retryLimit}
                  onChange={(e) => setConfig({ ...config, retryLimit: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono"
                />
              </div>
            </div>
          </div>

          <form onSubmit={handleTest} className="lg:col-span-5 bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4 h-fit">
            <h3 className="text-base font-bold text-[#102A43]">Send Diagnostic Test Message</h3>
            <p className="text-xs text-[#5B6B7C] leading-relaxed">
              Calls the live backend WhatsApp MCP adapter to verify connectivity and records the real provider response in Delivery Logs.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#5B6B7C] mb-1">Destination Mobile Number</label>
              <input
                required
                value={testNumber}
                onChange={(e) => setTestNumber(e.target.value)}
                placeholder="+92 3XX XXXXXXX"
                className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={testBusy}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#102A43] rounded-lg hover:bg-[#1E3F5E] cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {testBusy ? t.common.loading : 'Send test message'}
            </button>
          </form>
        </div>
      )}

      {!loading && tab === 'templates' && (
        <div className="space-y-4">
          <p className="text-xs text-[#5B6B7C]">
            Supported placeholders: <span className="font-mono">{'{{ref}}'}</span>,{' '}
            <span className="font-mono">{'{{doctor}}'}</span>,{' '}
            <span className="font-mono">{'{{date}}'}</span>,{' '}
            <span className="font-mono">{'{{time}}'}</span>. Do not include sensitive genetic findings in WhatsApp messages.
          </p>
          {templates.map((tpl) => (
            <div key={tpl.id} className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#102A43]">{tpl.labelEn}</h3>
                  <p className="text-xs font-mono text-[#5B6B7C]">{tpl.eventType}</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-[#102A43]">
                  <input
                    type="checkbox"
                    checked={tpl.enabled}
                    onChange={(e) => updateTemplate(tpl.id, { enabled: e.target.checked })}
                  />
                  Enabled
                </label>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-[#5B6B7C] mb-1">English Template</label>
                  <textarea
                    rows={3}
                    value={tpl.bodyEn}
                    onChange={(e) => updateTemplate(tpl.id, { bodyEn: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg bg-[#F5F7FA] focus:bg-white focus:border-[#167D89] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#5B6B7C] mb-1">Urdu Template (اردو)</label>
                  <textarea
                    dir="rtl"
                    rows={3}
                    value={tpl.bodyUr}
                    onChange={(e) => updateTemplate(tpl.id, { bodyUr: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg bg-[#F5F7FA] focus:bg-white focus:border-[#167D89] outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'logs' && (
        <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-xs text-[#5B6B7C]">
                  <th className="text-start font-medium px-5 py-3">Time</th>
                  <th className="text-start font-medium px-4 py-3">Event & Recipient</th>
                  <th className="text-start font-medium px-4 py-3">Sender → Destination</th>
                  <th className="text-start font-medium px-4 py-3">Status</th>
                  <th className="text-end font-medium px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC]">
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-[#5B6B7C]">
                      No notification attempts recorded yet.
                    </td>
                  </tr>
                )}
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#F5F7FA]/60">
                    <td className="px-5 py-3.5 text-xs font-mono tabular-nums text-[#5B6B7C] whitespace-nowrap">
                      {l.createdAt.slice(0, 16).replace('T', ' ')}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-xs font-semibold text-[#102A43]">{l.recipientName}</div>
                      <div className="text-[11px] text-[#5B6B7C] font-mono">{l.eventType} · attempts: {l.attempts}</div>
                      {l.lastError && <div className="text-[11px] text-[#D97706] mt-1 max-w-md">{l.lastError}</div>}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono text-[#243447] whitespace-nowrap">
                      {l.senderNumber || 'Unset'} → {l.destinationNumber}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusText status={l.status} label={t.status[l.status]} />
                    </td>
                    <td className="px-5 py-3.5 text-end whitespace-nowrap">
                      {l.status !== 'sent' && (
                        <button
                          type="button"
                          onClick={() => void handleRetry(l.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#167D89] hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
