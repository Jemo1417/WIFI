import { DayOfWeekKey, WifiScheduleRule } from '../types/network';

export const DAY_ORDER: DayOfWeekKey[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];

export const DAY_LABELS: Record<DayOfWeekKey, string> = {
  sat: 'السبت',
  sun: 'الأحد',
  mon: 'الاثنين',
  tue: 'الثلاثاء',
  wed: 'الأربعاء',
  thu: 'الخميس',
  fri: 'الجمعة',
};

const JS_DAY_TO_KEY: DayOfWeekKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function dateToDayKey(date: Date): DayOfWeekKey {
  return JS_DAY_TO_KEY[date.getDay()];
}

export function getPreviousDayKey(day: DayOfWeekKey): DayOfWeekKey {
  const idx = DAY_ORDER.indexOf(day);
  return DAY_ORDER[(idx - 1 + DAY_ORDER.length) % DAY_ORDER.length];
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isOvernightRule(startTime: string, endTime: string): boolean {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null) return false;
  return start > end;
}

export function formatScheduleDuration(startTime: string, endTime: string): string {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null || start === end) return '—';
  const totalMinutes = end > start ? end - start : 24 * 60 - start + end;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours} س ${mins} د`;
  if (hours > 0) return `${hours} ساعات`;
  return `${mins} دقيقة`;
}

export interface ScheduleValidationResult {
  valid: boolean;
  errors: {
    name?: string;
    time?: string;
    days?: string;
  };
}

export function validateScheduleRule(
  rule: Pick<WifiScheduleRule, 'name' | 'startTime' | 'endTime' | 'days'>
): ScheduleValidationResult {
  const errors: ScheduleValidationResult['errors'] = {};
  if (!rule.name.trim()) {
    errors.name = 'يرجى إدخال اسم للجدول الزمني (مثال: ساعات النوم).';
  }
  const start = parseTimeToMinutes(rule.startTime);
  const end = parseTimeToMinutes(rule.endTime);
  if (start === null || end === null) {
    errors.time = 'يرجى اختيار وقت بداية ونهاية صحيحين.';
  } else if (start === end) {
    errors.time = 'وقت النهاية يجب أن يختلف عن وقت البداية.';
  }
  if (!rule.days || rule.days.length === 0) {
    errors.days = 'يرجى اختيار يوم واحد على الأقل لتطبيق الجدول.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function isTimeWithinRule(
  rule: WifiScheduleRule,
  dayKey: DayOfWeekKey,
  minutesOfDay: number,
  previousDayKey: DayOfWeekKey = getPreviousDayKey(dayKey)
): boolean {
  if (!rule.enabled) return false;
  const start = parseTimeToMinutes(rule.startTime);
  const end = parseTimeToMinutes(rule.endTime);
  if (start === null || end === null || start === end) return false;

  if (start < end) {
    // Same-day pause window (e.g. 14:00 -> 17:00)
    return rule.days.includes(dayKey) && minutesOfDay >= start && minutesOfDay < end;
  }

  // Overnight wrap-around pause window (e.g. 23:30 -> 06:30)
  const inLateNightPart = rule.days.includes(dayKey) && minutesOfDay >= start;
  const inEarlyMorningPart = rule.days.includes(previousDayKey) && minutesOfDay < end;
  return inLateNightPart || inEarlyMorningPart;
}

export interface ScheduleEvaluation {
  isPausedBySchedule: boolean;
  activeRule: WifiScheduleRule | null;
  pausedScope: WifiScheduleRule['applyTo'] | null;
  overridden: boolean;
  activeRulesCount: number;
}

export function evaluateActiveSchedule(
  schedules: WifiScheduleRule[],
  dayKey: DayOfWeekKey,
  minutesOfDay: number,
  manualOverride = false
): ScheduleEvaluation {
  const prevDay = getPreviousDayKey(dayKey);
  const enabledRules = schedules.filter((r) => r.enabled);
  const matched =
    enabledRules.find((rule) => isTimeWithinRule(rule, dayKey, minutesOfDay, prevDay)) ?? null;

  if (!matched) {
    return {
      isPausedBySchedule: false,
      activeRule: null,
      pausedScope: null,
      overridden: false,
      activeRulesCount: enabledRules.length,
    };
  }

  if (manualOverride) {
    return {
      isPausedBySchedule: false,
      activeRule: matched,
      pausedScope: null,
      overridden: true,
      activeRulesCount: enabledRules.length,
    };
  }

  return {
    isPausedBySchedule: true,
    activeRule: matched,
    pausedScope: matched.applyTo,
    overridden: false,
    activeRulesCount: enabledRules.length,
  };
}

export function computeHourlyPauseMap(
  schedules: WifiScheduleRule[],
  dayKey: DayOfWeekKey
): boolean[] {
  const prevDay = getPreviousDayKey(dayKey);
  return Array.from({ length: 24 }, (_, hour) => {
    const midHourMinutes = hour * 60 + 30;
    return schedules.some((rule) =>
      isTimeWithinRule(rule, dayKey, midHourMinutes, prevDay)
    );
  });
}

export function isDeviceExemptFromSleep(device: {
  type: string;
  exemptFromSleep?: boolean;
}): boolean {
  return Boolean(device.exemptFromSleep || device.type === 'iot');
}

export function isTimeWithinDeviceSchedule(
  schedule: { enabled: boolean; startTime: string; endTime: string; days: DayOfWeekKey[] } | undefined,
  dayKey: DayOfWeekKey,
  minutesOfDay: number,
  previousDayKey: DayOfWeekKey = getPreviousDayKey(dayKey)
): boolean {
  if (!schedule || !schedule.enabled) return false;
  return isTimeWithinRule(
    {
      id: 'device-local',
      name: 'device-local',
      enabled: schedule.enabled,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      days: schedule.days,
      applyTo: 'all',
    },
    dayKey,
    minutesOfDay,
    previousDayKey
  );
}

export type DeviceRuntimeStatus =
  | 'connected'
  | 'connected_exempt'
  | 'paused_global_sleep'
  | 'paused_device_sleep'
  | 'blocked'
  | 'wifi_off';

export function evaluateDeviceRuntimeStatus(
  device: {
    status: string;
    type: string;
    exemptFromSleep?: boolean;
    sleepSchedule?: { enabled: boolean; startTime: string; endTime: string; days: DayOfWeekKey[] };
  },
  wifiMasterEnabled: boolean,
  globalEval: ScheduleEvaluation,
  dayKey: DayOfWeekKey,
  minutesOfDay: number
): DeviceRuntimeStatus {
  if (device.status === 'blocked') return 'blocked';
  if (!wifiMasterEnabled || device.status !== 'connected') return 'wifi_off';

  const prevDay = getPreviousDayKey(dayKey);
  if (isTimeWithinDeviceSchedule(device.sleepSchedule, dayKey, minutesOfDay, prevDay)) {
    return 'paused_device_sleep';
  }

  const globalAffectsMain =
    globalEval.isPausedBySchedule &&
    (globalEval.pausedScope === 'all' || globalEval.pausedScope === 'main');

  if (globalAffectsMain) {
    const exemptRule = globalEval.activeRule?.exemptTrustedAndCameras !== false;
    if (exemptRule && isDeviceExemptFromSleep(device)) {
      return 'connected_exempt';
    }
    return 'paused_global_sleep';
  }

  return 'connected';
}
