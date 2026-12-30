import {
  ConnectedDevice,
  DeviceAction,
  DeviceFilterMode,
  NetworkState,
  PendingDeviceRequest,
  SecurityConfig,
  UsagePoint,
  UsageReportPeriod,
  WifiConfig,
  WifiSecurityType,
} from '../types/network';
import { createDefaultUsageForNewDevice } from '../data/seedNetwork';

export interface WifiValidationErrors {
  ssid?: string;
  password?: string;
  guestSsid?: string;
  guestPassword?: string;
  bands?: string;
}

export interface WifiValidationResult {
  valid: boolean;
  errors: WifiValidationErrors;
}

export function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function validatePrivateGatewayIp(ip: string): { valid: boolean; error?: string } {
  const trimmed = ip.trim();
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(trimmed);
  if (!match) {
    return { valid: false, error: 'يرجى إدخال عنوان IPv4 صالح (مثال: 192.168.88.1).' };
  }
  const octets = match.slice(1).map(Number);
  if (octets.some((n) => n < 0 || n > 255)) {
    return { valid: false, error: 'كل خانة في عنوان الـ IP يجب أن تكون بين 0 و 255.' };
  }
  const [a, b, , d] = octets;
  const isPrivate =
    a === 10 ||
    (a === 192 && b === 168) ||
    (a === 172 && b >= 16 && b <= 31);
  if (!isPrivate) {
    return {
      valid: false,
      error: 'يجب أن يكون عنوان البوابة ضمن نطاق محلي خاص (192.168.x.x أو 10.x.x.x أو 172.16-31.x.x).',
    };
  }
  if (d === 0 || d === 255) {
    return { valid: false, error: 'لا يمكن أن ينتهي عنوان البوابة بالرقم 0 أو 255.' };
  }
  return { valid: true };
}

export function remapDeviceIpToGateway(deviceIp: string, newGatewayIp: string): string {
  const gwParts = newGatewayIp.trim().split('.');
  const devParts = deviceIp.trim().split('.');
  if (gwParts.length !== 4 || devParts.length !== 4) return deviceIp;
  const hostOctet = devParts[3] === gwParts[3] ? String((Number(devParts[3]) % 200) + 10) : devParts[3];
  return `${gwParts[0]}.${gwParts[1]}.${gwParts[2]}.${hostOctet}`;
}

export function validateWifiConfig(config: WifiConfig): WifiValidationResult {
  const errors: WifiValidationErrors = {};
  const trimmedSsid = config.ssid.trim();
  const ssidBytes = getUtf8ByteLength(trimmedSsid);

  if (trimmedSsid.length === 0) {
    errors.ssid = 'يرجى إدخال اسم الشبكة (SSID).';
  } else if (ssidBytes > 32) {
    errors.ssid = `اسم الشبكة يتجاوز الحد المسموح (32 بايت، الحالي ${ssidBytes} بايت).`;
  }

  if (config.security !== 'OPEN') {
    if (config.password.length < 8) {
      errors.password = 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.';
    } else if (config.password.length > 63) {
      errors.password = 'كلمة المرور يجب ألا تتجاوز 63 حرفاً.';
    }
  }

  if (config.enabled && !config.band24Enabled && !config.band5Enabled) {
    errors.bands = 'يجب تفعيل نطاق تردد واحد على الأقل (2.4GHz أو 5GHz).';
  }

  if (config.guestEnabled) {
    const trimmedGuest = config.guestSsid.trim();
    const guestBytes = getUtf8ByteLength(trimmedGuest);
    if (trimmedGuest.length === 0) {
      errors.guestSsid = 'يرجى إدخال اسم شبكة الضيوف.';
    } else if (guestBytes > 32) {
      errors.guestSsid = 'اسم شبكة الضيوف يتجاوز 32 بايت.';
    } else if (trimmedGuest === trimmedSsid) {
      errors.guestSsid = 'يجب أن يختلف اسم شبكة الضيوف عن الشبكة الرئيسية.';
    }

    if (config.guestPassword.length < 8 || config.guestPassword.length > 63) {
      errors.guestPassword = 'كلمة مرور الضيوف يجب أن تكون بين 8 و 63 حرفاً.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, label: 'غير محمية' };
  }
  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  if (password.length < 8) {
    return { score: 1, label: 'ضعيفة جداً' };
  }
  if (points <= 2) return { score: 2, label: 'متوسطة' };
  if (points <= 4) return { score: 3, label: 'قوية' };
  return { score: 4, label: 'ممتازة' };
}

function escapeWifiQrField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiQrPayload(
  ssid: string,
  password: string,
  security: WifiSecurityType,
  hidden: boolean
): string {
  const authType = security === 'OPEN' ? 'nopass' : 'WPA';
  const escapedSsid = escapeWifiQrField(ssid.trim());
  const escapedPass = security === 'OPEN' ? '' : escapeWifiQrField(password);
  const hiddenFlag = hidden ? 'true' : 'false';
  return `WIFI:T:${authType};S:${escapedSsid};P:${escapedPass};H:${hiddenFlag};;`;
}

export function filterDevices(
  devices: ConnectedDevice[],
  options: { query: string; mode: DeviceFilterMode }
): ConnectedDevice[] {
  const q = options.query.trim().toLowerCase();
  return devices.filter((device) => {
    if (options.mode === 'connected' && device.status !== 'connected') return false;
    if (options.mode === 'blocked' && device.status !== 'blocked') return false;
    if (options.mode === 'priority' && !device.priority) return false;

    if (!q) return true;
    return (
      device.name.toLowerCase().includes(q) ||
      device.vendor.toLowerCase().includes(q) ||
      device.ip.toLowerCase().includes(q) ||
      device.mac.toLowerCase().includes(q)
    );
  });
}

export interface NetworkSummary {
  totalDevices: number;
  connectedCount: number;
  blockedCount: number;
  priorityCount: number;
  activeDownloadMbps: number;
  activeUploadMbps: number;
  utilizationPercent: number;
}

export function computeNetworkSummary(
  devices: ConnectedDevice[],
  wifi: WifiConfig
): NetworkSummary {
  const connectedDevices = wifi.enabled
    ? devices.filter((d) => d.status === 'connected')
    : [];
  const blockedCount = devices.filter((d) => d.status === 'blocked').length;
  const priorityCount = devices.filter((d) => d.priority && d.status === 'connected').length;

  const activeDownloadMbps = Number(
    connectedDevices
      .reduce((sum, d) => {
        const effective =
          d.speedLimitMbps !== null ? Math.min(d.downloadMbps, d.speedLimitMbps) : d.downloadMbps;
        return sum + effective;
      }, 0)
      .toFixed(1)
  );

  const activeUploadMbps = Number(
    connectedDevices
      .reduce((sum, d) => {
        const effective =
          d.speedLimitMbps !== null
            ? Math.min(d.uploadMbps, Math.max(1, d.speedLimitMbps * 0.4))
            : d.uploadMbps;
        return sum + effective;
      }, 0)
      .toFixed(1)
  );

  const maxPlan = Math.max(1, wifi.maxPlanMbps);
  const utilizationPercent = Math.min(100, Math.round((activeDownloadMbps / maxPlan) * 100));

  return {
    totalDevices: devices.length,
    connectedCount: connectedDevices.length,
    blockedCount,
    priorityCount,
    activeDownloadMbps,
    activeUploadMbps,
    utilizationPercent,
  };
}

export interface DeviceUsageSummaryRow {
  device: ConnectedDevice;
  downloadGb: number;
  uploadGb: number;
  totalGb: number;
  sharePercent: number;
}

export interface DataUsageReport {
  period: UsageReportPeriod;
  totalDownloadGb: number;
  totalUploadGb: number;
  totalGb: number;
  series: UsagePoint[];
  deviceBreakdown: DeviceUsageSummaryRow[];
  peakBucket: { label: string; totalGb: number };
}

const MONTHLY_WEEK_WEIGHTS: { label: string; factor: number }[] = [
  { label: 'الأسبوع 1', factor: 0.94 },
  { label: 'الأسبوع 2', factor: 1.06 },
  { label: 'الأسبوع 3', factor: 0.98 },
  { label: 'الأسبوع 4', factor: 1.02 },
];

export function getDeviceSeriesForPeriod(
  device: ConnectedDevice,
  period: UsageReportPeriod
): UsagePoint[] {
  if (period === 'daily') return device.dailyUsage;
  if (period === 'weekly') return device.weeklyUsage;
  const weeklyDl = device.weeklyUsage.reduce((s, p) => s + p.downloadGb, 0);
  const weeklyUl = device.weeklyUsage.reduce((s, p) => s + p.uploadGb, 0);
  return MONTHLY_WEEK_WEIGHTS.map((w) => ({
    label: w.label,
    downloadGb: Number((weeklyDl * w.factor).toFixed(2)),
    uploadGb: Number((weeklyUl * w.factor).toFixed(2)),
  }));
}

export function getDevicePeriodTotalGb(
  device: ConnectedDevice,
  period: UsageReportPeriod
): { downloadGb: number; uploadGb: number; totalGb: number } {
  const points = getDeviceSeriesForPeriod(device, period);
  const downloadGb = Number(points.reduce((s, p) => s + p.downloadGb, 0).toFixed(2));
  const uploadGb = Number(points.reduce((s, p) => s + p.uploadGb, 0).toFixed(2));
  return {
    downloadGb,
    uploadGb,
    totalGb: Number((downloadGb + uploadGb).toFixed(2)),
  };
}

export function computeDataUsageReport(
  devices: ConnectedDevice[],
  period: UsageReportPeriod,
  selectedDeviceId: string | 'all' = 'all'
): DataUsageReport {
  const targetDevices =
    selectedDeviceId === 'all'
      ? devices
      : devices.filter((d) => d.id === selectedDeviceId);

  const firstSeries = targetDevices[0]
    ? getDeviceSeriesForPeriod(targetDevices[0], period)
    : [];

  const series: UsagePoint[] = firstSeries.map((bucket, index) => {
    const dl = targetDevices.reduce((sum, d) => {
      const list = getDeviceSeriesForPeriod(d, period);
      return sum + (list[index]?.downloadGb ?? 0);
    }, 0);
    const ul = targetDevices.reduce((sum, d) => {
      const list = getDeviceSeriesForPeriod(d, period);
      return sum + (list[index]?.uploadGb ?? 0);
    }, 0);
    return {
      label: bucket.label,
      downloadGb: Number(dl.toFixed(2)),
      uploadGb: Number(ul.toFixed(2)),
    };
  });

  const totalDownloadGb = Number(
    series.reduce((sum, p) => sum + p.downloadGb, 0).toFixed(2)
  );
  const totalUploadGb = Number(
    series.reduce((sum, p) => sum + p.uploadGb, 0).toFixed(2)
  );
  const totalGb = Number((totalDownloadGb + totalUploadGb).toFixed(2));

  const allDeviceTotals = devices.map((device) => {
    const totals = getDevicePeriodTotalGb(device, period);
    return { device, ...totals };
  });
  const grandTotal = allDeviceTotals.reduce((s, row) => s + row.totalGb, 0);

  const deviceBreakdown: DeviceUsageSummaryRow[] = allDeviceTotals
    .sort((a, b) => b.totalGb - a.totalGb)
    .map((row) => ({
      ...row,
      sharePercent: grandTotal > 0 ? Math.round((row.totalGb / grandTotal) * 100) : 0,
    }));

  const peakBucket = series.reduce(
    (best, p) => {
      const combined = Number((p.downloadGb + p.uploadGb).toFixed(2));
      return combined > best.totalGb ? { label: p.label, totalGb: combined } : best;
    },
    { label: series[0]?.label ?? '-', totalGb: 0 }
  );

  return {
    period,
    totalDownloadGb,
    totalUploadGb,
    totalGb,
    series,
    deviceBreakdown,
    peakBucket,
  };
}

export function exportUsageCsv(
  devices: ConnectedDevice[],
  period: UsageReportPeriod
): string {
  const report = computeDataUsageReport(devices, period, 'all');
  const header = ['الجهاز', 'الشركة', 'عنوان IP', 'عنوان MAC', 'الحالة', 'التحميل (GB)', 'الرفع (GB)', 'الإجمالي (GB)', 'النسبة (%)'];
  const rows = report.deviceBreakdown.map((row) => [
    `"${row.device.name.replace(/"/g, '""')}"`,
    `"${row.device.vendor}"`,
    row.device.ip,
    row.device.mac,
    row.device.status === 'connected' ? 'متصل' : 'محظور',
    row.downloadGb.toFixed(2),
    row.uploadGb.toFixed(2),
    row.totalGb.toFixed(2),
    `${row.sharePercent}%`,
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export interface IncomingAttemptOutcome {
  state: NetworkState;
  notification: {
    id: string;
    title: string;
    detail: string;
    requestId?: string;
    severity: 'info' | 'warning' | 'critical';
  };
}

export function handleIncomingDeviceAttempt(
  state: NetworkState,
  attempt: Omit<PendingDeviceRequest, 'id' | 'requestedAt'>,
  timestampLabel = 'الآن'
): IncomingAttemptOutcome {
  const id = `req-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const policy = state.security.accessPolicy;

  if (policy === 'strict_block') {
    const blockedDevice: ConnectedDevice = {
      id: `dev-blk-${Date.now()}`,
      name: attempt.name,
      vendor: attempt.vendor,
      type: attempt.type,
      ip: attempt.ip,
      mac: attempt.mac,
      band: attempt.band,
      signalDbm: attempt.signalDbm,
      status: 'blocked',
      downloadMbps: 0,
      uploadMbps: 0,
      speedLimitMbps: null,
      priority: false,
      connectedSince: 'محظور تلقائياً',
      lastSeen: timestampLabel,
      dailyUsage: createDefaultUsageForNewDevice().dailyUsage.map((p) => ({
        ...p,
        downloadGb: 0,
        uploadGb: 0,
      })),
      weeklyUsage: createDefaultUsageForNewDevice().weeklyUsage.map((p) => ({
        ...p,
        downloadGb: 0,
        uploadGb: 0,
      })),
    };
    const event = {
      id: `evt-${Date.now()}`,
      timestamp: timestampLabel,
      severity: 'critical' as const,
      title: `حظر تلقائي لجهاز جديد: ${attempt.name}`,
      detail: `تم منع العنوان ${attempt.mac} تلقائياً وفق سياسة الحظر الصارم.`,
      mac: attempt.mac,
    };
    return {
      state: {
        ...state,
        devices: state.devices.some((d) => d.mac === attempt.mac)
          ? state.devices
          : [blockedDevice, ...state.devices],
        securityEvents: [event, ...state.securityEvents].slice(0, 30),
      },
      notification: {
        id: event.id,
        title: event.title,
        detail: event.detail,
        severity: 'critical',
      },
    };
  }

  if (policy === 'allow_notify') {
    const allowedDevice: ConnectedDevice = {
      id: `dev-new-${Date.now()}`,
      name: attempt.name,
      vendor: attempt.vendor,
      type: attempt.type,
      ip: attempt.ip,
      mac: attempt.mac,
      band: attempt.band,
      signalDbm: attempt.signalDbm,
      status: 'connected',
      downloadMbps: 8.4,
      uploadMbps: 2.1,
      speedLimitMbps: null,
      priority: false,
      connectedSince: timestampLabel,
      lastSeen: timestampLabel,
      ...createDefaultUsageForNewDevice(),
    };
    const event = {
      id: `evt-${Date.now()}`,
      timestamp: timestampLabel,
      severity: 'info' as const,
      title: `اتصل جهاز جديد: ${attempt.name}`,
      detail: `انضم الجهاز (${attempt.mac}) إلى نطاق ${attempt.band}. يمكنك حظره في أي وقت.`,
      mac: attempt.mac,
    };
    return {
      state: {
        ...state,
        devices: state.devices.some((d) => d.mac === attempt.mac)
          ? state.devices
          : [allowedDevice, ...state.devices],
        securityEvents: [event, ...state.securityEvents].slice(0, 30),
      },
      notification: {
        id: event.id,
        title: event.title,
        detail: event.detail,
        severity: 'info',
      },
    };
  }

  // Default: require_approval
  const request: PendingDeviceRequest = {
    ...attempt,
    id,
    requestedAt: timestampLabel,
  };
  const event = {
    id: `evt-${Date.now()}`,
    timestamp: timestampLabel,
    severity: 'warning' as const,
    title: `محاولة اتصال جهاز جديد: ${attempt.name}`,
    detail: `الجهاز (${attempt.mac}) بانتظار قرارك بالسماح أو الحظر.`,
    mac: attempt.mac,
  };

  return {
    state: {
      ...state,
      pendingRequests: [
        request,
        ...state.pendingRequests.filter((r) => r.mac !== attempt.mac),
      ],
      securityEvents: [event, ...state.securityEvents].slice(0, 30),
    },
    notification: {
      id: event.id,
      title: `تنبيه أمني: محاولة اتصال من ${attempt.name}`,
      detail: `العنوان ${attempt.mac} · نطاق ${attempt.band}`,
      requestId: request.id,
      severity: 'warning',
    },
  };
}

export function resolvePendingDevice(
  state: NetworkState,
  requestId: string,
  decision: 'allow' | 'block',
  timestampLabel = 'الآن'
): NetworkState {
  const req = state.pendingRequests.find((r) => r.id === requestId);
  if (!req) return state;

  const remaining = state.pendingRequests.filter((r) => r.id !== requestId);
  const newDevice: ConnectedDevice = {
    id: `dev-${decision}-${Date.now()}`,
    name: req.name,
    vendor: req.vendor,
    type: req.type,
    ip: req.ip,
    mac: req.mac,
    band: req.band,
    signalDbm: req.signalDbm,
    status: decision === 'allow' ? 'connected' : 'blocked',
    downloadMbps: decision === 'allow' ? 9.6 : 0,
    uploadMbps: decision === 'allow' ? 2.4 : 0,
    speedLimitMbps: null,
    priority: false,
    connectedSince: decision === 'allow' ? timestampLabel : 'محظور الآن',
    lastSeen: timestampLabel,
    ...(decision === 'allow'
      ? createDefaultUsageForNewDevice()
      : {
          dailyUsage: createDefaultUsageForNewDevice().dailyUsage.map((p) => ({
            ...p,
            downloadGb: 0,
            uploadGb: 0,
          })),
          weeklyUsage: createDefaultUsageForNewDevice().weeklyUsage.map((p) => ({
            ...p,
            downloadGb: 0,
            uploadGb: 0,
          })),
        }),
  };

  const event = {
    id: `evt-${Date.now()}`,
    timestamp: timestampLabel,
    severity: decision === 'allow' ? ('info' as const) : ('critical' as const),
    title:
      decision === 'allow'
        ? `تم السماح باتصال ${req.name}`
        : `تم حظر ${req.name} بشكل دائم`,
    detail:
      decision === 'allow'
        ? `تمت إضافة الجهاز (${req.mac}) إلى الأجهزة الموثوقة.`
        : `تمت إضافة العنوان (${req.mac}) إلى قائمة الحظر.`,
    mac: req.mac,
  };

  const existingIndex = state.devices.findIndex((d) => d.mac === req.mac);
  const nextDevices =
    existingIndex >= 0
      ? state.devices.map((d, idx) => (idx === existingIndex ? newDevice : d))
      : [newDevice, ...state.devices];

  return {
    ...state,
    devices: nextDevices,
    pendingRequests: remaining,
    securityEvents: [event, ...state.securityEvents].slice(0, 30),
  };
}

export interface SecurityCheckItem {
  id: string;
  label: string;
  description: string;
  passed: boolean;
}

export function computeSecurityPosture(
  wifi: WifiConfig,
  security: SecurityConfig
): {
  checks: SecurityCheckItem[];
  passedCount: number;
  totalCount: number;
  levelLabel: string;
} {
  const strongPass =
    wifi.security !== 'OPEN' && evaluatePasswordStrength(wifi.password).score >= 3;
  const modernEncryption =
    wifi.security === 'WPA3-Personal' || wifi.security === 'WPA2/WPA3-Mixed';
  const strictAccess =
    security.accessPolicy === 'require_approval' ||
    security.accessPolicy === 'strict_block';

  const checks: SecurityCheckItem[] = [
    {
      id: 'encryption',
      label: 'تشفير WPA3 الحديث',
      description: 'يمنع هجمات التقاط المصافحة وتخمين كلمة المرور دون اتصال.',
      passed: modernEncryption,
    },
    {
      id: 'password',
      label: 'كلمة مرور قوية ومعقدة',
      description: 'كلمة مرور من 12+ حرفاً تحتوي أرقاماً ورموزاً وأحرفاً كبيرة.',
      passed: strongPass,
    },
    {
      id: 'wps',
      label: 'تعطيل ثغرة WPS',
      description: 'يغلق أشهر ثغرة لاختراق أجهزة الراوتر عبر رمز PIN المكون من 8 أرقام.',
      passed: security.wpsDisabled,
    },
    {
      id: 'pmf',
      label: 'حماية إطارات الإدارة (802.11w PMF)',
      description: 'يصد هجمات فصل الأجهزة الإجباري (Deauth) والشبكات المزيفة (Evil Twin).',
      passed: Boolean(security.pmfRequired),
    },
    {
      id: 'access-guard',
      label: 'حارس الأجهزة الجديدة',
      description: 'يمنع أي جهاز غريب من الاتصال دون موافقتك الفورية أو يحظره تلقائياً.',
      passed: strictAccess,
    },
    {
      id: 'tamper-lock',
      label: 'قفل التحكم والإعدادات وحظر الأجهزة (PIN + 3 محاولات)',
      description:
        'يمنع أي شخص آخر من تغيير اسم الشبكة أو الـ IP أو كلمة المرور أو حظر الأجهزة مع قفل تلقائي بعد 3 محاولات خاطئة.',
      passed: security.antiTamperLockEnabled,
    },
    {
      id: 'remote-admin',
      label: 'إغلاق التحكم عن بُعد (حصر الإدارة بالشبكة المحلية)',
      description:
        'يغلق منفذ الإدارة الخارجي (WAN Admin) لمنع أي محاولة وصول أو اختراق للوحة التحكم من خارج الشبكة.',
      passed: security.remoteAdminDisabled !== false,
    },
    {
      id: 'upnp',
      label: 'تعطيل ثغرة UPnP وفتح المنافذ التلقائي',
      description:
        'يمنع البرامج والأجهزة المخترقة من فتح منافذ خلفية تلقائياً عبر الراوتر.',
      passed: security.upnpDisabled !== false,
    },
    {
      id: 'dns-isolation',
      label: 'عزل الأجهزة (ARP Guard) وDNS المشفر (DoH)',
      description:
        'يمنع التجسس الجانبي وهجمات MITM وتسميم أسماء النطاقات داخل الشبكة.',
      passed:
        Boolean(security.clientIsolationEnabled) &&
        security.dnsProtectionEnabled !== false,
    },
    {
      id: 'hidden-ssid',
      label: 'إخفاء بث اسم الشبكة (SSID)',
      description: 'يخفي الشبكة عن قوائم البحث العامة للمتطفلين المحيطين.',
      passed: wifi.hidden,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const totalCount = checks.length;
  const levelLabel =
    passedCount === totalCount
      ? 'حصن مغلق (تحصين أقصى)'
      : passedCount >= 7
      ? 'حماية عالية'
      : passedCount >= 4
      ? 'حماية متوسطة'
      : 'بحاجة لتحصين فوري';

  return { checks, passedCount, totalCount, levelLabel };
}

export interface SpeedQualityVerdict {
  tier: 'excellent' | 'good' | 'fair' | 'slow';
  title: string;
  description: string;
  streaming4k: boolean;
  onlineGaming: boolean;
  videoCalls: boolean;
}

export function classifySpeedQuality(
  downloadMbps: number,
  pingMs: number
): SpeedQualityVerdict {
  if (downloadMbps >= 100 && pingMs <= 30) {
    return {
      tier: 'excellent',
      title: 'أداء فائق ومستقر',
      description:
        'مناسب للبث بدقة 4K على عدة أجهزة والألعاب التنافسية ومكالمات الفيديو دون تقطيع.',
      streaming4k: true,
      onlineGaming: true,
      videoCalls: true,
    };
  }
  if (downloadMbps >= 40 && pingMs <= 60) {
    return {
      tier: 'good',
      title: 'أداء جيد جداً',
      description: 'يدعم البث عالي الدقة والعمل عن بُعد ومكالمات الفيديو بسلاسة.',
      streaming4k: true,
      onlineGaming: pingMs <= 45,
      videoCalls: true,
    };
  }
  if (downloadMbps >= 15) {
    return {
      tier: 'fair',
      title: 'أداء متوسط',
      description:
        'مناسب للتصفح اليومي ومشاهدة الفيديو بدقة HD؛ قد يتأثر عند تعدد الأجهزة.',
      streaming4k: false,
      onlineGaming: false,
      videoCalls: true,
    };
  }
  return {
    tier: 'slow',
    title: 'سرعة منخفضة',
    description:
      'يُنصح بتقييد سرعة الأجهزة المستهلكة للبيانات أو التحويل إلى نطاق 5GHz.',
    streaming4k: false,
    onlineGaming: false,
    videoCalls: false,
  };
}

export function applyDeviceAction(
  devices: ConnectedDevice[],
  action: DeviceAction
): ConnectedDevice[] {
  switch (action.type) {
    case 'block':
      return devices.map((d) =>
        d.id === action.id
          ? {
              ...d,
              status: 'blocked',
              downloadMbps: 0,
              uploadMbps: 0,
              priority: false,
              lastSeen: 'تم الحظر الآن',
            }
          : d
      );
    case 'unblock':
      return devices.map((d) =>
        d.id === action.id
          ? {
              ...d,
              status: 'connected',
              downloadMbps: d.downloadMbps > 0 ? d.downloadMbps : 6.4,
              uploadMbps: d.uploadMbps > 0 ? d.uploadMbps : 1.8,
              connectedSince: 'الآن',
              lastSeen: 'الآن',
            }
          : d
      );
    case 'setLimit':
      return devices.map((d) =>
        d.id === action.id
          ? {
              ...d,
              speedLimitMbps:
                action.limitMbps !== null && action.limitMbps > 0
                  ? Math.round(action.limitMbps)
                  : null,
            }
          : d
      );
    case 'togglePriority':
      return devices.map((d) =>
        d.id === action.id && d.status === 'connected'
          ? { ...d, priority: !d.priority }
          : d
      );
    case 'toggleSleepExempt':
      return devices.map((d) =>
        d.id === action.id
          ? { ...d, exemptFromSleep: !d.exemptFromSleep }
          : d
      );
    case 'setDeviceSchedule':
      return devices.map((d) =>
        d.id === action.id
          ? { ...d, sleepSchedule: action.schedule }
          : d
      );
    case 'rename': {
      const trimmed = action.name.trim();
      if (!trimmed) return devices;
      return devices.map((d) =>
        d.id === action.id
          ? {
              ...d,
              name: trimmed,
              type: action.deviceType ?? d.type,
            }
          : d
      );
    }
    case 'remove':
      return devices.filter((d) => d.id !== action.id);
    case 'add':
      if (devices.some((d) => d.mac === action.device.mac)) {
        return devices;
      }
      return [action.device, ...devices];
    default:
      return devices;
  }
}

export function formatSignalQuality(dbm: number): { label: string; bars: 1 | 2 | 3 | 4 } {
  if (dbm >= -55) return { label: 'ممتازة', bars: 4 };
  if (dbm >= -65) return { label: 'جيدة', bars: 3 };
  if (dbm >= -75) return { label: 'متوسطة', bars: 2 };
  return { label: 'ضعيفة', bars: 1 };
}

export function generateStrongPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!';
  const all = upper + lower + digits + symbols;
  const required = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    symbols[Math.floor(Math.random() * symbols.length)],
  ];
  const rest: string[] = [];
  for (let i = required.length; i < length; i++) {
    rest.push(all[Math.floor(Math.random() * all.length)]);
  }
  return [...required, ...rest].sort(() => Math.random() - 0.5).join('');
}
