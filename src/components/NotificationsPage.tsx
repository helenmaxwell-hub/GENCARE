import { useEffect, useState } from 'react';
import { Bell, Check, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { createNotification, fetchNotifications, markNotificationRead } from '../lib/db';
import { getTranslations } from '../lib/i18n';
import type { ClinicNotification } from '../types';

export function NotificationsPage() {
  const { appUser, lang } = useAuth();
  const t = getTranslations(lang);
  const role = appUser?.role || 'patient';

  const [items, setItems] = useState<ClinicNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCompose, setShowCompose] = useState(false);

  const [recipientName, setRecipientName] = useState('');
  const [channel, setChannel] = useState<ClinicNotification['channel']>('sms');
  const [eventType, setEventType] = useState<ClinicNotification['eventType']>('reminder');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    if (!appUser) return;
    setLoading(true);
    try {
      setItems(await fetchNotifications(role, appUser.uid));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appUser?.uid, role]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser) return;
    await createNotification(
      {
        recipientName: recipientName.trim(),
        channel,
        eventType,
        title: title.trim(),
        message: message.trim(),
        status: 'sent',
      },
      appUser
    );
    setShowCompose(false);
    setRecipientName('');
    setTitle('');
    setMessage('');
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#5B6B7C]">
          {lang === 'ur'
            ? 'رازداری کے لیے SMS اور WhatsApp پیغامات میں حساس طبی تفصیلات شامل نہیں کی جاتیں۔'
            : 'Outbound SMS, email, and WhatsApp reminders intentionally exclude sensitive genetic or medical details.'}
        </p>
        {role !== 'patient' && (
          <button
            type="button"
            onClick={() => setShowCompose((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#167D89] rounded-lg hover:bg-[#11626C] cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            {lang === 'ur' ? 'پیغام بھیجیں' : 'Log reminder'}
          </button>
        )}
      </div>

      {showCompose && (
        <form onSubmit={handleSend} className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <input required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient name" className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
            <select value={channel} onChange={(e) => setChannel(e.target.value as ClinicNotification['channel'])} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
              <option value="sms">SMS</option>
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="in_app">In-app</option>
            </select>
            <select value={eventType} onChange={(e) => setEventType(e.target.value as ClinicNotification['eventType'])} className="px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg">
              <option value="reminder">Appointment reminder</option>
              <option value="booking_confirmation">Booking confirmation</option>
              <option value="missing_document">Missing document request</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="cancelled">Cancelled</option>
              <option value="follow_up">Follow-up reminder</option>
            </select>
          </div>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Subject / Title" className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <textarea required rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Non-medical reminder text..." className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCompose(false)} className="px-4 py-2 text-sm text-[#5B6B7C] cursor-pointer">{t.common.cancel}</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#102A43] rounded-lg cursor-pointer">Send</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#DCE4EC] rounded-xl divide-y divide-[#DCE4EC]">
        {loading && <div className="p-8 text-center text-sm text-[#5B6B7C]">{t.common.loading}</div>}
        {!loading && items.length === 0 && <div className="p-8 text-center text-sm text-[#5B6B7C]">{t.common.noData}</div>}
        {!loading &&
          items.map((n) => (
            <div key={n.id} className="p-5 flex items-start justify-between gap-4 hover:bg-[#F5F7FA]/50">
              <div className="flex items-start gap-3">
                <Bell className={`w-4 h-4 mt-1 shrink-0 ${n.status === 'read' ? 'text-[#94A3B8]' : 'text-[#167D89]'}`} />
                <div>
                  <p className="text-sm font-semibold text-[#102A43]">{n.title}</p>
                  <p className="text-sm text-[#243447] mt-0.5">{n.message}</p>
                  <p className="text-xs text-[#5B6B7C] mt-1">
                    {n.recipientName} · {n.channel.toUpperCase()} · {n.eventType.replace('_', ' ')} · {n.status}
                  </p>
                </div>
              </div>
              {n.status !== 'read' && (
                <button
                  type="button"
                  onClick={() => void markNotificationRead(n.id).then(load)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#167D89] hover:underline shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Read
                </button>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}
