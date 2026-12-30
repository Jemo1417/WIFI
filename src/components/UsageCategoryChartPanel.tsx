import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Layers } from 'lucide-react';
import { ConnectedDevice, UsageReportPeriod } from '../types/network';
import { AppTheme } from '../utils/storage';
import {
  computeAppCategoryBreakdown,
  computeDeviceTypeBreakdown,
  UsageCategorySlice,
} from '../utils/usageCategories';

interface UsageCategoryChartPanelProps {
  devices: ConnectedDevice[];
  period: UsageReportPeriod;
  theme: AppTheme;
}

const PERIOD_LABELS: Record<UsageReportPeriod, string> = {
  daily: 'اليوم',
  weekly: 'آخر 7 أيام',
  monthly: 'آخر 30 يوماً',
};

function CategoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: UsageCategorySlice }>;
}) {
  const slice = payload?.[0]?.payload;
  if (!active || !slice) return null;

  return (
    <div
      dir="rtl"
      className="max-w-[230px] rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {slice.label}
        </span>
        <span className="font-mono font-bold text-blue-700 tabular-nums ltr-inline dark:text-blue-400">
          {slice.sharePercent}%
        </span>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {slice.description}
      </p>
      <div className="mt-2 space-y-1 border-t border-slate-100 pt-1.5 dark:border-slate-800">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500 dark:text-slate-400">الإجمالي</span>
          <span className="font-mono font-semibold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
            {slice.totalGb.toFixed(2)} GB
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500 dark:text-slate-400">تحميل / رفع</span>
          <span className="font-mono text-slate-700 tabular-nums ltr-inline dark:text-slate-300">
            {slice.downloadGb.toFixed(1)} / {slice.uploadGb.toFixed(1)} GB
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500 dark:text-slate-400">الأكثر استهلاكاً</span>
          <span className="font-medium text-slate-800 truncate dark:text-slate-200">
            {slice.topDeviceName}
          </span>
        </div>
      </div>
    </div>
  );
}

export function UsageCategoryChartPanel({
  devices,
  period,
  theme,
}: UsageCategoryChartPanelProps) {
  const [groupBy, setGroupBy] = useState<'app' | 'deviceType'>('app');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const isDark = theme === 'dark';

  const slices = useMemo(
    () =>
      groupBy === 'app'
        ? computeAppCategoryBreakdown(devices, period)
        : computeDeviceTypeBreakdown(devices, period),
    [devices, period, groupBy]
  );

  const totalGb = useMemo(
    () => Number(slices.reduce((sum, s) => sum + s.totalGb, 0).toFixed(2)),
    [slices]
  );

  const activeSlice = useMemo(
    () => slices.find((s) => s.id === hoveredId) ?? slices[0] ?? null,
    [slices, hoveredId]
  );

  return (
    <section
      aria-labelledby="usage-category-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
            <Layers className="h-3.5 w-3.5" />
            <span>تصنيف الاستهلاك ({PERIOD_LABELS[period]})</span>
          </div>
          <h2
            id="usage-category-heading"
            className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            توزيع استهلاك البيانات حسب {groupBy === 'app' ? 'فئة التطبيق والاستخدام' : 'نوع الجهاز'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            مرّر المؤشر أو اختر أي فئة لاستعراض تفاصيل التحميل والرفع والجهاز الأعلى استهلاكاً
          </p>
        </div>

        <div
          role="tablist"
          aria-label="طريقة تصنيف الاستهلاك"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={groupBy === 'app'}
            onClick={() => {
              setGroupBy('app');
              setHoveredId(null);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              groupBy === 'app'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            حسب نوع التطبيق
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={groupBy === 'deviceType'}
            onClick={() => {
              setGroupBy('deviceType');
              setHoveredId(null);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              groupBy === 'deviceType'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            حسب نوع الجهاز
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
        {/* Donut Chart */}
        <div className="lg:col-span-5 relative h-64 w-full" dir="ltr" data-testid="recharts-category-donut">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="totalGb"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={64}
                outerRadius={96}
                paddingAngle={3}
                isAnimationActive={false}
                onMouseEnter={(_, index) => {
                  const s = slices[index];
                  if (s) setHoveredId(s.id);
                }}
                onMouseLeave={() => setHoveredId(null)}
              >
                {slices.map((slice) => (
                  <Cell
                    key={slice.id}
                    fill={isDark ? slice.darkColor : slice.color}
                    stroke={isDark ? '#0F172A' : '#FFFFFF'}
                    strokeWidth={2}
                    opacity={hoveredId && hoveredId !== slice.id ? 0.45 : 1}
                    style={{ cursor: 'pointer', transition: 'opacity 150ms ease' }}
                  />
                ))}
              </Pie>
              <Tooltip content={<CategoryTooltip />} />
            </PieChart>
          </ResponsiveContainer>

          {/* Center Summary Label */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-8">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[120px]">
              {hoveredId && activeSlice ? activeSlice.label : 'الإجمالي الكلي'}
            </span>
            <span className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
              {(hoveredId && activeSlice ? activeSlice.totalGb : totalGb).toFixed(1)} GB
            </span>
            {hoveredId && activeSlice && (
              <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                {activeSlice.sharePercent}%
              </span>
            )}
          </div>
        </div>

        {/* Interactive Legend & Explanations */}
        <div className="lg:col-span-7 space-y-2.5">
          {slices.map((slice) => {
            const isHighlighted = hoveredId === slice.id;
            return (
              <button
                key={slice.id}
                type="button"
                onMouseEnter={() => setHoveredId(slice.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(slice.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() =>
                  setHoveredId((prev) => (prev === slice.id ? null : slice.id))
                }
                className={`w-full rounded-lg border p-3.5 text-right transition-colors ${
                  isHighlighted
                    ? 'border-blue-300 bg-blue-50/50 dark:border-blue-700 dark:bg-blue-950/35'
                    : 'border-slate-200 bg-slate-50/40 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-xs shrink-0"
                      style={{ backgroundColor: isDark ? slice.darkColor : slice.color }}
                    />
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {slice.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums ltr-inline dark:text-slate-100">
                      {slice.totalGb.toFixed(2)} GB
                    </span>
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                      {slice.sharePercent}%
                    </span>
                  </div>
                </div>

                <div className="mt-1.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{slice.description}</span>
                  <span className="shrink-0">
                    الأعلى: <strong className="text-slate-700 dark:text-slate-300">{slice.topDeviceName}</strong>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
