import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Lock,
  Radio,
  RefreshCw,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { BandKey, WifiConfig } from '../types/network';
import { AppTheme } from '../utils/storage';
import {
  analyzeWirelessChannels,
  ChannelScanEntry,
} from '../utils/channelAnalyzer';

interface ChannelAnalyzerPanelProps {
  wifi: WifiConfig;
  theme: AppTheme;
  isLocked: boolean;
  onApplyChannel: (band: BandKey, channel: string) => void;
}

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return 'الآن';
  }
}

function ChannelTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: ChannelScanEntry }>;
}) {
  const ch = payload?.[0]?.payload;
  if (!active || !ch) return null;

  const statusLabel =
    ch.status === 'optimal'
      ? 'مثالية (ازدحام منخفض)'
      : ch.status === 'moderate'
      ? 'متوسطة الازدحام'
      : 'مزدحمة جداً';

  return (
    <div
      dir="rtl"
      className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {ch.label} ({ch.band})
        </span>
        <span className="font-mono text-[11px] text-slate-500 ltr-inline dark:text-slate-400">
          {ch.frequencyMhz} MHz
        </span>
      </div>
      <div className="mt-2 space-y-1 border-t border-slate-100 pt-1.5 dark:border-slate-800">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">مستوى الازدحام</span>
          <span className="font-mono font-bold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
            {ch.congestionPercent}%
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">الشبكات المجاورة</span>
          <span className="font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-200">
            {ch.neighborNetworks} شبكات
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">أرضية الضوضاء</span>
          <span className="font-mono text-slate-700 tabular-nums ltr-inline dark:text-slate-300">
            {ch.noiseFloorDbm} dBm
          </span>
        </div>
        <p className="pt-1 text-[11px] font-medium text-blue-700 dark:text-blue-400">
          {statusLabel}
          {!ch.nonOverlapping ? ' · متداخلة مع قنوات مجاورة' : ''}
        </p>
      </div>
    </div>
  );
}

export function ChannelAnalyzerPanel({
  wifi,
  theme,
  isLocked,
  onApplyChannel,
}: ChannelAnalyzerPanelProps) {
  const [band, setBand] = useState<BandKey>('5GHz');
  const [scanTick, setScanTick] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastScannedAt, setLastScannedAt] = useState<string>(() => formatNowTime());

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = window.setInterval(() => {
      setScanTick((prev) => prev + 1);
      setLastScannedAt(formatNowTime());
    }, 10000);
    return () => window.clearInterval(interval);
  }, [autoRefresh]);

  const handleManualScan = () => {
    setScanTick((prev) => prev + 1);
    setLastScannedAt(formatNowTime());
  };

  const report = useMemo(
    () => analyzeWirelessChannels(band, wifi, scanTick, lastScannedAt),
    [band, wifi, scanTick, lastScannedAt]
  );

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const axisColor = isDark ? '#334155' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#475569';
  const cursorFill = isDark ? '#1E293B' : '#F1F5F9';

  const activeChannelVal = band === '2.4GHz' ? wifi.channel24 : wifi.channel5;
  const { recommendation } = report;

  const getBarColor = (ch: ChannelScanEntry) => {
    if (ch.channel === recommendation.recommendedChannel) {
      return isDark ? '#10B981' : '#059669';
    }
    if (ch.status === 'congested') return isDark ? '#EF4444' : '#DC2626';
    if (ch.status === 'moderate') return isDark ? '#F59E0B' : '#D97706';
    return isDark ? '#3B82F6' : '#2563EB';
  };

  return (
    <section
      aria-labelledby="channel-analyzer-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <Radio className="h-3.5 w-3.5" />
            <span>محلل الطيف اللاسلكي والتداخل (Wi-Fi Spectrum Analyzer)</span>
          </div>
          <h2
            id="channel-analyzer-heading"
            className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            أداة تحليل وفحص القنوات اللاسلكية وتوصية القناة المثلى
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            فحص دوري لمستوى الازدحام والشبكات المجاورة على كل قناة لاختيار القناة الأسرع والأكثر ثباتاً
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>آخر تحديث: {report.scannedAtLabel}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="نطاق التردد اللاسلكي"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={band === '2.4GHz'}
              onClick={() => setBand('2.4GHz')}
              className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors ltr-inline ${
                band === '2.4GHz'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              2.4GHz
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={band === '5GHz'}
              onClick={() => setBand('5GHz')}
              className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors ltr-inline ${
                band === '5GHz'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              5GHz
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoRefresh}
            aria-label="تحديث دوري تلقائي لتحليل القنوات"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              autoRefresh
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                autoRefresh ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            <span>{autoRefresh ? 'تحديث دوري مفعل' : 'تحديث دوري متوقف'}</span>
          </button>

          <button
            type="button"
            onClick={handleManualScan}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>فحص الطيف الآن</span>
          </button>
        </div>
      </div>

      {/* Optimal Recommendation Banner + 1-Click Apply */}
      <div
        className={`flex flex-col gap-4 rounded-xl border p-4 md:flex-row md:items-center md:justify-between ${
          recommendation.alreadyOptimal
            ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/35'
            : 'border-blue-200 bg-blue-50/60 dark:border-blue-900/60 dark:bg-blue-950/35'
        }`}
      >
        <div className="flex items-start gap-3">
          {recommendation.alreadyOptimal ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          ) : (
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {recommendation.alreadyOptimal
                  ? `القناة الحالية (${recommendation.recommendedChannel}) هي الخيار الأمثل`
                  : `توصية التحسين: الانتقال إلى القناة ${recommendation.recommendedChannel} (${band})`}
              </p>
              <span className="rounded bg-white/80 px-2 py-0.5 text-[11px] font-medium text-slate-700 border border-slate-200/80 dark:bg-slate-900/70 dark:text-slate-300 dark:border-slate-700">
                الحالية:{' '}
                <span className="font-mono font-semibold ltr-inline">
                  {recommendation.currentChannel}
                </span>
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
              {recommendation.summary}
            </p>
            {!recommendation.alreadyOptimal && (
              <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-medium text-blue-900 dark:text-blue-300">
                <span>
                  انخفاض الازدحام:{' '}
                  <strong className="font-mono ltr-inline">
                    -{recommendation.congestionDropPercent}%
                  </strong>
                </span>
                <span>
                  تحسن متوقع في السرعة:{' '}
                  <strong className="font-mono ltr-inline">
                    +{recommendation.estimatedSpeedGainPercent}%
                  </strong>
                </span>
                <span>
                  انخفاض زمن الاستجابة (Ping):{' '}
                  <strong className="font-mono ltr-inline">
                    -{recommendation.estimatedLatencyDropMs} ms
                  </strong>
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0">
          {recommendation.alreadyOptimal ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300">
              <Wifi className="h-3.5 w-3.5" />
              <span>مطبق بالفعل</span>
            </span>
          ) : (
            <button
              type="button"
              disabled={isLocked}
              onClick={() =>
                onApplyChannel(band, recommendation.recommendedChannel)
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {isLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                تطبيق القناة {recommendation.recommendedChannel} مباشرة
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Spectrum Congestion Chart + Selectable Channel Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Spectrum Bar Chart */}
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              مستوى ازدحام القنوات في نطاق {band} (الأقل أفضل)
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs bg-emerald-600" />
                <span>مثالية</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs bg-amber-500" />
                <span>متوسطة</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs bg-red-600" />
                <span>مزدحمة</span>
              </span>
            </div>
          </div>

          <div className="h-60 w-full" dir="ltr" data-testid="recharts-channel-spectrum">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={report.channels}
                margin={{ top: 8, right: 8, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tick={{ fill: tickColor, fontSize: 10 }}
                  axisLine={{ stroke: axisColor }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip content={<ChannelTooltip />} cursor={{ fill: cursorFill }} />
                <Bar
                  dataKey="congestionPercent"
                  name="نسبة الازدحام"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={false}
                >
                  {report.channels.map((ch) => (
                    <Cell key={ch.channel} fill={getBarColor(ch)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Direct Channel Selection List */}
        <div className="lg:col-span-5 space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            تغيير القناة مباشرة من الواجهة ({band})
          </h3>
          <div className="space-y-2">
            {report.channels
              .filter((c) => c.selectableInRouter)
              .map((ch) => {
                const isCurrent = activeChannelVal === ch.channel;
                const isBest = ch.channel === recommendation.recommendedChannel;

                return (
                  <div
                    key={ch.channel}
                    className={`flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors ${
                      isCurrent
                        ? 'border-blue-600 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/30'
                        : 'border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {ch.label}
                        </span>
                        {isBest && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                            موصى بها
                          </span>
                        )}
                        {isCurrent && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-blue-900/60 dark:text-blue-300">
                            الحالية
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        ازدحام{' '}
                        <span className="font-mono font-semibold ltr-inline">
                          {ch.congestionPercent}%
                        </span>{' '}
                        · {ch.neighborNetworks} شبكات مجاورة ·{' '}
                        <span dir="ltr" className="inline-block font-mono">
                          {ch.noiseFloorDbm} dBm
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isLocked || isCurrent}
                      onClick={() => onApplyChannel(band, ch.channel)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {isCurrent ? 'مفعّلة' : 'اختيار'}
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </section>
  );
}
