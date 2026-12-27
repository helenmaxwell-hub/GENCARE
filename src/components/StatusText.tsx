import { AlertCircle, CheckCircle2, Clock, MinusCircle } from 'lucide-react';

const STATUS_STYLE: Record<string, { text: string; icon: 'ok' | 'warn' | 'err' | 'neutral' }> = {
  confirmed: { text: 'text-[#159B78]', icon: 'ok' },
  completed: { text: 'text-[#159B78]', icon: 'ok' },
  paid: { text: 'text-[#159B78]', icon: 'ok' },
  signed: { text: 'text-[#159B78]', icon: 'ok' },
  clinician_reviewed: { text: 'text-[#159B78]', icon: 'ok' },
  accepted: { text: 'text-[#159B78]', icon: 'ok' },
  checked_in: { text: 'text-[#167D89]', icon: 'ok' },
  in_consultation: { text: 'text-[#167D89]', icon: 'ok' },
  scheduled: { text: 'text-[#102A43]', icon: 'neutral' },
  in_progress: { text: 'text-[#167D89]', icon: 'neutral' },
  waiting: { text: 'text-[#D97706]', icon: 'warn' },
  offered: { text: 'text-[#167D89]', icon: 'warn' },
  pending: { text: 'text-[#D97706]', icon: 'warn' },
  pending_review: { text: 'text-[#D97706]', icon: 'warn' },
  draft: { text: 'text-[#5B6B7C]', icon: 'neutral' },
  partial: { text: 'text-[#D97706]', icon: 'warn' },
  unpaid: { text: 'text-[#D97706]', icon: 'warn' },
  priority: { text: 'text-[#D97706]', icon: 'warn' },
  amended: { text: 'text-[#167D89]', icon: 'warn' },
  reschedule_requested: { text: 'text-[#D97706]', icon: 'warn' },
  rescheduled: { text: 'text-[#5B6B7C]', icon: 'neutral' },
  sent: { text: 'text-[#159B78]', icon: 'ok' },
  queued: { text: 'text-[#167D89]', icon: 'neutral' },
  failed: { text: 'text-[#DC2626]', icon: 'err' },
  not_configured: { text: 'text-[#D97706]', icon: 'warn' },
  cancelled: { text: 'text-[#DC2626]', icon: 'err' },
  no_show: { text: 'text-[#DC2626]', icon: 'err' },
  overdue: { text: 'text-[#DC2626]', icon: 'err' },
  refunded: { text: 'text-[#DC2626]', icon: 'err' },
  urgent_review: { text: 'text-[#DC2626]', icon: 'err' },
  routine: { text: 'text-[#5B6B7C]', icon: 'neutral' },
  expired: { text: 'text-[#5B6B7C]', icon: 'neutral' },
  removed: { text: 'text-[#5B6B7C]', icon: 'neutral' },
};

export function StatusText({ status, label }: { status: string; label: string }) {
  const cfg = STATUS_STYLE[status] || { text: 'text-[#5B6B7C]', icon: 'neutral' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.text}`}>
      {cfg.icon === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
      {cfg.icon === 'warn' && <Clock className="w-3.5 h-3.5 shrink-0" />}
      {cfg.icon === 'err' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
      {cfg.icon === 'neutral' && <MinusCircle className="w-3.5 h-3.5 shrink-0 opacity-70" />}
      <span>{label}</span>
    </span>
  );
}
