import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw, Wifi } from 'lucide-react';
import { GatewayPingSample } from '../utils/gatewayMonitor';

interface WanOutageAlertBarProps {
  latestSample: GatewayPingSample | null;
  gatewayIp: string;
  wanIp: string;
  checking: boolean;
  simulatedOutage: boolean;
  onRetryNow: () => void;
  onRestoreSimulatedWan: () => void;
  onRestartRouter: () => void;
}

export function WanOutageAlertBar({
  latestSample,
  gatewayIp,
  wanIp,
  checking,
  simulatedOutage,
  onRetryNow,
  onRestoreSimulatedWan,
  onRestartRouter,
}: WanOutageAlertBarProps) {
  if (!latestSample || latestSample.status !== 'offline') {
    return null;
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mb-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3.5 text-red-950 shadow-xs dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-100"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-300">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-red-900 dark:text-red-100">
              <span>تنبيه فوري: انقطاع اتصال الواصل الخارجي (WAN)</span>
              <span aria-hidden="true" className="text-red-400">
                ·
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-red-700 ltr-inline dark:text-red-300">
                100% فقدان حزم
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-red-900/85 dark:text-red-200/90">
              {latestSample.reason}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              البوابة:{' '}
              <span className="font-mono font-semibold ltr-inline">{gatewayIp}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              WAN:{' '}
              <span className="font-mono font-semibold ltr-inline">{wanIp}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              آخر فحص:{' '}
              <span className="font-mono ltr-inline">{latestSample.timestamp}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {simulatedOutage ? (
            <button
              type="button"
              onClick={onRestoreSimulatedWan}
              disabled={checking}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>استعادة اتصال WAN</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRetryNow}
              disabled={checking}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 transition-colors whitespace-nowrap dark:bg-red-600 dark:hover:bg-red-500"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'جارٍ الفحص...' : 'إعادة الفحص الآن'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRestartRouter}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-100/70 transition-colors whitespace-nowrap dark:border-red-800 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900/60"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>إعادة تشغيل الشبكة</span>
          </button>
        </div>
      </div>
    </div>
  );
}
