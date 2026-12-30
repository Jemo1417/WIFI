import React, { useState } from 'react';
import {
  Camera,
  Clock,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { ConnectedDevice, DayOfWeekKey, WifiScheduleRule } from '../types/network';
import {
  computeHourlyPauseMap,
  DAY_LABELS,
  DAY_ORDER,
  DeviceRuntimeStatus,
  evaluateActiveSchedule,
  formatScheduleDuration,
  isDeviceExemptFromSleep,
  isOvernightRule,
  validateScheduleRule,
} from '../utils/scheduleLogic';
import { PinAttemptOutcome } from '../utils/pinLockLogic';
import { PinUnlockBanner } from './PinUnlockBanner';

interface ScheduleViewProps {
  schedules: WifiScheduleRule[];
  devices: ConnectedDevice[];
  deviceRuntimeMap: Record<string, DeviceRuntimeStatus>;
  isLocked: boolean;
  failedAttempts: number;
  remainingLockSeconds: number;
  onUnlockWithPin: (pin: string) => PinAttemptOutcome;
  manualOverride: boolean;
  simulatedDay: DayOfWeekKey;
  simulatedTime: string | null;
  currentDayKey: DayOfWeekKey;
  currentMinutesOfDay: number;
  onAddSchedule: (rule: WifiScheduleRule) => void;
  onToggleSchedule: (id: string) => void;
  onToggleScheduleExemption: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
  onToggleManualOverride: () => void;
  onToggleDeviceExempt: (deviceId: string) => void;
  onChangeSimulatedClock: (day: DayOfWeekKey, hhmm: string | null) => void;
  onNavigateDevices: () => void;
}

const SCOPE_LABELS: Record<WifiScheduleRule['applyTo'], string> = {
  all: 'كامل بث الواي فاي (الرئيسية + الضيوف)',
  main: 'الشبكة الرئيسية فقط',
  guest: 'شبكة الضيوف فقط',
};

const QUICK_PRESETS: Array<Omit<WifiScheduleRule, 'id'>> = [
  {
    name: 'ساعات النوم الليلية',
    enabled: true,
    startTime: '23:30',
    endTime: '06:30',
    days: ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'],
    applyTo: 'all',
    exemptTrustedAndCameras: true,
  },
  {
    name: 'وقت المذاكرة والتركيز',
    enabled: true,
    startTime: '16:00',
    endTime: '18:30',
    days: ['sun', 'mon', 'tue', 'wed', 'thu'],
    applyTo: 'all',
    exemptTrustedAndCameras: true,
  },
  {
    name: 'هدوء منتصف الليل (أيام العمل)',
    enabled: true,
    startTime: '00:00',
    endTime: '06:00',
    days: ['sun', 'mon', 'tue', 'wed', 'thu'],
    applyTo: 'main',
    exemptTrustedAndCameras: true,
  },
];

export function ScheduleView({
  schedules,
  devices,
  deviceRuntimeMap,
  isLocked,
  failedAttempts,
  remainingLockSeconds,
  onUnlockWithPin,
  manualOverride,
  simulatedDay,
  simulatedTime,
  currentDayKey,
  currentMinutesOfDay,
  onAddSchedule,
  onToggleSchedule,
  onToggleScheduleExemption,
  onDeleteSchedule,
  onToggleManualOverride,
  onToggleDeviceExempt,
  onChangeSimulatedClock,
  onNavigateDevices,
}: ScheduleViewProps) {
  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('23:00');
  const [endTime, setEndTime] = useState('06:30');
  const [days, setDays] = useState<DayOfWeekKey[]>([
    'sat',
    'sun',
    'mon',
    'tue',
    'wed',
    'thu',
    'fri',
  ]);
  const [applyTo, setApplyTo] = useState<WifiScheduleRule['applyTo']>('all');
  const [exemptTrustedAndCameras, setExemptTrustedAndCameras] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const evaluation = evaluateActiveSchedule(
    schedules,
    currentDayKey,
    currentMinutesOfDay,
    manualOverride
  );
  const hourlyMap = computeHourlyPauseMap(schedules, currentDayKey);
  const validation = validateScheduleRule({ name, startTime, endTime, days });

  const exemptDevices = devices.filter(
    (d) => d.status !== 'blocked' && isDeviceExemptFromSleep(d)
  );
  const customScheduledDevices = devices.filter((d) => d.sleepSchedule?.enabled);

  const toggleDay = (day: DayOfWeekKey) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!validation.valid || isLocked) return;

    onAddSchedule({
      id: `sch-${Date.now()}`,
      name: name.trim(),
      enabled: true,
      startTime,
      endTime,
      days: DAY_ORDER.filter((d) => days.includes(d)),
      applyTo,
      exemptTrustedAndCameras,
    });

    setName('');
    setSubmitted(false);
  };

  const currentHour = Math.floor(currentMinutesOfDay / 60);
  const currentTimeStr = `${String(currentHour).padStart(2, '0')}:${String(
    currentMinutesOfDay % 60
  ).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      {isLocked && (
        <PinUnlockBanner
          title="تعديل الجداول الزمنية واستثناءات النوم مقفل برمز PIN"
          description="أدخل الرمز السري لفتح إمكانية إضافة أو تعديل جداول إيقاف الواي فاي."
          failedAttempts={failedAttempts}
          remainingLockSeconds={remainingLockSeconds}
          onUnlockWithPin={onUnlockWithPin}
        />
      )}

      {/* Status Hero Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>الجدولة الزمنية التلقائية</span>
              <span aria-hidden="true">·</span>
              <span>
                اليوم ({DAY_LABELS[currentDayKey]}){' '}
                <span className="font-mono tabular-nums ltr-inline">{currentTimeStr}</span>
              </span>
              {simulatedTime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    وضع معاينة الوقت
                  </span>
                </>
              )}
            </div>

            <div className="mt-1.5 flex items-center gap-2.5">
              {evaluation.isPausedBySchedule ? (
                <Moon className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0" />
              ) : (
                <Sun className="h-5 w-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              )}
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {evaluation.isPausedBySchedule && evaluation.activeRule
                  ? `البث اللاسلكي متوقف تلقائياً — ${evaluation.activeRule.name}`
                  : evaluation.overridden && evaluation.activeRule
                  ? `تجاوز مؤقت مفعل أثناء «${evaluation.activeRule.name}»`
                  : 'الشبكة تعمل بشكل طبيعي خارج أوقات الإيقاف المجدولة'}
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {evaluation.isPausedBySchedule && evaluation.activeRule
                ? evaluation.activeRule.exemptTrustedAndCameras !== false
                  ? `تم إيقاف الأجهزة العادية مع إبقاء ${exemptDevices.length} أجهزة موثوقة وكاميرات متصلة، ويُستأنف البث الكامل الساعة ${evaluation.activeRule.endTime}.`
                  : `يُستأنف البث الكامل تلقائياً الساعة ${evaluation.activeRule.endTime} (${SCOPE_LABELS[evaluation.activeRule.applyTo]}).`
                : `يوجد حالياً ${evaluation.activeRulesCount} جدول نشط، مع استثناء ${exemptDevices.length} أجهزة موثوقة وكاميرات أثناء ساعات النوم.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {evaluation.activeRule && (
              <button
                type="button"
                disabled={isLocked}
                onClick={onToggleManualOverride}
                className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                  manualOverride
                    ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
              >
                {manualOverride
                  ? 'إلغاء التجاوز وإعادة الإيقاف المجدول'
                  : 'تشغيل استثنائي الآن (تجاوز الجدول)'}
              </button>
            )}
          </div>
        </div>

        {/* 24-Hour Visual Timeline Strip */}
        <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 mb-3">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              المخطط الزمني للبث خلال 24 ساعة ({DAY_LABELS[currentDayKey]})
            </span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                <span>بث نشط</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-800 dark:bg-amber-600" />
                <span>إيقاف تلقائي (مع استثناء الموثوقة والكاميرات)</span>
              </span>
            </div>
          </div>

          <div
            className="grid grid-cols-12 gap-1 sm:grid-cols-24"
            role="img"
            aria-label="مخطط ساعات التشغيل والإيقاف خلال اليوم"
          >
            {hourlyMap.map((paused, hour) => {
              const isCurrent = hour === currentHour;
              return (
                <div key={hour} className="flex flex-col items-center gap-1">
                  <div
                    title={`الساعة ${String(hour).padStart(2, '0')}:00 — ${
                      paused ? 'إيقاف تلقائي' : 'بث نشط'
                    }`}
                    className={`h-7 w-full rounded-sm transition-colors ${
                      paused
                        ? 'bg-slate-800 dark:bg-amber-600/80'
                        : 'bg-emerald-600/80 dark:bg-emerald-500/75'
                    } ${isCurrent ? 'ring-2 ring-blue-700 ring-offset-1 dark:ring-blue-400 dark:ring-offset-slate-900' : ''}`}
                  />
                  {hour % 3 === 0 ? (
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {String(hour).padStart(2, '0')}
                    </span>
                  ) : (
                    <span className="text-[10px] text-transparent select-none">0</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Interactive Time Simulator */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3 text-xs dark:bg-slate-800/70">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <Clock className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="font-medium">اختبار الجدول عند ساعة محددة:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="sim-day" className="sr-only">
                اختر اليوم للاختبار
              </label>
              <select
                id="sim-day"
                value={simulatedDay}
                onChange={(e) =>
                  onChangeSimulatedClock(
                    e.target.value as DayOfWeekKey,
                    simulatedTime ?? currentTimeStr
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {DAY_ORDER.map((d) => (
                  <option key={d} value={d}>
                    {DAY_LABELS[d]}
                  </option>
                ))}
              </select>
              <label htmlFor="sim-time" className="sr-only">
                اختر الوقت للاختبار
              </label>
              <input
                id="sim-time"
                type="time"
                value={simulatedTime ?? currentTimeStr}
                onChange={(e) => onChangeSimulatedClock(simulatedDay, e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => onChangeSimulatedClock(simulatedDay, '02:00')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                تجربة 02:00 فجراً
              </button>
              {simulatedTime && (
                <button
                  type="button"
                  onClick={() => onChangeSimulatedClock(currentDayKey, null)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 whitespace-nowrap dark:text-blue-400 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>العودة للوقت الفعلي</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Existing Schedules + Trusted/Camera Exemptions (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  الجداول الزمنية المحفوظة ({schedules.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  قم بتفعيل أو تعطيل أي جدول إيقاف تلقائي أو التحكم في استثناء الأجهزة الموثوقة
                </p>
              </div>
            </div>

            {schedules.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  لا توجد جداول زمنية لإيقاف الواي فاي حالياً
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  أضف جدولاً لساعات النوم أو اختر أحد القوالب الجاهزة من النموذج المجاور.
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {schedules.map((rule) => {
                  const overnight = isOvernightRule(rule.startTime, rule.endTime);
                  const duration = formatScheduleDuration(rule.startTime, rule.endTime);
                  const isCurrentlyActive = evaluation.activeRule?.id === rule.id;
                  const exemptOn = rule.exemptTrustedAndCameras !== false;

                  return (
                    <div
                      key={rule.id}
                      className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {rule.name}
                          </p>
                          {isCurrentlyActive && (
                            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                              · ساري الآن
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                          <span>
                            إيقاف من{' '}
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 ltr-inline">
                              {rule.startTime}
                            </span>{' '}
                            إلى{' '}
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 ltr-inline">
                              {rule.endTime}
                            </span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>المدة: {duration}</span>
                          {overnight && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-500 dark:text-slate-400">
                                يمتد لصباح اليوم التالي
                              </span>
                            </>
                          )}
                        </div>

                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {rule.days.length === 7
                            ? 'يومياً (طوال الأسبوع)'
                            : rule.days.map((d) => DAY_LABELS[d]).join('، ')}{' '}
                          <span aria-hidden="true">·</span> {SCOPE_LABELS[rule.applyTo]}
                        </p>

                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => onToggleScheduleExemption(rule.id)}
                          className={`mt-2 inline-flex items-center gap-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                            exemptOn
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>
                            {exemptOn
                              ? 'استثناء الأجهزة الموثوقة والكاميرات: مفعل'
                              : 'إيقاف كامل لجميع الأجهزة دون استثناء'}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          role="switch"
                          disabled={isLocked}
                          aria-checked={rule.enabled}
                          aria-label={`تفعيل أو تعطيل جدول ${rule.name}`}
                          onClick={() => onToggleSchedule(rule.id)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                            rule.enabled
                              ? 'bg-blue-700 dark:bg-blue-600'
                              : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                              rule.enabled ? '-translate-x-6' : '-translate-x-1'
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => onDeleteSchedule(rule.id)}
                          aria-label={`حذف جدول ${rule.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Trusted Devices & Security Cameras Exemption Manager */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  استثناء الأجهزة الموثوقة والكاميرات وجداول الأجهزة الفردية
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  الأجهزة المستثناة تبقى متصلة بالإنترنت أثناء ساعات النوم؛ ويمكنك ضبط أوقات نوم مخصصة لكل جهاز من صفحة الأجهزة
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateDevices}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 whitespace-nowrap"
              >
                جداول الأجهزة الفردية ({customScheduledDevices.length})
              </button>
            </div>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {devices
                .filter((d) => d.status !== 'blocked')
                .map((device) => {
                  const isCamera = device.type === 'iot';
                  const exempt = isDeviceExemptFromSleep(device);
                  const runtime = deviceRuntimeMap[device.id];
                  return (
                    <div
                      key={device.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {isCamera && (
                            <Camera className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                          )}
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {device.name}
                          </p>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {runtime === 'connected_exempt'
                              ? '· متصل (مستثنى ليلاً)'
                              : runtime === 'paused_global_sleep'
                              ? '· متوقف (وقت النوم)'
                              : runtime === 'paused_device_sleep'
                              ? '· متوقف (جدول مخصص)'
                              : ''}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {isCamera
                            ? 'كاميرا / جهاز ذكي — مستثنى تلقائياً لضمان المراقبة'
                            : device.sleepSchedule?.enabled
                            ? `جدول نوم مخصص: ${device.sleepSchedule.startTime} – ${device.sleepSchedule.endTime}`
                            : exempt
                            ? 'جهاز موثوق — يستمر اتصاله أثناء الإيقاف الليلي'
                            : 'يتوقف اتصاله تلقائياً خلال ساعات النوم'}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        disabled={isLocked || isCamera}
                        aria-checked={exempt}
                        aria-label={`استثناء ${device.name} من الإيقاف الليلي`}
                        onClick={() => onToggleDeviceExempt(device.id)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                          exempt
                            ? 'bg-emerald-700 dark:bg-emerald-600'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                            exempt ? '-translate-x-6' : '-translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
            </div>
          </section>
        </div>

        {/* Add Custom Schedule Rule Form (5 cols) */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              إضافة جدول إيقاف جديد
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              حدّد أوقات النوم أو الدراسة لتعطيل البث تلقائياً واستئنافه في الموعد المحدد
            </p>
          </div>

          {/* Quick Presets */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">قوالب سريعة:</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  disabled={isLocked}
                  onClick={() => {
                    setName(preset.name);
                    setStartTime(preset.startTime);
                    setEndTime(preset.endTime);
                    setDays(preset.days);
                    setApplyTo(preset.applyTo);
                    setExemptTrustedAndCameras(preset.exemptTrustedAndCameras !== false);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <fieldset disabled={isLocked} className="space-y-4 disabled:opacity-60">
              <div>
                <label
                  htmlFor="sch-name"
                  className="block text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  اسم الجدول
                </label>
                <input
                  id="sch-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: وقت النوم، استراحة المساء..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {submitted && validation.errors.name && (
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                    {validation.errors.name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sch-start"
                    className="block text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    وقت الإيقاف (البداية)
                  </label>
                  <input
                    id="sch-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sch-end"
                    className="block text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    وقت إعادة التشغيل (النهاية)
                  </label>
                  <input
                    id="sch-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
              {submitted && validation.errors.time && (
                <p className="text-xs text-red-700 dark:text-red-400">{validation.errors.time}</p>
              )}
              {!validation.errors.time && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  مدة الإيقاف: {formatScheduleDuration(startTime, endTime)}
                  {isOvernightRule(startTime, endTime) ? ' · يمتد عبر منتصف الليل' : ''}
                </p>
              )}

              <div>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200 mb-2">
                  أيام التطبيق
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DAY_ORDER.map((d) => {
                    const active = days.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleDay(d)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        {DAY_LABELS[d]}
                      </button>
                    );
                  })}
                </div>
                {submitted && validation.errors.days && (
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                    {validation.errors.days}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="sch-scope"
                  className="block text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  نطاق التطبيق
                </label>
                <select
                  id="sch-scope"
                  value={applyTo}
                  onChange={(e) =>
                    setApplyTo(e.target.value as WifiScheduleRule['applyTo'])
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="all">كامل بث الواي فاي (الرئيسية + الضيوف)</option>
                  <option value="main">الشبكة الرئيسية فقط</option>
                  <option value="guest">شبكة الضيوف فقط</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exemptTrustedAndCameras}
                  onChange={(e) => setExemptTrustedAndCameras(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-blue-700"
                />
                <span>
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    استثناء الأجهزة الموثوقة وكاميرات المراقبة
                  </strong>{' '}
                  بحيث تبقى متصلة بالشبكة أثناء ساعات الإيقاف.
                </span>
              </label>
            </fieldset>

            <button
              type="submit"
              disabled={isLocked}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة الجدول الزمني</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
