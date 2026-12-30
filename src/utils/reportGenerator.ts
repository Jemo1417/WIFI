import { NetworkState } from '../types/network';
import {
  computeDataUsageReport,
  computeNetworkSummary,
  computeSecurityPosture,
  getDevicePeriodTotalGb,
} from './networkLogic';
import { DAY_LABELS } from './scheduleLogic';

export function formatReportTimestamp(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function generateSecurityAndUsageTextReport(
  state: NetworkState,
  generatedAt = new Date()
): string {
  const timestamp = formatReportTimestamp(generatedAt);
  const summary = computeNetworkSummary(state.devices, state.wifi);
  const daily = computeDataUsageReport(state.devices, 'daily', 'all');
  const weekly = computeDataUsageReport(state.devices, 'weekly', 'all');
  const posture = computeSecurityPosture(state.wifi, state.security);

  const policyLabel =
    state.security.accessPolicy === 'require_approval'
      ? 'طلب الموافقة الفورية'
      : state.security.accessPolicy === 'strict_block'
      ? 'حظر تلقائي صارم (القائمة البيضاء)'
      : 'السماح مع إشعار فوري';

  const lines: string[] = [
    '============================================================',
    '        تقرير المراجعة الدورية — الأمان واستهلاك البيانات',
    '                     نظام إدارة الشبكة: مدار',
    '============================================================',
    `تاريخ إنشاء التقرير : ${timestamp}`,
    `طراز الراوتر         : ${state.routerModel}`,
    `عنوان البوابة / WAN  : ${state.gatewayIp} / ${state.wanIp}`,
    '',
    '1. حالة شبكة الواي فاي والبث اللاسلكي',
    '------------------------------------------------------------',
    `- اسم الشبكة (SSID)  : ${state.wifi.ssid}`,
    `- حالة البث          : ${state.wifi.enabled ? 'مفعّل' : 'متوقف'}`,
    `- إخفاء الشبكة       : ${state.wifi.hidden ? 'مخفية (Hide SSID)' : 'ظاهرة في البحث'}`,
    `- بروتوكول التشفير   : ${state.wifi.security}`,
    `- النطاقات النشطة    : ${[
      state.wifi.band5Enabled ? '5GHz' : null,
      state.wifi.band24Enabled ? '2.4GHz' : null,
    ]
      .filter(Boolean)
      .join(' / ')}`,
    `- شبكة الضيوف        : ${
      state.wifi.guestEnabled
        ? `${state.wifi.guestSsid} (حد ${state.wifi.guestSpeedLimitMbps} Mbps)`
        : 'معطلة'
    }`,
    '',
    '2. التقييم الأمني وحالة الحماية',
    '------------------------------------------------------------',
    `- مستوى التحصين      : ${posture.levelLabel} (${posture.passedCount}/${posture.totalCount})`,
    `- سياسة الأجهزة الجدد: ${policyLabel}`,
    `- تعطيل ثغرة WPS     : ${state.security.wpsDisabled ? 'نعم (آمن)' : 'لا (يُنصح بالتعطيل)'}`,
    `- قفل تعديل الإعدادات: ${state.security.antiTamperLockEnabled ? 'مفعل برمز PIN' : 'غير مفعل'}`,
    `- طلبات معلّقة حالياً: ${state.pendingRequests.length}`,
    '',
    'معايير التحصين:',
    ...posture.checks.map(
      (c) => `  [${c.passed ? 'مفعل' : 'غير مفعل'}] ${c.label} — ${c.description}`
    ),
    '',
    '3. الجداول الزمنية لإيقاف الواي فاي',
    '------------------------------------------------------------',
    ...(state.schedules.length === 0
      ? ['- لا توجد جداول زمنية مسجلة.']
      : state.schedules.map(
          (s) =>
            `- ${s.name} [${s.enabled ? 'نشط' : 'معطل'}]: من ${s.startTime} إلى ${s.endTime} (${s.days
              .map((d) => DAY_LABELS[d])
              .join('، ')})`
        )),
    '',
    '4. ملخص استهلاك البيانات (يومي وأسبوعي)',
    '------------------------------------------------------------',
    `- إجمالي الأجهزة     : ${summary.totalDevices} (${summary.connectedCount} متصل · ${summary.blockedCount} محظور)`,
    `- استهلاك اليوم      : ${daily.totalGb.toFixed(2)} GB (تحميل ${daily.totalDownloadGb.toFixed(2)} GB · رفع ${daily.totalUploadGb.toFixed(2)} GB)`,
    `- استهلاك آخر 7 أيام : ${weekly.totalGb.toFixed(2)} GB (تحميل ${weekly.totalDownloadGb.toFixed(2)} GB · رفع ${weekly.totalUploadGb.toFixed(2)} GB)`,
    `- أعلى يوم استهلاكاً : ${weekly.peakBucket.label} (${weekly.peakBucket.totalGb.toFixed(2)} GB)`,
    '',
    '5. تفصيل الأجهزة المتصلة والمحظورة (الأمان والاستهلاك)',
    '------------------------------------------------------------',
    ...state.devices.map((device, index) => {
      const today = getDevicePeriodTotalGb(device, 'daily');
      const week = getDevicePeriodTotalGb(device, 'weekly');
      const statusAr = device.status === 'connected' ? 'متصل' : 'محظور';
      const limitAr =
        device.speedLimitMbps !== null ? `${device.speedLimitMbps} Mbps` : 'غير مقيد';
      return `${index + 1}. ${device.name} (${device.vendor}) | الحالة: ${statusAr}${
        device.priority ? ' [أولوية]' : ''
      }
   IP: ${device.ip} | MAC: ${device.mac} | النطاق: ${device.band} | حد السرعة: ${limitAr}
   استهلاك اليوم: ${today.totalGb.toFixed(2)} GB | استهلاك الأسبوع: ${week.totalGb.toFixed(
        2
      )} GB (تحميل ${week.downloadGb.toFixed(2)} / رفع ${week.uploadGb.toFixed(2)})`;
    }),
    '',
    '6. أحدث الأحداث والتنبيهات الأمنية',
    '------------------------------------------------------------',
    ...(state.securityEvents.length === 0
      ? ['- لا توجد أحداث أمنية مسجلة.']
      : state.securityEvents
          .slice(0, 10)
          .map((evt) => `- [${evt.timestamp}] ${evt.title}: ${evt.detail}`)),
    '============================================================',
  ];

  return lines.join('\n');
}

export function generateAuditSummaryCsv(state: NetworkState): string {
  const headers = [
    'اسم الجهاز',
    'الشركة',
    'الحالة الأمنية',
    'الأولوية',
    'عنوان IP',
    'عنوان MAC',
    'النطاق',
    'حد السرعة (Mbps)',
    'استهلاك اليوم (GB)',
    'تحميل الأسبوع (GB)',
    'رفع الأسبوع (GB)',
    'إجمالي الأسبوع (GB)',
  ];

  const rows = state.devices.map((device) => {
    const today = getDevicePeriodTotalGb(device, 'daily');
    const week = getDevicePeriodTotalGb(device, 'weekly');
    return [
      `"${device.name.replace(/"/g, '""')}"`,
      `"${device.vendor.replace(/"/g, '""')}"`,
      device.status === 'connected' ? 'متصل وموثوق' : 'محظور',
      device.priority ? 'أولوية عالية' : 'عادي',
      device.ip,
      device.mac,
      device.band,
      device.speedLimitMbps !== null ? String(device.speedLimitMbps) : 'غير مقيد',
      today.totalGb.toFixed(2),
      week.downloadGb.toFixed(2),
      week.uploadGb.toFixed(2),
      week.totalGb.toFixed(2),
    ];
  });

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
