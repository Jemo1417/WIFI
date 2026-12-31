import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  Check,
  Eye,
  EyeOff,
  Lock,
  Power,
  PowerOff,
  RefreshCw,
  Router,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  Wifi,
} from 'lucide-react';
import { ActiveView, NetworkState } from '../types/network';
import {
  computeDataUsageReport,
  computeSecurityPosture,
  NetworkSummary,
} from '../utils/networkLogic';
import { ScheduleEvaluation } from '../utils/scheduleLogic';
import { GatewayPingSample } from '../utils/gatewayMonitor';
import { GatewayMonitorPanel } from './GatewayMonitorPanel';

const ROUTER_IMAGE_SRC = '/src/assets/images/modern_wifi_router_1798664895882.jpg';

interface OverviewViewProps {
  state: NetworkState;
  summary: NetworkSummary;
  scheduleEval: ScheduleEvaluation;
  exemptOnlineCount: number;
  isSettingsLocked: boolean;
  onNavigate: (view: ActiveView) => void;
  onToggleWifiPower: () => void;
  onToggleHideNetwork: () => void;
  onRestartRouter: () => void;
  onShutdownRouter: () => void;
  onPowerOnRouter: () => void;
  onSimulateIncomingDevice: () => void;
  onResolvePending: (requestId: string, decision: 'allow' | 'block') => void;
  restarting: boolean;
  pingSamples: GatewayPingSample[];
  autoPingEnabled: boolean;
  secondsUntilNextPing: number;
  pingChecking: boolean;
  simulatedWanOutage: boolean;
  onToggleAutoPing: () => void;
  onCheckGatewayNow: () => void;
  onToggleSimulateWanOutage: () => void;
}

export function OverviewView({
  state,
  summary,
  scheduleEval,
  exemptOnlineCount,
  isSettingsLocked,
  onNavigate,
  onToggleWifiPower,
  onToggleHideNetwork,
  onRestartRouter,
  onShutdownRouter,
  onPowerOnRouter,
  onSimulateIncomingDevice,
  onResolvePending,
  restarting,
  pingSamples,
  autoPingEnabled,
  secondsUntilNextPing,
  pingChecking,
  simulatedWanOutage,
  onToggleAutoPing,
  onCheckGatewayNow,
  onToggleSimulateWanOutage,
}: OverviewViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dailyReport = computeDataUsageReport(state.devices, 'daily', 'all');
  const posture = computeSecurityPosture(state.wifi, state.security);
  const latestSpeed = state.speedHistory[0] ?? null;

  const topConsumers = dailyReport.deviceBreakdown.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Top 2-column balanced section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Router Identity & Quick Wi-Fi Control (8 cols) */}
        <section className="lg:col-span-8 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 items-center">
            <div className="sm:col-span-5">
              <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                {!imgFailed ? (
                  <img
                    src={ROUTER_IMAGE_SRC}
                    alt="جهاز الراوتر اللاسلكي مدار Wi-Fi 6E"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                    <Router className="h-10 w-10" />
                    <span className="text-xs font-medium">{state.routerModel}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-7 flex flex-col justify-between space-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono ltr-inline">{state.routerModel}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      !state.wifi.enabled
                        ? 'font-medium text-red-700 dark:text-red-400'
                        : scheduleEval.isPausedBySchedule
                        ? 'font-medium text-amber-700 dark:text-amber-400'
                        : 'font-medium text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {!state.wifi.enabled
                      ? 'البث اللاسلكي متوقف'
                      : scheduleEval.isPausedBySchedule && exemptOnlineCount > 0
                      ? `وضع النوم — ${exemptOnlineCount} أجهزة موثوقة وكاميرات تعمل`
                      : scheduleEval.isPausedBySchedule && scheduleEval.activeRule
                      ? `متوقف تلقائياً (${scheduleEval.activeRule.name})`
                      : 'البث اللاسلكي يعمل'}
                  </span>
                </div>

                <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  <span className="font-mono ltr-inline">{state.wifi.ssid}</span>
                </h1>

                <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                  <span
                    className={
                      state.wifi.hidden
                        ? 'font-medium text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }
                  >
                    {state.wifi.hidden ? 'الشبكة مخفية (Hide SSID)' : 'ظاهرة في قوائم البحث'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono ltr-inline">{state.wifi.security}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono ltr-inline">
                    {[
                      state.wifi.band5Enabled ? '5GHz' : null,
                      state.wifi.band24Enabled ? '2.4GHz' : null,
                    ]
                      .filter(Boolean)
                      .join(' / ') || 'لا يوجد نطاق'}
                  </span>
                </div>
              </div>

              {/* Quick Controls Row */}
              <div className="divide-y divide-slate-100 border-t border-slate-100 pt-3 dark:divide-slate-800 dark:border-slate-800">
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      تشغيل شبكة الواي فاي
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      إيقاف أو تشغيل البث اللاسلكي لجميع الأجهزة
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.wifi.enabled}
                    aria-label="تشغيل شبكة الواي فاي"
                    onClick={onToggleWifiPower}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      state.wifi.enabled
                        ? 'bg-blue-700 dark:bg-blue-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                        state.wifi.enabled ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      إخفاء اسم الشبكة
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      منع ظهور الشبكة في الأجهزة المجاورة
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.wifi.hidden}
                    aria-label="إخفاء اسم الشبكة"
                    onClick={onToggleHideNetwork}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      state.wifi.hidden
                        ? 'bg-amber-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                        state.wifi.hidden ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {!state.wifi.enabled && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50/75 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200">
                  <PowerOff className="h-4 w-4 shrink-0 text-red-700 dark:text-red-400" />
                  <span>النظام في وضع الإيقاف الكامل — البث اللاسلكي وجميع الأجهزة متوقفة.</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => onNavigate('wifi')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>الإعدادات والـ IP</span>
                </button>
                <button
                  type="button"
                  onClick={onRestartRouter}
                  disabled={restarting}
                  aria-label="إعادة تشغيل الشبكة والراوتر"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {isSettingsLocked ? (
                    <Lock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <RefreshCw className={`h-3.5 w-3.5 ${restarting ? 'animate-spin' : ''}`} />
                  )}
                  <span>
                    {restarting
                      ? 'جارٍ التنفيذ...'
                      : isSettingsLocked
                      ? 'إعادة تشغيل (مقفل)'
                      : 'إعادة تشغيل الشبكة'}
                  </span>
                </button>
                {state.wifi.enabled ? (
                  <button
                    type="button"
                    onClick={onShutdownRouter}
                    disabled={restarting}
                    aria-label="إيقاف جهاز الواي فاي بالكامل"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 transition-colors whitespace-nowrap dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50"
                  >
                    <PowerOff className="h-3.5 w-3.5" />
                    <span>{isSettingsLocked ? 'إيقاف الجهاز (مقفل)' : 'إيقاف الجهاز بالكامل'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onPowerOnRouter}
                    disabled={restarting}
                    aria-label="تشغيل جهاز الواي فاي بالكامل"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{isSettingsLocked ? 'تشغيل الجهاز (مقفل)' : 'تشغيل الجهاز بالكامل'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Security & New Device Access Guard Card (4 cols) */}
        <section className="lg:col-span-4 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                حارس الأمان والاتصال
              </h2>
              <span className="font-mono text-xs font-medium text-slate-600 tabular-nums dark:text-slate-400">
                {posture.passedCount}/{posture.totalCount}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              {posture.passedCount >= 5 ? (
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0" />
              )}
              <span>{posture.levelLabel}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isSettingsLocked
                    ? 'font-medium text-amber-700 dark:text-amber-400'
                    : 'text-slate-600 dark:text-slate-400'
                }
              >
                {isSettingsLocked ? 'مقفلة برمز PIN' : 'القفل مفتوح'}
              </span>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              {state.pendingRequests.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                      طلبات اتصال بانتظار موافقتك ({state.pendingRequests.length})
                    </p>
                  </div>
                  {state.pendingRequests.slice(0, 2).map((req) => (
                    <div
                      key={req.id}
                      className="border-t border-slate-100 pt-2.5 first:border-t-0 first:pt-0 dark:border-slate-800"
                    >
                      <p className="text-sm font-medium text-slate-900 truncate dark:text-slate-100">
                        {req.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono ltr-inline">{req.mac}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono ltr-inline">{req.band}</span>
                      </p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onResolvePending(req.id, 'allow')}
                          disabled={isSettingsLocked}
                          aria-label={`السماح لجهاز ${req.name}`}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors dark:bg-emerald-600 dark:hover:bg-emerald-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>السماح</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolvePending(req.id, 'block')}
                          disabled={isSettingsLocked}
                          aria-label={`حظر جهاز ${req.name}`}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/40"
                        >
                          <ShieldBan className="h-3.5 w-3.5" />
                          <span>حظر</span>
                        </button>
                      </div>
                    </div>
                  ))}
                  {isSettingsLocked && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      افتح قفل رمز PIN من مركز الحماية للموافقة أو الحظر.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5 py-2">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    لا توجد محاولات اتصال مجهولة حالياً
                  </p>
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    سيصلك إشعار فوري عند محاولة أي جهاز جديد الاتصال بالشبكة لتقرر السماح أو الحظر.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onSimulateIncomingDevice}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>محاكاة جهاز جديد</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('security')}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap dark:text-blue-400 dark:hover:bg-blue-950/50"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>مركز الحماية</span>
            </button>
          </div>
        </section>
      </div>

      {/* Full-width 4-column KPI Strip */}
      <section
        aria-label="ملخص مؤشرات الشبكة"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            الأجهزة المتصلة الآن
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {summary.connectedCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {scheduleEval.isPausedBySchedule && exemptOnlineCount > 0
              ? `${exemptOnlineCount} مستثنى ليلاً · ${summary.blockedCount} محظور`
              : `من أصل ${summary.totalDevices} جهاز · ${summary.blockedCount} محظور`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            آخر قياس لسرعة التحميل
          </p>
          <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">
            <span className="font-mono tabular-nums ltr-inline">
              {latestSpeed ? `${latestSpeed.downloadMbps}` : '—'}{' '}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">Mbps</span>
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {latestSpeed ? (
              <>
                الرفع{' '}
                <span className="font-mono tabular-nums ltr-inline">
                  {latestSpeed.uploadMbps} Mbps
                </span>{' '}
                <span aria-hidden="true">·</span>{' '}
                <span className="font-mono tabular-nums ltr-inline">
                  Ping {latestSpeed.pingMs} ms
                </span>
              </>
            ) : (
              'لم يتم إجراء اختبار بعد'
            )}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            استهلاك البيانات اليوم
          </p>
          <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">
            <span className="font-mono tabular-nums ltr-inline">
              {dailyReport.totalGb.toFixed(1)}{' '}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">GB</span>
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            تحميل{' '}
            <span className="font-mono tabular-nums ltr-inline">
              {dailyReport.totalDownloadGb.toFixed(1)} GB
            </span>{' '}
            <span aria-hidden="true">·</span> رفع{' '}
            <span className="font-mono tabular-nums ltr-inline">
              {dailyReport.totalUploadGb.toFixed(1)} GB
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            حركة الشبكة الحالية
          </p>
          <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">
            <span className="font-mono tabular-nums ltr-inline">
              {summary.activeDownloadMbps}{' '}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400">Mbps</span>
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            استغلال الخط{' '}
            <span className="font-mono tabular-nums ltr-inline">
              {summary.utilizationPercent}%
            </span>{' '}
            <span aria-hidden="true">·</span> الرفع{' '}
            <span className="font-mono tabular-nums ltr-inline">
              {summary.activeUploadMbps} Mbps
            </span>
          </p>
        </div>
      </section>

      {/* Automated 60-Second Gateway Ping & WAN Monitor */}
      <GatewayMonitorPanel
        gatewayIp={state.gatewayIp}
        wanIp={state.wanIp}
        samples={pingSamples}
        autoMonitorEnabled={autoPingEnabled}
        secondsUntilNextCheck={secondsUntilNextPing}
        checking={pingChecking}
        simulatedOutage={simulatedWanOutage}
        onToggleAutoMonitor={onToggleAutoPing}
        onCheckNow={onCheckGatewayNow}
        onToggleSimulateOutage={onToggleSimulateWanOutage}
      />

      {/* Bottom 2-column operational strip */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Top Data Consumers Today */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                أكثر الأجهزة استهلاكاً للبيانات اليوم
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                توزيع استهلاك البيانات وحركة النقل الفورية حسب الجهاز
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('usage')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap dark:text-blue-400 dark:hover:text-blue-300"
            >
              التقارير الكاملة
            </button>
          </div>

          <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {topConsumers.map((row) => (
              <div
                key={row.device.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {row.device.name}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                      {row.totalGb.toFixed(2)} GB
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-blue-700 dark:bg-blue-500"
                      style={{ width: `${Math.max(4, row.sharePercent)}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono ltr-inline">{row.device.ip}</span>
                    <span className="flex items-center gap-3 font-mono tabular-nums ltr-inline">
                      <span className="inline-flex items-center gap-0.5">
                        <ArrowDown className="h-3 w-3 text-blue-700 dark:text-blue-400" />
                        {row.device.status === 'connected' ? row.device.downloadMbps : 0} Mbps
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <ArrowUp className="h-3 w-3 text-slate-400" />
                        {row.device.status === 'connected' ? row.device.uploadMbps : 0} Mbps
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Router Details & Network Map */}
        <section className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              تفاصيل البوابة والشبكة
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              معلومات الاتصال الرئيسية وحالة البث اللاسلكي
            </p>

            <dl className="mt-5 divide-y divide-slate-100 text-sm dark:divide-slate-800">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">عنوان البوابة (Gateway)</dt>
                <dd className="font-mono text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                  {state.gatewayIp}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">العنوان الخارجي (WAN IP)</dt>
                <dd className="font-mono text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                  {state.wanIp}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">رؤية الشبكة</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                  {state.wifi.hidden ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                      <span>مخفية</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>ظاهرة</span>
                    </>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">شبكة الضيوف</dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  {state.wifi.guestEnabled ? (
                    <span className="font-mono ltr-inline">{state.wifi.guestSsid}</span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">معطلة</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">جدولة ساعات النوم</dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  <button
                    type="button"
                    onClick={() => onNavigate('schedule')}
                    className="font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    {scheduleEval.isPausedBySchedule
                      ? exemptOnlineCount > 0
                        ? `نوم مع استثناء (${exemptOnlineCount})`
                        : 'إيقاف مجدول سارٍ الآن'
                      : `${scheduleEval.activeRulesCount} جدول نشط`}
                  </button>
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">مدة التشغيل المتواصل</dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  <span className="font-mono tabular-nums">{Math.floor(state.uptimeHours / 24)}</span>{' '}
                  أيام <span aria-hidden="true">·</span>{' '}
                  <span className="font-mono tabular-nums">{state.uptimeHours % 24}</span> ساعة
                  {state.lastRestartAt && (
                    <span className="mr-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                      (أُعيدت{' '}
                      <span className="font-mono ltr-inline">{state.lastRestartAt}</span>)
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('speed')}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>قياس سرعة الإنترنت</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('devices')}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <span>إدارة الأجهزة</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
