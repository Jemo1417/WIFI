import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileText, Lock, ShieldBan } from 'lucide-react';
import {
  BandKey,
  ConnectedDevice,
  DeviceAction,
  UsageReportPeriod,
  WifiConfig,
} from '../types/network';
import { AppTheme } from '../utils/storage';
import {
  computeDataUsageReport,
  exportUsageCsv,
  getDevicePeriodTotalGb,
} from '../utils/networkLogic';
import { UsageCategoryChartPanel } from './UsageCategoryChartPanel';
import { ChannelAnalyzerPanel } from './ChannelAnalyzerPanel';

interface DataUsageViewProps {
  devices: ConnectedDevice[];
  wifi: WifiConfig;
  theme: AppTheme;
  isLocked: boolean;
  onDeviceAction: (action: DeviceAction) => void;
  onApplyChannel: (band: BandKey, channel: string) => void;
  onOpenAuditReport: () => void;
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

function UsageChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const total = payload.reduce((sum, entry) => sum + Number(entry.value ?? 0), 0);

  return (
    <div
      dir="rtl"
      className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900"
    >
      <p className="font-semibold text-slate-900 mb-1.5 dark:text-slate-100">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="h-2 w-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
              {Number(entry.value ?? 0).toFixed(2)} GB
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1 mt-1 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">الإجمالي</span>
          <span className="font-mono font-semibold text-blue-700 tabular-nums ltr-inline dark:text-blue-400">
            {total.toFixed(2)} GB
          </span>
        </div>
      </div>
    </div>
  );
}

export function DataUsageView({
  devices,
  wifi,
  theme,
  isLocked,
  onDeviceAction,
  onApplyChannel,
  onOpenAuditReport,
}: DataUsageViewProps) {
  const [period, setPeriod] = useState<UsageReportPeriod>('weekly');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('all');

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const axisColor = isDark ? '#334155' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#475569';
  const deviceTickColor = isDark ? '#E2E8F0' : '#0F172A';
  const cursorFill = isDark ? '#1E293B' : '#F1F5F9';
  const downloadFill = isDark ? '#3B82F6' : '#1D4ED8';
  const uploadFill = isDark ? '#64748B' : '#94A3B8';

  const report = useMemo(
    () => computeDataUsageReport(devices, period, selectedDeviceId),
    [devices, period, selectedDeviceId]
  );

  const periodDeviceChartData = useMemo(() => {
    return devices
      .map((device) => {
        const totals = getDevicePeriodTotalGb(device, period);
        return {
          id: device.id,
          name: device.name,
          fullName: device.name,
          downloadGb: totals.downloadGb,
          uploadGb: totals.uploadGb,
          totalGb: totals.totalGb,
        };
      })
      .sort((a, b) => b.totalGb - a.totalGb);
  }, [devices, period]);

  const handleExportCsv = () => {
    const csvContent = `\uFEFF${exportUsageCsv(devices, period)}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `madar-data-usage-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              تقارير استهلاك البيانات
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              تحليل تفاعلي لاستهلاك البيانات حسب التطبيق والجهاز (يومي / أسبوعي / شهري) مع فحص القنوات اللاسلكية
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="الفترة الزمنية للتقرير"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={period === 'daily'}
                onClick={() => setPeriod('daily')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  period === 'daily'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                يومي
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={period === 'weekly'}
                onClick={() => setPeriod('weekly')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  period === 'weekly'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                أسبوعي (7 أيام)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={period === 'monthly'}
                onClick={() => setPeriod('monthly')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  period === 'monthly'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                شهري (30 يوم)
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير CSV</span>
            </button>

            <button
              type="button"
              onClick={onOpenAuditReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>تقرير المراجعة الشامل</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Row */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {period === 'daily'
                ? 'إجمالي استهلاك اليوم'
                : period === 'weekly'
                ? 'إجمالي استهلاك الأسبوع'
                : 'إجمالي استهلاك الشهر (30 يوم)'}
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-100">
              <span className="font-mono tabular-nums ltr-inline">
                {report.totalGb.toFixed(2)}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">GB</span>
              </span>
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              إجمالي التحميل (Download)
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-blue-700 dark:text-blue-400">
              <span className="font-mono tabular-nums ltr-inline">
                {report.totalDownloadGb.toFixed(2)}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">GB</span>
              </span>
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">إجمالي الرفع (Upload)</p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-700 dark:text-slate-300">
              <span className="font-mono tabular-nums ltr-inline">
                {report.totalUploadGb.toFixed(2)}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">GB</span>
              </span>
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {period === 'daily'
                ? 'ساعة الذروة اليوم'
                : period === 'weekly'
                ? 'أعلى يوم استهلاكاً'
                : 'أعلى أسبوع استهلاكاً'}
            </p>
            <p className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {report.peakBucket.label}{' '}
              <span className="font-mono text-xs font-medium text-slate-500 tabular-nums ltr-inline dark:text-slate-400">
                ({report.peakBucket.totalGb.toFixed(1)} GB)
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Interactive App Category / Device Type Donut Chart */}
      <UsageCategoryChartPanel devices={devices} period={period} theme={theme} />

      {/* Interactive Recharts Grid: Time Series + Per-Device Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recharts Time Distribution BarChart (6 cols) */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {period === 'daily'
                  ? 'توزيع الاستهلاك اليومي (كل 4 ساعات)'
                  : period === 'weekly'
                  ? 'توزيع الاستهلاك الأسبوعي (آخر 7 أيام)'
                  : 'توزيع الاستهلاك الشهري (آخر 4 أسابيع)'}
              </h2>
              <div className="mt-1 flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-blue-700 dark:bg-blue-500" />
                  <span>التحميل (GB)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-slate-400 dark:bg-slate-500" />
                  <span>الرفع (GB)</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="usage-device-select"
                className="text-xs text-slate-600 whitespace-nowrap dark:text-slate-400"
              >
                عرض:
              </label>
              <select
                id="usage-device-select"
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="all">جميع الأجهزة</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 h-72 w-full" dir="ltr" data-testid="recharts-time-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={report.series}
                margin={{ top: 8, right: 8, left: -12, bottom: 4 }}
                barGap={4}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={{ stroke: axisColor }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit=" GB"
                />
                <Tooltip content={<UsageChartTooltip />} cursor={{ fill: cursorFill }} />
                <Bar
                  dataKey="downloadGb"
                  name="التحميل"
                  fill={downloadFill}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="uploadGb"
                  name="الرفع"
                  fill={uploadFill}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Recharts Consumption per Connected Device (6 cols) */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              الاستهلاك حسب كل جهاز ({period === 'daily' ? 'اليوم' : period === 'weekly' ? 'أسبوعياً' : 'شهرياً'})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              مقارنة مرئية لحجم التحميل والرفع للمتصلين بالجيجابايت
            </p>
          </div>

          <div className="mt-6 h-72 w-full" dir="ltr" data-testid="recharts-device-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={periodDeviceChartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={{ stroke: axisColor }}
                  tickLine={false}
                  unit=" GB"
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={154}
                  tick={{ fill: deviceTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<UsageChartTooltip />} cursor={{ fill: cursorFill }} />
                <Bar
                  dataKey="downloadGb"
                  name="التحميل"
                  stackId="usage"
                  fill={downloadFill}
                  radius={[0, 0, 0, 0]}
                  barSize={16}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="uploadGb"
                  name="الرفع"
                  stackId="usage"
                  fill={uploadFill}
                  radius={[0, 4, 4, 0]}
                  barSize={16}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Wireless Channel Spectrum Analyzer & Optimal Channel Recommendations */}
      <ChannelAnalyzerPanel
        wifi={wifi}
        theme={theme}
        isLocked={isLocked}
        onApplyChannel={onApplyChannel}
      />

      {/* Per-Device Breakdown Table */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            تفصيل استهلاك البيانات حسب كل جهاز (
            {period === 'daily' ? 'اليوم' : period === 'weekly' ? 'آخر 7 أيام' : 'آخر 30 يوماً'})
          </h2>
          {isLocked && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <Lock className="h-3.5 w-3.5" />
              <span>التحكم السريع محمي بقفل رمز PIN</span>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="py-3 pr-6 pl-3 font-medium">الجهاز</th>
                <th className="px-3 py-3 font-medium">التحميل (GB)</th>
                <th className="px-3 py-3 font-medium">الرفع (GB)</th>
                <th className="px-3 py-3 font-medium">الإجمالي</th>
                <th className="px-3 py-3 font-medium w-44">نسبة الاستهلاك</th>
                <th className="py-3 pr-3 pl-6 text-left font-medium">تحكم سريع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.deviceBreakdown.map((row) => (
                <tr
                  key={row.device.id}
                  className="hover:bg-slate-50/70 transition-colors dark:hover:bg-slate-800/40"
                >
                  <td className="py-3.5 pr-6 pl-3">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedDeviceId(
                          selectedDeviceId === row.device.id ? 'all' : row.device.id
                        )
                      }
                      className="text-right hover:text-blue-700 transition-colors dark:hover:text-blue-400"
                    >
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {row.device.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono ltr-inline">{row.device.ip}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono ltr-inline">{row.device.band}</span>
                      </p>
                    </button>
                  </td>
                  <td className="px-3 py-3.5 text-xs text-slate-800 whitespace-nowrap dark:text-slate-200">
                    <span className="font-mono tabular-nums ltr-inline">
                      {row.downloadGb.toFixed(2)} GB
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap dark:text-slate-400">
                    <span className="font-mono tabular-nums ltr-inline">
                      {row.uploadGb.toFixed(2)} GB
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-xs font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
                    <span className="font-mono tabular-nums ltr-inline">
                      {row.totalGb.toFixed(2)} GB
                    </span>
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-blue-700 dark:bg-blue-500"
                          style={{ width: `${Math.max(2, row.sharePercent)}%` }}
                        />
                      </div>
                      <span className="w-9 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                        {row.sharePercent}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 pr-3 pl-6 text-left">
                    {row.device.status === 'connected' ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() =>
                            onDeviceAction({
                              type: 'setLimit',
                              id: row.device.id,
                              limitMbps: row.device.speedLimitMbps ? null : 20,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          {row.device.speedLimitMbps
                            ? `إلغاء الحد (${row.device.speedLimitMbps}M)`
                            : 'تقييد 20 Mbps'}
                        </button>
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() =>
                            onDeviceAction({ type: 'block', id: row.device.id })
                          }
                          aria-label={`حظر ${row.device.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/40"
                        >
                          <ShieldBan className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-red-700 dark:text-red-400">
                        محظور
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
