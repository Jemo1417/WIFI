import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Gauge,
  Play,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { SpeedTestResult, WifiConfig } from '../types/network';
import { classifySpeedQuality } from '../utils/networkLogic';
import { runLiveSpeedTest, SpeedTestProgress } from '../utils/speedTestEngine';

interface SpeedTestViewProps {
  wifi: WifiConfig;
  activeLoadMbps: number;
  history: SpeedTestResult[];
  onRecordResult: (result: SpeedTestResult) => void;
  onClearHistory: () => void;
}

const INITIAL_PROGRESS: SpeedTestProgress = {
  phase: 'idle',
  currentMbps: 0,
  downloadMbps: 0,
  uploadMbps: 0,
  pingMs: 0,
  jitterMs: 0,
  progressPercent: 0,
  samples: [],
};

const PHASE_LABELS: Record<SpeedTestProgress['phase'], string> = {
  idle: 'جاهز لقياس السرعة',
  ping: 'قياس زمن الاستجابة (Ping)...',
  download: 'قياس سرعة التحميل (Download)...',
  upload: 'قياس سرعة الرفع (Upload)...',
  complete: 'اكتمل الاختبار',
};

export function SpeedTestView({
  wifi,
  activeLoadMbps,
  history,
  onRecordResult,
  onClearHistory,
}: SpeedTestViewProps) {
  const [progress, setProgress] = useState<SpeedTestProgress>(INITIAL_PROGRESS);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const latest = history[0] ?? null;
  const displayDownload =
    progress.phase === 'idle' && latest ? latest.downloadMbps : progress.downloadMbps;
  const displayUpload =
    progress.phase === 'idle' && latest ? latest.uploadMbps : progress.uploadMbps;
  const displayPing =
    progress.phase === 'idle' && latest ? latest.pingMs : progress.pingMs;
  const displayJitter =
    progress.phase === 'idle' && latest ? latest.jitterMs : progress.jitterMs;

  const gaugeValue =
    progress.phase === 'idle' && latest ? latest.downloadMbps : progress.currentMbps;

  const maxGauge = Math.max(300, wifi.maxPlanMbps);
  const normalizedArc = Math.min(1, Math.max(0, gaugeValue / maxGauge));
  const arcLength = Math.PI * 110;
  const dashOffset = arcLength * (1 - normalizedArc);

  const verdict =
    displayDownload > 0 ? classifySpeedQuality(displayDownload, displayPing || 15) : null;

  const handleStartTest = async () => {
    if (!wifi.enabled) return;
    if (running) {
      abortRef.current?.abort();
      setRunning(false);
      setProgress(INITIAL_PROGRESS);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);

    try {
      const result = await runLiveSpeedTest({
        maxPlanMbps: wifi.maxPlanMbps,
        band5Enabled: wifi.band5Enabled,
        activeLoadMbps,
        signal: controller.signal,
        onProgress: (next) => setProgress(next),
      });
      onRecordResult(result);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setProgress(INITIAL_PROGRESS);
      }
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Speedometer Primary Card (7 cols) */}
        <section className="lg:col-span-7 flex flex-col items-center justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex w-full items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                اختبار سرعة الإنترنت
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                قياس مباشر لسرعة التحميل والرفع وزمن الاستجابة عبر الشبكة الحالية
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 ltr-inline dark:text-slate-400">
              {wifi.band5Enabled ? '5GHz Wi-Fi 6' : '2.4GHz Wi-Fi'}
            </span>
          </div>

          {/* Semicircular SVG Gauge */}
          <div className="my-6 flex flex-col items-center">
            <div className="relative w-72 max-w-full" data-testid="speed-gauge">
              <svg viewBox="0 0 260 155" className="w-full overflow-visible">
                {/* Track */}
                <path
                  d="M 20 135 A 110 110 0 0 1 240 135"
                  fill="none"
                  strokeWidth="16"
                  strokeLinecap="round"
                  className="stroke-slate-200 dark:stroke-slate-800"
                />
                {/* Active Value Arc */}
                <path
                  d="M 20 135 A 110 110 0 0 1 240 135"
                  fill="none"
                  stroke={progress.phase === 'upload' ? '#0D9488' : '#2563EB'}
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={arcLength}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-150 ease-out"
                />
                {/* Scale Ticks */}
                <text x="16" y="152" className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]">
                  0
                </text>
                <text
                  x="130"
                  y="14"
                  textAnchor="middle"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
                >
                  {Math.round(maxGauge / 2)}
                </text>
                <text
                  x="244"
                  y="152"
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
                >
                  {maxGauge}
                </text>
              </svg>

              <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-col items-center">
                <span className="font-mono text-4xl font-bold tracking-tight text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                  {gaugeValue.toFixed(1)}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Mbps</span>
              </div>
            </div>

            <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-400" aria-live="polite">
              {!wifi.enabled ? 'قم بتشغيل الواي فاي أولاً لإجراء الاختبار' : PHASE_LABELS[progress.phase]}
            </p>

            {running && (
              <div className="mt-3 h-1.5 w-56 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-blue-700 transition-[width] duration-150 dark:bg-blue-500"
                  style={{ width: `${progress.progressPercent}%` }}
                />
              </div>
            )}
          </div>

          <div className="flex w-full flex-col items-center gap-5">
            <button
              type="button"
              onClick={handleStartTest}
              disabled={!wifi.enabled}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-7 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 whitespace-nowrap ${
                running
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              {running ? (
                <>
                  <Square className="h-4 w-4" />
                  <span>إيقاف الاختبار</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>بدء اختبار السرعة</span>
                </>
              )}
            </button>

            <div className="grid w-full grid-cols-3 divide-x divide-x-reverse divide-slate-100 border-t border-slate-100 pt-4 text-center dark:divide-slate-800 dark:border-slate-800">
              <div className="px-2">
                <p className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <ArrowDown className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                  <span>التحميل</span>
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                  {displayDownload > 0 ? displayDownload.toFixed(1) : '—'}{' '}
                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">Mbps</span>
                </p>
              </div>
              <div className="px-2">
                <p className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <ArrowUp className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  <span>الرفع</span>
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                  {displayUpload > 0 ? displayUpload.toFixed(1) : '—'}{' '}
                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">Mbps</span>
                </p>
              </div>
              <div className="px-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">الاستجابة (Ping)</p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                  {displayPing > 0 ? displayPing : '—'}{' '}
                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">ms</span>
                </p>
                {displayJitter > 0 && (
                  <p className="font-mono text-[11px] text-slate-400 tabular-nums ltr-inline dark:text-slate-500">
                    Jitter {displayJitter} ms
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Quality Assessment Panel (5 cols) */}
        <section className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                تقييم جودة الاتصال
              </h2>
              <Gauge className="h-4 w-4 text-slate-400" />
            </div>

            {verdict ? (
              <div className="mt-4 space-y-5">
                <div>
                  <p
                    className={`text-lg font-semibold ${
                      verdict.tier === 'excellent'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : verdict.tier === 'good'
                        ? 'text-blue-700 dark:text-blue-400'
                        : verdict.tier === 'fair'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {verdict.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {verdict.description}
                  </p>
                </div>

                <div className="divide-y divide-slate-100 border-t border-slate-100 text-sm dark:divide-slate-800 dark:border-slate-800">
                  {(
                    [
                      { label: 'البث بدقة 4K Ultra HD', ok: verdict.streaming4k },
                      { label: 'الألعاب الأونلاين التنافسية', ok: verdict.onlineGaming },
                      { label: 'اجتماعات ومكالمات الفيديو HD', ok: verdict.videoCalls },
                    ] as const
                  ).map((item) => (
                    <div key={item.label} className="flex items-center justify-between py-3">
                      <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          item.ok
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {item.ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                        <span>{item.ok ? 'ممتاز' : 'محدود'}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                اضغط على «بدء اختبار السرعة» للحصول على تحليل شامل لأداء خط الإنترنت.
              </p>
            )}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500 space-y-1.5 dark:border-slate-800 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <span>سرعة الاشتراك القصوى</span>
              <span className="font-mono text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                {wifi.maxPlanMbps} Mbps
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>الحمل النشط للأجهزة الأخرى</span>
              <span className="font-mono text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                {activeLoadMbps} Mbps
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>خادم القياس</span>
              <span className="text-slate-900 dark:text-slate-100">خادم الرياض — الألياف</span>
            </div>
          </div>
        </section>
      </div>

      {/* History Table */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            سجل اختبارات السرعة
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-700 transition-colors dark:text-slate-400 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>مسح السجل</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            لا توجد اختبارات مسجلة حتى الآن. ابدأ أول اختبار لمعرفة سرعة الاتصال الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="py-3 pr-6 pl-3 font-medium">الوقت</th>
                  <th className="px-3 py-3 font-medium">التحميل</th>
                  <th className="px-3 py-3 font-medium">الرفع</th>
                  <th className="px-3 py-3 font-medium">Ping / Jitter</th>
                  <th className="px-3 py-3 font-medium">النطاق</th>
                  <th className="py-3 pr-3 pl-6 font-medium">الخادم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 pr-6 pl-3 text-xs text-slate-700 whitespace-nowrap dark:text-slate-300">
                      {item.timestamp}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs font-semibold text-blue-700 tabular-nums ltr-inline text-right dark:text-blue-400">
                      {item.downloadMbps.toFixed(1)} Mbps
                    </td>
                    <td className="px-3 py-3 font-mono text-xs font-medium text-slate-800 tabular-nums ltr-inline text-right dark:text-slate-200">
                      {item.uploadMbps.toFixed(1)} Mbps
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-600 tabular-nums ltr-inline text-right dark:text-slate-400">
                      {item.pingMs} ms / {item.jitterMs} ms
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-600 ltr-inline text-right dark:text-slate-400">
                      {item.connectionType}
                    </td>
                    <td className="py-3 pr-3 pl-6 text-xs text-slate-600 whitespace-nowrap dark:text-slate-400">
                      {item.serverName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
