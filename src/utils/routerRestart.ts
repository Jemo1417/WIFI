import { NetworkState } from '../types/network';

export type RouterRestartPhase = 'confirm' | 'running' | 'done';

export interface RestartStage {
  id: 'disconnect' | 'flush' | 'radio' | 'verify';
  title: string;
  detail: string;
  durationMs: number;
}

export interface RestartImpactSummary {
  ssid: string;
  gatewayIp: string;
  routerModel: string;
  activeBandsLabel: string;
  connectedDevicesCount: number;
  blockedDevicesCount: number;
  firewallActive: boolean;
  hiddenNetwork: boolean;
}

export const ROUTER_RESTART_STAGES: RestartStage[] = [
  {
    id: 'disconnect',
    title: 'إيقاف البث اللاسلكي وفصل الجلسات المؤقتة',
    detail: 'إنهاء الجلسات الخاملة وحفظ حالة القائمة البيضاء والمحظورة بأمان.',
    durationMs: 700,
  },
  {
    id: 'flush',
    title: 'تفريغ ذاكرة DNS وARP وتنشيط جدار الحماية',
    detail: 'مسح السجلات المؤقتة وإعادة تهيئة قواعد فحص التسلل (SPI/IDS).',
    durationMs: 850,
  },
  {
    id: 'radio',
    title: 'إعادة تشغيل هوائيات البث وتجديد DHCP',
    detail: 'إعادة إطلاق نطاقات الواي فاي وتوزيع عناوين IP المحلية بنظافة.',
    durationMs: 900,
  },
  {
    id: 'verify',
    title: 'إعادة ربط الأجهزة الموثوقة والتحقق من الاستقرار',
    detail: 'استعادة الاتصال التلقائي للأجهزة المصرح بها وتصفير عداد التشغيل.',
    durationMs: 650,
  },
];

export function computeRestartImpactSummary(
  state: NetworkState,
  connectedCountOverride?: number
): RestartImpactSummary {
  const connectedDevicesCount =
    connectedCountOverride ??
    state.devices.filter((d) => d.status === 'connected').length;
  const blockedDevicesCount = state.devices.filter((d) => d.status === 'blocked').length;

  const bands: string[] = [];
  if (state.wifi.band24Enabled) bands.push('2.4GHz');
  if (state.wifi.band5Enabled) bands.push('5GHz');

  return {
    ssid: state.wifi.ssid,
    gatewayIp: state.gatewayIp,
    routerModel: state.routerModel,
    activeBandsLabel: bands.length > 0 ? bands.join(' / ') : 'معطلة',
    connectedDevicesCount,
    blockedDevicesCount,
    firewallActive: state.security.firewallIdsEnabled !== false,
    hiddenNetwork: state.wifi.hidden,
  };
}

export function getRestartProgressPercent(
  phase: RouterRestartPhase,
  completedSteps: number,
  totalSteps: number = ROUTER_RESTART_STAGES.length
): number {
  if (phase === 'confirm') return 0;
  if (phase === 'done') return 100;
  if (totalSteps <= 0) return 0;
  const clamped = Math.max(0, Math.min(totalSteps, completedSteps));
  return Math.round((clamped / totalSteps) * 100);
}

export function formatRestartTimestamp(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
