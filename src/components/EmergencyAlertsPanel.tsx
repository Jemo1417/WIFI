import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Mail,
  MessageSquare,
  Send,
  Siren,
  Trash2,
} from 'lucide-react';
import {
  EmergencyAlertConfig,
  EmergencyAlertDispatch,
  EmergencyAlertTrigger,
} from '../types/network';
import {
  normalizeEmergencyAlertConfig,
  validateEmergencyAlertConfig,
} from '../utils/emergencyAlerts';

interface EmergencyAlertsPanelProps {
  config?: EmergencyAlertConfig;
  dispatchLog: EmergencyAlertDispatch[];
  isLocked: boolean;
  onSaveConfig: (next: EmergencyAlertConfig) => void;
  onSendTestAlert: (config: EmergencyAlertConfig) => void;
  onClearLog: () => void;
}

const TRIGGER_LABELS: Record<EmergencyAlertTrigger, string> = {
  pin_bruteforce: 'تخمين متكرر لرمز PIN',
  network_intrusion: 'محاولة اختراق/تسلل للشبكة',
  mac_spoofing: 'انتحال عنوان MAC Spoofing',
  test: 'تنبيه طوارئ تجريبي',
};

export function EmergencyAlertsPanel({
  config,
  dispatchLog,
  isLocked,
  onSaveConfig,
  onSendTestAlert,
  onClearLog,
}: EmergencyAlertsPanelProps) {
  const [draft, setDraft] = useState<EmergencyAlertConfig>(() =>
    normalizeEmergencyAlertConfig(config)
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [errors, setErrors] = useState<{
    channels?: string;
    emailAddress?: string;
    phoneNumber?: string;
  }>({});

  useEffect(() => {
    setDraft(normalizeEmergencyAlertConfig(config));
  }, [config]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    const validation = validateEmergencyAlertConfig(draft);
    setErrors(validation.errors);
    if (!validation.valid) return;

    onSaveConfig({
      ...draft,
      emailAddress: draft.emailAddress.trim(),
      phoneNumber: draft.phoneNumber.trim(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const handleTest = () => {
    const validation = validateEmergencyAlertConfig({ ...draft, enabled: true });
    setErrors(validation.errors);
    if (!validation.valid) return;
    onSendTestAlert({
      ...draft,
      enabled: true,
      emailAddress: draft.emailAddress.trim(),
      phoneNumber: draft.phoneNumber.trim(),
    });
  };

  return (
    <section
      aria-labelledby="emergency-alerts-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-400 font-medium">
            <Siren className="h-3.5 w-3.5" />
            <span>نظام الإنذار المبكر للطوارئ (Email & SMS)</span>
          </div>
          <h2
            id="emergency-alerts-heading"
            className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            تنبيهات الطوارئ الفورية عبر البريد الإلكتروني والرسائل النصية
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            يُطلق إنذاراً فورياً عند رصد 3 محاولات خاطئة لرمز PIN أو اختراق الشبكة أو انتحال عنوان MAC
          </p>
        </div>

        <button
          type="button"
          role="switch"
          disabled={isLocked}
          aria-checked={draft.enabled}
          aria-label="تفعيل نظام تنبيهات الطوارئ الفورية"
          onClick={() => {
            const nextDraft = { ...draft, enabled: !draft.enabled };
            setDraft(nextDraft);
            if (!nextDraft.enabled) {
              setErrors({});
              onSaveConfig(nextDraft);
            }
          }}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
            draft.enabled
              ? 'bg-red-600 dark:bg-red-500'
              : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
              draft.enabled ? '-translate-x-6' : '-translate-x-1'
            }`}
          />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Channels Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Email Channel */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  تنبيه البريد الإلكتروني (Email)
                </span>
              </div>
              <button
                type="button"
                role="switch"
                disabled={isLocked || !draft.enabled}
                aria-checked={draft.emailEnabled}
                aria-label="تفعيل تنبيهات البريد الإلكتروني"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, emailEnabled: !prev.emailEnabled }))
                }
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                  draft.emailEnabled
                    ? 'bg-blue-700 dark:bg-blue-600'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    draft.emailEnabled ? '-translate-x-5' : '-translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div>
              <label
                htmlFor="emergency-email-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                البريد الإلكتروني للطوارئ
              </label>
              <input
                id="emergency-email-input"
                type="email"
                dir="ltr"
                disabled={isLocked || !draft.enabled || !draft.emailEnabled}
                value={draft.emailAddress}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, emailAddress: e.target.value }));
                  if (errors.emailAddress) {
                    setErrors((prev) => ({ ...prev, emailAddress: undefined }));
                  }
                }}
                placeholder="name@example.com"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 text-right focus:border-blue-700 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {errors.emailAddress && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                  {errors.emailAddress}
                </p>
              )}
            </div>
          </div>

          {/* SMS Channel */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  الرسائل النصية (SMS)
                </span>
              </div>
              <button
                type="button"
                role="switch"
                disabled={isLocked || !draft.enabled}
                aria-checked={draft.smsEnabled}
                aria-label="تفعيل تنبيهات الرسائل النصية SMS"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, smsEnabled: !prev.smsEnabled }))
                }
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                  draft.smsEnabled
                    ? 'bg-emerald-700 dark:bg-emerald-600'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    draft.smsEnabled ? '-translate-x-5' : '-translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div>
              <label
                htmlFor="emergency-sms-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                رقم الجوال للطوارئ (مع رمز الدولة)
              </label>
              <input
                id="emergency-sms-input"
                type="tel"
                dir="ltr"
                disabled={isLocked || !draft.enabled || !draft.smsEnabled}
                value={draft.phoneNumber}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, phoneNumber: e.target.value }));
                  if (errors.phoneNumber) {
                    setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
                  }
                }}
                placeholder="+966501234567"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 text-right focus:border-blue-700 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {errors.phoneNumber && (
                <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                  {errors.phoneNumber}
                </p>
              )}
            </div>
          </div>
        </div>

        {errors.channels && (
          <p className="text-xs font-medium text-red-700 dark:text-red-400">
            {errors.channels}
          </p>
        )}

        {/* Trigger conditions */}
        <div className="rounded-lg border border-slate-200 p-4 space-y-2.5 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            أحداث الطوارئ التي تُطلق التنبيه الفوري تلقائياً:
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                disabled={isLocked || !draft.enabled}
                checked={draft.triggerOnPinBruteforce}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    triggerOnPinBruteforce: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-red-600 rounded"
              />
              <span>تخمين رمز PIN (3 محاولات)</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                disabled={isLocked || !draft.enabled}
                checked={draft.triggerOnNetworkIntrusion}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    triggerOnNetworkIntrusion: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-red-600 rounded"
              />
              <span>اختراق أو تسلل جهاز غريب</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                disabled={isLocked || !draft.enabled}
                checked={draft.triggerOnMacSpoofing}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    triggerOnMacSpoofing: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-red-600 rounded"
              />
              <span>انتحال عنوان MAC Spoofing</span>
            </label>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={isLocked}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>حفظ إعدادات تنبيهات الطوارئ</span>
            </button>

            <button
              type="button"
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>إرسال تنبيه طوارئ تجريبي</span>
            </button>
          </div>

          {savedNotice && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              تم حفظ قنوات الطوارئ بنجاح.
            </span>
          )}
        </div>
      </form>

      {/* Emergency Dispatch Log */}
      <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            سجل إرسال تنبيهات الطوارئ الفورية ({dispatchLog.length})
          </h3>
          {dispatchLog.length > 0 && (
            <button
              type="button"
              disabled={isLocked}
              onClick={onClearLog}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-700 disabled:opacity-40 dark:text-slate-400 dark:hover:text-red-400"
            >
              <Trash2 className="h-3 w-3" />
              <span>مسح السجل</span>
            </button>
          )}
        </div>

        {dispatchLog.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            لم يتم إرسال أي تنبيه طوارئ بعد. جرّب «إرسال تنبيه طوارئ تجريبي» أو أدخل 3 رموز PIN خاطئة لمشاهدة الإرسال التلقائي الفوري.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {dispatchLog.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-red-200/70 bg-red-50/40 p-3 dark:border-red-900/50 dark:bg-red-950/20"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-red-800 dark:text-red-300">
                    {TRIGGER_LABELS[entry.trigger]}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {entry.timestamp} · تم التوجيه إلى{' '}
                    <span className="font-mono ltr-inline">{entry.recipients.join(' ، ')}</span>
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line line-clamp-2">
                  {entry.message}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {entry.mailtoHref && (
                    <a
                      href={entry.mailtoHref}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Mail className="h-3 w-3 text-blue-700 dark:text-blue-400" />
                      <span>فتح في البريد الآن</span>
                      <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                    </a>
                  )}
                  {entry.smsHref && (
                    <a
                      href={entry.smsHref}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <MessageSquare className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
                      <span>إرسال SMS من جهازك</span>
                      <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
