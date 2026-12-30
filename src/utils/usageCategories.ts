import { ConnectedDevice, DeviceType, UsageReportPeriod } from '../types/network';
import { getDevicePeriodTotalGb } from './networkLogic';

export type UsageCategoryId = 'streaming' | 'browsing' | 'gaming' | 'smart_home';

export interface UsageCategorySlice {
  id: string;
  label: string;
  description: string;
  color: string;
  darkColor: string;
  totalGb: number;
  downloadGb: number;
  uploadGb: number;
  sharePercent: number;
  topDeviceName: string;
}

const APP_CATEGORY_META: Record<
  UsageCategoryId,
  { label: string; description: string; color: string; darkColor: string }
> = {
  streaming: {
    label: 'بث الفيديو والمحتوى',
    description: 'YouTube، Netflix، البث بدقة 4K، والمنصات المرئية',
    color: '#2563EB',
    darkColor: '#3B82F6',
  },
  browsing: {
    label: 'تصفح وعمل عن بُعد',
    description: 'تصفح الويب، الاجتماعات السحابية، البريد، والتحديثات',
    color: '#0D9488',
    darkColor: '#14B8A6',
  },
  gaming: {
    label: 'ألعاب أونلاين وتحميلات',
    description: 'ألعاب الشبكة التنافسية، تحديثات الألعاب، والبث التفاعلي',
    color: '#7C3AED',
    darkColor: '#8B5CF6',
  },
  smart_home: {
    label: 'أجهزة ذكية ومراقبة',
    description: 'كاميرات الأمن، النسخ السحابي، وأجهزة المنزل الذكي (IoT)',
    color: '#D97706',
    darkColor: '#F59E0B',
  },
};

const DEVICE_CATEGORY_WEIGHTS: Record<DeviceType, Record<UsageCategoryId, number>> = {
  tv: { streaming: 0.86, browsing: 0.08, gaming: 0.02, smart_home: 0.04 },
  console: { streaming: 0.22, browsing: 0.06, gaming: 0.72, smart_home: 0.0 },
  laptop: { streaming: 0.26, browsing: 0.62, gaming: 0.08, smart_home: 0.04 },
  phone: { streaming: 0.42, browsing: 0.4, gaming: 0.14, smart_home: 0.04 },
  tablet: { streaming: 0.52, browsing: 0.34, gaming: 0.12, smart_home: 0.02 },
  iot: { streaming: 0.05, browsing: 0.05, gaming: 0.0, smart_home: 0.9 },
};

const DEVICE_TYPE_META: Record<
  DeviceType,
  { label: string; description: string; color: string; darkColor: string }
> = {
  tv: {
    label: 'التلفاز الذكي',
    description: 'أجهزة العرض والبث المنزلي بدقة عالية',
    color: '#2563EB',
    darkColor: '#3B82F6',
  },
  laptop: {
    label: 'الحواسيب المحمولة',
    description: 'أجهزة العمل والدراسة والمكالمات المرئية',
    color: '#0D9488',
    darkColor: '#14B8A6',
  },
  console: {
    label: 'منصات الألعاب',
    description: 'أجهزة PlayStation وXbox وتحديثات الألعاب',
    color: '#7C3AED',
    darkColor: '#8B5CF6',
  },
  phone: {
    label: 'الهواتف الذكية',
    description: 'الهواتف المحمولة وتطبيقات التواصل اليومية',
    color: '#0284C7',
    darkColor: '#38BDF8',
  },
  tablet: {
    label: 'الأجهزة اللوحية',
    description: 'أجهزة الآيباد والتابلت للدراسة والترفيه',
    color: '#EC4899',
    darkColor: '#F472B6',
  },
  iot: {
    label: 'كاميرات وأجهزة IoT',
    description: 'كاميرات المراقبة والمستشعرات الذكية',
    color: '#D97706',
    darkColor: '#F59E0B',
  },
};

export function computeAppCategoryBreakdown(
  devices: ConnectedDevice[],
  period: UsageReportPeriod
): UsageCategorySlice[] {
  const acc: Record<
    UsageCategoryId,
    { dl: number; ul: number; topDevice: string; topDeviceGb: number }
  > = {
    streaming: { dl: 0, ul: 0, topDevice: '—', topDeviceGb: 0 },
    browsing: { dl: 0, ul: 0, topDevice: '—', topDeviceGb: 0 },
    gaming: { dl: 0, ul: 0, topDevice: '—', topDeviceGb: 0 },
    smart_home: { dl: 0, ul: 0, topDevice: '—', topDeviceGb: 0 },
  };

  for (const device of devices) {
    const totals = getDevicePeriodTotalGb(device, period);
    const weights = DEVICE_CATEGORY_WEIGHTS[device.type] ?? DEVICE_CATEGORY_WEIGHTS.phone;

    (Object.keys(acc) as UsageCategoryId[]).forEach((cat) => {
      const w = weights[cat];
      const contribDl = totals.downloadGb * w;
      const contribUl = totals.uploadGb * w;
      const contribTotal = contribDl + contribUl;
      acc[cat].dl += contribDl;
      acc[cat].ul += contribUl;
      if (contribTotal > acc[cat].topDeviceGb) {
        acc[cat].topDeviceGb = contribTotal;
        acc[cat].topDevice = device.name;
      }
    });
  }

  const grandTotal = (Object.keys(acc) as UsageCategoryId[]).reduce(
    (sum, cat) => sum + acc[cat].dl + acc[cat].ul,
    0
  );

  return (Object.keys(acc) as UsageCategoryId[])
    .map((cat) => {
      const downloadGb = Number(acc[cat].dl.toFixed(2));
      const uploadGb = Number(acc[cat].ul.toFixed(2));
      const totalGb = Number((downloadGb + uploadGb).toFixed(2));
      return {
        id: cat,
        ...APP_CATEGORY_META[cat],
        downloadGb,
        uploadGb,
        totalGb,
        sharePercent: grandTotal > 0 ? Math.round((totalGb / grandTotal) * 100) : 0,
        topDeviceName: acc[cat].topDevice,
      };
    })
    .filter((item) => item.totalGb > 0)
    .sort((a, b) => b.totalGb - a.totalGb);
}

export function computeDeviceTypeBreakdown(
  devices: ConnectedDevice[],
  period: UsageReportPeriod
): UsageCategorySlice[] {
  const map = new Map<
    DeviceType,
    { dl: number; ul: number; topDevice: string; topDeviceGb: number }
  >();

  for (const device of devices) {
    const totals = getDevicePeriodTotalGb(device, period);
    const existing = map.get(device.type) ?? {
      dl: 0,
      ul: 0,
      topDevice: '—',
      topDeviceGb: 0,
    };
    existing.dl += totals.downloadGb;
    existing.ul += totals.uploadGb;
    if (totals.totalGb > existing.topDeviceGb) {
      existing.topDeviceGb = totals.totalGb;
      existing.topDevice = device.name;
    }
    map.set(device.type, existing);
  }

  let grandTotal = 0;
  for (const v of map.values()) {
    grandTotal += v.dl + v.ul;
  }

  return Array.from(map.entries())
    .map(([type, v]) => {
      const downloadGb = Number(v.dl.toFixed(2));
      const uploadGb = Number(v.ul.toFixed(2));
      const totalGb = Number((downloadGb + uploadGb).toFixed(2));
      return {
        id: type,
        ...DEVICE_TYPE_META[type],
        downloadGb,
        uploadGb,
        totalGb,
        sharePercent: grandTotal > 0 ? Math.round((totalGb / grandTotal) * 100) : 0,
        topDeviceName: v.topDevice,
      };
    })
    .filter((item) => item.totalGb > 0)
    .sort((a, b) => b.totalGb - a.totalGb);
}
