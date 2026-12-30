import React from 'react';
import { BellRing, Check, ShieldAlert, ShieldBan, X } from 'lucide-react';

export interface ActiveNotification {
  id: string;
  title: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  requestId?: string;
}

interface InstantAlertBannerProps {
  notification: ActiveNotification | null;
  onDismiss: () => void;
  onApproveRequest?: (requestId: string) => void;
  onBlockRequest?: (requestId: string) => void;
}

export function InstantAlertBanner({
  notification,
  onDismiss,
  onApproveRequest,
  onBlockRequest,
}: InstantAlertBannerProps) {
  if (!notification) return null;

  const isCritical = notification.severity === 'critical';
  const isWarning = notification.severity === 'warning';

  const containerStyle = isCritical
    ? 'border-red-200 bg-red-50 text-red-950 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-100'
    : isWarning
    ? 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100'
    : 'border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100';

  const iconColor = isCritical
    ? 'text-red-700 dark:text-red-400'
    : isWarning
    ? 'text-amber-700 dark:text-amber-400'
    : 'text-blue-700 dark:text-blue-400';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-6 flex flex-col gap-3 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${containerStyle}`}
    >
      <div className="flex items-start justify-between gap-3 sm:justify-start">
        <div className="flex items-start gap-3 min-w-0">
          <div className={`mt-0.5 shrink-0 ${iconColor}`}>
            {isCritical ? (
              <ShieldAlert className="h-5 w-5" />
            ) : isWarning ? (
              <BellRing className="h-5 w-5" />
            ) : (
              <Check className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{notification.title}</p>
            <p className="mt-0.5 text-xs opacity-80">{notification.detail}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إغلاق الإشعار"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-black/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 transition-colors sm:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center justify-end gap-2 shrink-0">
        {notification.requestId && onApproveRequest && onBlockRequest && (
          <>
            <button
              type="button"
              onClick={() => onApproveRequest(notification.requestId!)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" />
              <span>السماح</span>
            </button>
            <button
              type="button"
              onClick={() => onBlockRequest(notification.requestId!)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 transition-colors whitespace-nowrap"
            >
              <ShieldBan className="h-3.5 w-3.5" />
              <span>حظر فوري</span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إغلاق الإشعار"
          className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-black/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 transition-colors sm:inline-flex"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
