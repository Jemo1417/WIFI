import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import { NetworkState } from '../types/network';
import {
  computeDataUsageReport,
  computeSecurityPosture,
  getDevicePeriodTotalGb,
} from '../utils/networkLogic';
import { isDeviceExemptFromSleep } from '../utils/scheduleLogic';
import {
  generateAuditSummaryCsv,
  generateSecurityAndUsageTextReport,
} from '../utils/reportGenerator';

interface AuditReportModalProps {
  open: boolean;
  state: NetworkState;
  onClose: () => void;
}

export function AuditReportModal({ open, state, onClose }: AuditReportModalProps) {
  const [tab, setTab] = useState<'summary' | 'text'>('summary');
  const [copied, setCopied] = useState(false);

  const textReport = useMemo(() => generateSecurityAndUsageTextReport(state), [state]);
  const csvReport = useMemo(() => generateAuditSummaryCsv(state), [state]);
  const weekly = useMemo(
    () => computeDataUsageReport(state.devices, 'weekly', 'all'),
    [state.devices]
  );
  const posture = useMemo(
    () => computeSecurityPosture(state.wifi, state.security),
    [state.wifi, state.security]
  );

  if (!open) return null;

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([`\uFEFF${content}`], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(textReport);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="print-only-container fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-report-title"
    >
      <div className="print-only-container flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="audit-report-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              تقرير المراجعة الدورية الشامل (الأمان والاستهلاك الأسبوعي)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              تقرير أسبوعي جاهز للطباعة والأرشفة لحالة حماية الشبكة واستهلاك البيانات لكل جهاز
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التقرير الشامل"
            className="no-print inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-3 dark:border-slate-800">
          <div
            role="tablist"
            aria-label="طريقة عرض التقرير"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'summary'}
              onClick={() => setTab('summary')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'summary'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              جدول ملخص المراجعة
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'text'}
              onClick={() => setTab('text')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'text'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              معاينة الملف النصي (TXT)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>طباعة التقرير</span>
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'تم النسخ' : 'نسخ التقرير'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadFile(textReport, 'madar-security-usage-report.txt', 'text/plain;charset=utf-8')
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>تصدير ملف نصي (.txt)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadFile(csvReport, 'madar-audit-summary.csv', 'text/csv;charset=utf-8')
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>تصدير جدول (.csv)</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'summary' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 border-b border-slate-100 pb-5 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">الشبكة والحماية</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 ltr-inline">
                    {state.wifi.ssid}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {state.wifi.hidden ? 'مخفية' : 'ظاهرة'} ·{' '}
                    <span className="font-mono ltr-inline">{state.wifi.security}</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">معايير التحصين</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <span className="font-mono tabular-nums ltr-inline">
                      {posture.passedCount}/{posture.totalCount}
                    </span>{' '}
                    · {posture.levelLabel}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    قفل PIN: {state.security.antiTamperLockEnabled ? 'مفعل (3 محاولات)' : 'غير مفعل'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">الاستهلاك الأسبوعي</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <span className="font-mono tabular-nums ltr-inline">
                      {weekly.totalGb.toFixed(2)} GB
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    ذروة الأسبوع: {weekly.peakBucket.label}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">جدولة ساعات النوم</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {state.schedules.filter((s) => s.enabled).length} جداول نشطة
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    أجهزة مستثناة:{' '}
                    {state.devices.filter((d) => isDeviceExemptFromSleep(d)).length}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-400">
                      <th className="py-2.5 px-3 font-medium">الجهاز</th>
                      <th className="py-2.5 px-3 font-medium">IP / MAC</th>
                      <th className="py-2.5 px-3 font-medium">الحالة والجدولة</th>
                      <th className="py-2.5 px-3 font-medium">حد السرعة</th>
                      <th className="py-2.5 px-3 font-medium">اليوم</th>
                      <th className="py-2.5 px-3 font-medium">الأسبوع (الإجمالي)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {state.devices.map((device) => {
                      const today = getDevicePeriodTotalGb(device, 'daily');
                      const week = getDevicePeriodTotalGb(device, 'weekly');
                      const exempt = isDeviceExemptFromSleep(device);
                      return (
                        <tr key={device.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                            {device.name}
                            <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                              {device.vendor}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            <span className="block font-mono ltr-inline">{device.ip}</span>
                            <span className="block font-mono text-[11px] text-slate-400 ltr-inline">
                              {device.mac}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={
                                device.status === 'blocked'
                                  ? 'font-semibold text-red-700 dark:text-red-400'
                                  : 'font-semibold text-emerald-700 dark:text-emerald-400'
                              }
                            >
                              {device.status === 'blocked' ? 'محظور' : 'موثوق · متصل'}
                            </span>
                            {device.sleepSchedule?.enabled ? (
                              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                                نوم مخصص:{' '}
                                <span className="font-mono ltr-inline">
                                  {device.sleepSchedule.startTime}–{device.sleepSchedule.endTime}
                                </span>
                              </span>
                            ) : exempt ? (
                              <span className="block text-[11px] text-blue-700 dark:text-blue-400">
                                مستثنى من الإيقاف الليلي
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {device.speedLimitMbps !== null ? (
                              <span className="font-mono ltr-inline">
                                {device.speedLimitMbps} Mbps
                              </span>
                            ) : (
                              'غير مقيد'
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            <span className="font-mono tabular-nums ltr-inline">
                              {today.totalGb.toFixed(2)} GB
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            <span className="font-mono tabular-nums ltr-inline">
                              {week.totalGb.toFixed(2)} GB
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <pre
              dir="rtl"
              className="font-sans overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
            >
              {textReport}
            </pre>
          )}
        </div>

        <div className="no-print flex items-center justify-between border-t border-slate-200 px-6 py-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" />
            <span>جاهز للطباعة والأرشفة والمراجعة الأسبوعية</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
