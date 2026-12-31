import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import {
  computeGatewayMonitorSummary,
  GATEWAY_PING_INTERVAL_SEC,
  GatewayPingSample,
} from '../utils/gatewayMonitor';

interface GatewayMonitorPanelProps {
  gatewayIp: string;
  wanIp: string;
  samples: GatewayPingSample[];
  autoMonitorEnabled: boolean;
  secondsUntilNextCheck: number;
  checking: boolean;
  simulatedOutage: boolean;
  onToggleAutoMonitor: () => void;
  onCheckNow: () => void;
  onToggleSimulateOutage: () => void;
}

export function GatewayMonitorPanel({
  gatewayIp,
  wanIp,
  samples,
  autoMonitorEnabled,
  secondsUntilNextCheck,
  checking,
  simulatedOutage,
  onToggleAutoMonitor,
  onCheckNow,
  onToggleSimulateOutage,
}: GatewayMonitorPanelProps) {
  const summary = computeGatewayMonitorSummary(samples);
  const isOffline = summary.status === 'offline';
  const isDegraded = summary.status === 'degraded';

  return (
    <section
      aria-labelledby="gateway-ping-monitor-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                isOffline
                  ? 'text-red-700 dark:text-red-400'
                  : isDegraded
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {isOffline ? (
                <WifiOff className="h-3.5 w-3.5" />
              ) : isDegraded ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{summary.statusLabel}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              البوابة <span className="font-mono ltr-inline">{gatewayIp}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              WAN <span className="font-mono ltr-inline">{wanIp}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {autoMonitorEnabled
                ? `الفحص التالي خلال ${secondsUntilNextCheck} ث`
                : 'المراقبة التلقائية متوقفة'}
            </span>
          </div>
          <h2
            id="gateway-ping-monitor-heading"
            className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            مراقبة استجابة البوابة (Gateway Ping) والواصل الخارجي كل دقيقة
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={autoMonitorEnabled}
            onClick={onToggleAutoMonitor}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              autoMonitorEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {autoMonitorEnabled ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>فحص آلي كل {GATEWAY_PING_INTERVAL_SEC} ث</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>تفعيل الفحص الآلي</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCheckNow}
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'جارٍ الفحص...' : 'فحص الآن'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSimulateOutage}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              simulatedOutage
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-300'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>{simulatedOutage ? 'إنهاء اختبار الانقطاع' : 'اختبار انقطاع WAN'}</span>
          </button>
        </div>
      </div>

      {/* Metrics + Last 12 Ping Readings Strip */}
      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
        <dl className="lg:col-span-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-[11px] text-slate-500 dark:text-slate-400">استجابة البوابة</dt>
            <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 ltr-inline text-right dark:text-slate-100">
              {summary.latestGatewayMs !== null ? `${summary.latestGatewayMs} ms` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500 dark:text-slate-400">استجابة WAN</dt>
            <dd
              className={`mt-1 font-mono text-lg font-bold tabular-nums ltr-inline text-right ${
                isOffline
                  ? 'text-red-700 dark:text-red-400'
                  : isDegraded
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {summary.latestWanRttMs !== null ? `${summary.latestWanRttMs} ms` : 'منقطع'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500 dark:text-slate-400">فقدان الحزم</dt>
            <dd
              className={`mt-1 font-mono text-lg font-bold tabular-nums ltr-inline text-right ${
                summary.packetLossPercent > 0
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {summary.packetLossPercent}%
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500 dark:text-slate-400">استقرار الجلسة</dt>
            <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 ltr-inline text-right dark:text-slate-100">
              {summary.uptimePercent}%
            </dd>
          </div>
        </dl>

        {/* Live 12-Probe Pulse Bar History */}
        <div className="lg:col-span-5">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>سجل آخر {samples.length} فحوصات (كل دقيقة)</span>
            <span className="font-mono ltr-inline">
              {summary.lastCheckedAt ? `آخر فحص ${summary.lastCheckedAt}` : 'جارٍ التهيئة...'}
            </span>
          </div>
          <div
            className="mt-2 flex h-10 items-end gap-1.5 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950/50"
            aria-label="سجل فحوصات استجابة البوابة"
          >
            {Array.from({ length: 12 }).map((_, idx) => {
              const offset = samples.length - 12 + idx;
              const sample = offset >= 0 ? samples[offset] : null;
              if (!sample) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="h-2 flex-1 rounded-xs bg-slate-200/70 dark:bg-slate-800"
                  />
                );
              }
              const barColor =
                sample.status === 'offline'
                  ? 'bg-red-600 dark:bg-red-500'
                  : sample.status === 'degraded'
                  ? 'bg-amber-500'
                  : 'bg-emerald-600 dark:bg-emerald-500';
              const heightPct =
                sample.status === 'offline'
                  ? 100
                  : Math.max(28, Math.min(100, Math.round(((sample.wanRttMs ?? 15) / 140) * 100)));

              return (
                <div
                  key={sample.id}
                  title={`${sample.timestamp} · البوابة: ${
                    sample.gatewayMs !== null ? `${sample.gatewayMs} ms` : 'غير متاح'
                  } · WAN: ${
                    sample.wanRttMs !== null ? `${sample.wanRttMs} ms` : 'منقطع'
                  }`}
                  className={`flex-1 rounded-xs transition-all ${barColor}`}
                  style={{ height: `${heightPct}%` }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
