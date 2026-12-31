import { NetworkState } from '../types/network';

export type RouterRestartPhase = 'confirm' | 'running' | 'done';

export type RouterPowerAction = 'restart' | 'shutdown' | 'power_on';

export interface RestartStage {
  id: string;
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

export const ROUTER_SHUTDOWN_STAGES: RestartStage[] = [
  {
    id: 'shutdown-save',
    title: 'حفظ الإعدادات وقواعد الحماية في الذاكرة الدائمة',
    detail: 'تأمين كلمة المرور والقائمة البيضاء والمحظورة وسجل الأمان قبل الإيقاف.',
    durationMs: 600,
  },
  {
    id: 'shutdown-sessions',
    title: 'فصل جميع الأجهزة المتصلة وإنهاء جلسات الشبكة',
    detail: 'إرسال إشعار إنهاء آمن للاتصالات النشطة وإيقاف خدمة DHCP.',
    durationMs: 750,
  },
  {
    id: 'shutdown-radios',
    title: 'إيقاف هوائيات البث 2.4GHz و5GHz وشبكة الضيوف',
    detail: 'قطع الإشارة اللاسلكية بالكامل وإيقاف استقبال طلبات الاتصال الجديدة.',
    durationMs: 750,
  },
  {
    id: 'shutdown-halt',
    title: 'إيقاف تشغيل نظام الراوتر بالكامل',
    detail: 'تم وضع الجهاز في حالة الإيقاف الكامل وتصفير عداد التشغيل.',
    durationMs: 600,
  },
];

export const ROUTER_POWER_ON_STAGES: RestartStage[] = [
  {
    id: 'boot-kernel',
    title: 'إقلاع نظام الراوتر وفحص سلامة الإعدادات',
    detail: 'تحميل الإعدادات المحفوظة والتحقق من سلامة الذاكرة الداخلية.',
    durationMs: 600,
  },
  {
    id: 'boot-security',
    title: 'تفعيل جدار الحماية وقواعد فحص التسلل (SPI/IDS)',
    detail: 'تطبيق القائمة البيضاء والمحظورة وسياسة التحكم بالوصول قبل البث.',
    durationMs: 700,
  },
  {
    id: 'boot-radios',
    title: 'تشغيل هوائيات البث اللاسلكي وخدمة DHCP',
    detail: 'إطلاق نطاقات الواي فاي وتوزيع عناوين IP المحلية تلقائياً.',
    durationMs: 800,
  },
  {
    id: 'boot-ready',
    title: 'استعادة اتصال الأجهزة الموثوقة وتأكيد الجاهزية',
    detail: 'الشبكة متصلة الآن وجاهزة للاستخدام مع إعادة ضبط عداد التشغيل.',
    durationMs: 600,
  },
];

export function getStagesForPowerAction(action: RouterPowerAction): RestartStage[] {
  if (action === 'shutdown') return ROUTER_SHUTDOWN_STAGES;
  if (action === 'power_on') return ROUTER_POWER_ON_STAGES;
  return ROUTER_RESTART_STAGES;
}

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
