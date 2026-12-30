import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  RefreshCw,
  Router,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import { NetworkState } from '../types/network';
import {
  computeRestartImpactSummary,
  getRestartProgressPercent,
  ROUTER_RESTART_STAGES,
  RouterRestartPhase,
} from '../utils/routerRestart';

interface RouterRestartModalProps {
  open: boolean;
  phase: RouterRestartPhase;
  activeStepIndex: number;
  lastRestartAt?: string;
  connectedCount?: number;
  state: NetworkState;
  onConfirm: () => void;
  onClose: () => void;
}

export function RouterRestartModal({
  open,
  phase,
  activeStepIndex,
  lastRestartAt,
  connectedCount,
  state,
  onConfirm,
  onClose,
}: RouterRestartModalProps) {
  const [copiedGateway, setCopiedGateway] = useState(false);

  if (!open) return null;

  const routerAdminUrl = `http://${state.gatewayIp}`;

  const handleCopyGateway = async () => {
    try {
      await navigator.clipboard.writeText(routerAdminUrl);
      setCopiedGateway(true);
      window.setTimeout(() => setCopiedGateway(false), 2000);
    } catch {
      setCopiedGateway(false);
    }
  };

  const summary = computeRestartImpactSummary(state, connectedCount);
  const completedSteps =
    phase === 'done'
      ? ROUTER_RESTART_STAGES.length
      : phase === 'running'
      ? activeStepIndex
      : 0;
  const progressPercent = getRestartProgressPercent(
    phase,
    completedSteps,
    ROUTER_RESTART_STAGES.length
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="router-restart-modal-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                phase === 'done'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
              }`}
            >
              {phase === 'done' ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <RefreshCw
                  className={`h-5 w-5 ${phase === 'running' ? 'animate-spin' : ''}`}
                />
              )}
            </div>
            <div>
              <h2
                id="router-restart-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {phase === 'confirm' && 'إعادة تشغيل الشبكة والراوتر'}
                {phase === 'running' && 'جارٍ إعادة تشغيل الشبكة...'}
                {phase === 'done' && 'تمت إعادة تشغيل الشبكة بنجاح'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono ltr-inline">{summary.routerModel}</span>
                <span className="mx-1.5" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono ltr-inline">{summary.gatewayIp}</span>
              </p>
            </div>
          </div>

          {phase !== 'running' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة إعادة تشغيل الشبكة"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="space-y-5 px-6 py-5">
          {phase === 'confirm' && (
            <>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                سيؤدي إعادة تشغيل الشبكة إلى فصل الأجهزة مؤقتاً لثوانٍ معدودة، تفريغ ذاكرة{' '}
                <span className="font-mono ltr-inline">DNS</span> و{' '}
                <span className="font-mono ltr-inline">ARP</span>، وتجديد اتصال النطاقات
                اللاسلكية مع الاحتفاظ الكامل بكلمة المرور وإعدادات الحماية والقوائم المحظورة.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <Wifi className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                    <span>اسم الشبكة والنطاقات</span>
                  </div>
                  <p className="mt-1 truncate font-mono text-xs font-semibold text-slate-900 ltr-inline text-right dark:text-slate-100">
                    {summary.ssid}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500 ltr-inline text-right dark:text-slate-400">
                    {summary.activeBandsLabel}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <Router className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>الأجهزة المتأثرة مؤقتاً</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <span className="font-mono tabular-nums">
                      {summary.connectedDevicesCount}
                    </span>{' '}
                    أجهزة متصلة
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {summary.blockedDevicesCount} جهاز سيبقى محظوراً
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>
                  {summary.firewallActive
                    ? 'قواعد جدار الحماية (SPI/IDS) وقائمة الحظر ستبقى مفعلة تلقائياً بعد التشغيل.'
                    : 'ستُحفظ جميع إعداداتك الحالية وسيُعاد تصفير عداد التشغيل المتواصل.'}
                </span>
              </div>

              <div className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <span className="leading-relaxed">
                  <strong>تنبيه:</strong> هذه إعادة تشغيل محاكاة داخل المتصفح؛ لإعادة تشغيل الراوتر الفعلي افتح لوحة التحكم على{' '}
                  <span className="font-mono font-semibold ltr-inline">{routerAdminUrl}</span>.
                </span>
                <button
                  type="button"
                  onClick={handleCopyGateway}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-amber-950 hover:bg-amber-100 transition-colors dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100 dark:hover:bg-amber-900/60"
                >
                  {copiedGateway ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ الرابط</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {(phase === 'running' || phase === 'done') && (
            <div className="space-y-4">
              {/* Progress Bar */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {phase === 'done'
                      ? 'اكتملت جميع مراحل إعادة التشغيل بنجاح'
                      : 'التقدم الحالي لعملية إعادة التشغيل'}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 ltr-inline dark:text-slate-100">
                    {progressPercent}%
                  </span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      phase === 'done'
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-blue-700 dark:bg-blue-500'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Stage Checklist */}
              <ol className="space-y-2.5">
                {ROUTER_RESTART_STAGES.map((stage, idx) => {
                  const isCompleted =
                    phase === 'done' || idx < activeStepIndex;
                  const isCurrent =
                    phase === 'running' && idx === activeStepIndex;

                  return (
                    <li
                      key={stage.id}
                      className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                        isCompleted
                          ? 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/25'
                          : isCurrent
                          ? 'border-blue-200 bg-blue-50/50 dark:border-blue-900/60 dark:bg-blue-950/30'
                          : 'border-slate-100 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/30'
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                        ) : isCurrent ? (
                          <Loader2 className="h-4 w-4 animate-spin text-blue-700 dark:text-blue-400" />
                        ) : (
                          <span className="block h-4 w-4 rounded-full border-2 border-slate-300 dark:border-slate-600" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold ${
                            isCompleted
                              ? 'text-emerald-950 dark:text-emerald-100'
                              : isCurrent
                              ? 'text-blue-950 dark:text-blue-100'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {stage.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {stage.detail}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {phase === 'done' && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-100">
                  تم استئناف بث الشبكة{' '}
                  <strong className="font-mono ltr-inline">{summary.ssid}</strong> وإعادة
                  ربط{' '}
                  <strong className="font-mono tabular-nums">
                    {summary.connectedDevicesCount}
                  </strong>{' '}
                  أجهزة موثوقة، وتم تصفير عداد التشغيل المتواصل
                  {lastRestartAt ? (
                    <>
                      {' '}
                      عند الساعة{' '}
                      <span className="font-mono font-semibold ltr-inline">
                        {lastRestartAt}
                      </span>
                    </>
                  ) : null}
                  .
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-950/40">
          {phase === 'confirm' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>تأكيد إعادة التشغيل الآن</span>
              </button>
            </>
          )}

          {phase === 'running' && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              يرجى الانتظار حتى اكتمال استعادة الاتصال...
            </p>
          )}

          {phase === 'done' && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              إغلاق والعودة للوحة
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
