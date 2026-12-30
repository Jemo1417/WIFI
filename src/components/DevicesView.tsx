import React, { useState } from 'react';
import {
  Camera,
  Gamepad2,
  Laptop,
  Moon,
  Pencil,
  Radar,
  Search,
  ShieldBan,
  ShieldCheck,
  Smartphone,
  Star,
  Tablet,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import {
  ConnectedDevice,
  DayOfWeekKey,
  DeviceAction,
  DeviceFilterMode,
  DeviceType,
} from '../types/network';
import {
  filterDevices,
  formatSignalQuality,
  getDevicePeriodTotalGb,
} from '../utils/networkLogic';
import {
  DAY_LABELS,
  DAY_ORDER,
  DeviceRuntimeStatus,
  isDeviceExemptFromSleep,
} from '../utils/scheduleLogic';
import { PinAttemptOutcome } from '../utils/pinLockLogic';
import { PinUnlockBanner } from './PinUnlockBanner';

interface DevicesViewProps {
  devices: ConnectedDevice[];
  deviceRuntimeMap: Record<string, DeviceRuntimeStatus>;
  wifiEnabled: boolean;
  isLocked: boolean;
  failedAttempts: number;
  remainingLockSeconds: number;
  onUnlockWithPin: (pin: string) => PinAttemptOutcome;
  onDeviceAction: (action: DeviceAction) => void;
  onScanNetwork: () => void;
  scanning: boolean;
}

const DEVICE_TYPE_OPTIONS: { value: DeviceType; label: string }[] = [
  { value: 'phone', label: 'هاتف ذكي' },
  { value: 'laptop', label: 'حاسوب محمول' },
  { value: 'tv', label: 'تلفاز ذكي' },
  { value: 'console', label: 'منصة ألعاب' },
  { value: 'tablet', label: 'جهاز لوحي' },
  { value: 'iot', label: 'كاميرا / جهاز منزلي ذكي' },
];

function DeviceIcon({ type }: { type: DeviceType }) {
  const cls = 'h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0';
  switch (type) {
    case 'phone':
      return <Smartphone className={cls} />;
    case 'laptop':
      return <Laptop className={cls} />;
    case 'tv':
      return <Tv className={cls} />;
    case 'console':
      return <Gamepad2 className={cls} />;
    case 'tablet':
      return <Tablet className={cls} />;
    default:
      return <Camera className={cls} />;
  }
}

function SignalBars({ dbm }: { dbm: number }) {
  const { bars, label } = formatSignalQuality(dbm);
  return (
    <span
      className="inline-flex items-end gap-0.5"
      title={`قوة الإشارة: ${label} (${dbm} dBm)`}
      aria-label={`قوة الإشارة ${label}`}
    >
      {[1, 2, 3, 4].map((level) => (
        <span
          key={level}
          style={{ height: `${level * 3 + 3}px` }}
          className={`w-1 rounded-xs ${
            level <= bars
              ? 'bg-slate-800 dark:bg-slate-200'
              : 'bg-slate-200 dark:bg-slate-700'
          }`}
        />
      ))}
    </span>
  );
}

export function DevicesView({
  devices,
  deviceRuntimeMap,
  wifiEnabled,
  isLocked,
  failedAttempts,
  remainingLockSeconds,
  onUnlockWithPin,
  onDeviceAction,
  onScanNetwork,
  scanning,
}: DevicesViewProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<DeviceFilterMode>('all');
  const [editingDevice, setEditingDevice] = useState<ConnectedDevice | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<DeviceType>('phone');
  const [editLimitMode, setEditLimitMode] = useState<'unlimited' | 'capped'>('unlimited');
  const [editLimitValue, setEditLimitValue] = useState('25');
  const [editExempt, setEditExempt] = useState(false);
  const [editSleepEnabled, setEditSleepEnabled] = useState(false);
  const [editSleepStart, setEditSleepStart] = useState('22:00');
  const [editSleepEnd, setEditSleepEnd] = useState('07:00');
  const [editSleepDays, setEditSleepDays] = useState<DayOfWeekKey[]>([
    'sun',
    'mon',
    'tue',
    'wed',
    'thu',
  ]);

  const filtered = filterDevices(devices, { query, mode });

  const counts = {
    all: devices.length,
    connected: devices.filter((d) => {
      const r = deviceRuntimeMap[d.id];
      return r === 'connected' || r === 'connected_exempt';
    }).length,
    blocked: devices.filter((d) => d.status === 'blocked').length,
    priority: devices.filter((d) => d.priority).length,
  };

  const openEditModal = (device: ConnectedDevice) => {
    if (isLocked) return;
    setEditingDevice(device);
    setEditName(device.name);
    setEditType(device.type);
    setEditExempt(Boolean(device.exemptFromSleep));
    if (device.speedLimitMbps !== null) {
      setEditLimitMode('capped');
      setEditLimitValue(String(device.speedLimitMbps));
    } else {
      setEditLimitMode('unlimited');
      setEditLimitValue('25');
    }
    if (device.sleepSchedule) {
      setEditSleepEnabled(device.sleepSchedule.enabled);
      setEditSleepStart(device.sleepSchedule.startTime);
      setEditSleepEnd(device.sleepSchedule.endTime);
      setEditSleepDays(device.sleepSchedule.days);
    } else {
      setEditSleepEnabled(false);
      setEditSleepStart('22:00');
      setEditSleepEnd('07:00');
      setEditSleepDays(['sun', 'mon', 'tue', 'wed', 'thu']);
    }
  };

  const toggleEditSleepDay = (day: DayOfWeekKey) => {
    setEditSleepDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDevice || isLocked) return;
    if (!editName.trim()) return;

    onDeviceAction({
      type: 'rename',
      id: editingDevice.id,
      name: editName.trim(),
      deviceType: editType,
    });

    const parsedLimit = Number(editLimitValue);
    onDeviceAction({
      type: 'setLimit',
      id: editingDevice.id,
      limitMbps:
        editLimitMode === 'capped' && Number.isFinite(parsedLimit) && parsedLimit > 0
          ? parsedLimit
          : null,
    });

    if (Boolean(editingDevice.exemptFromSleep) !== editExempt) {
      onDeviceAction({ type: 'toggleSleepExempt', id: editingDevice.id });
    }

    onDeviceAction({
      type: 'setDeviceSchedule',
      id: editingDevice.id,
      schedule:
        editSleepEnabled && editSleepDays.length > 0 && editSleepStart !== editSleepEnd
          ? {
              enabled: true,
              startTime: editSleepStart,
              endTime: editSleepEnd,
              days: DAY_ORDER.filter((d) => editSleepDays.includes(d)),
            }
          : undefined,
    });

    setEditingDevice(null);
  };

  return (
    <div className="space-y-6">
      {isLocked && (
        <PinUnlockBanner
          title="حظر الأجهزة وتعديل إعداداتها محمي بقفل PIN"
          description="أدخل الرمز السري لفتح أزرار حظر وإلغاء حظر الأجهزة وتعديل جداول النوم والسرعة."
          failedAttempts={failedAttempts}
          remainingLockSeconds={remainingLockSeconds}
          onUnlockWithPin={onUnlockWithPin}
        />
      )}

      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Header & Controls */}
        <div className="flex flex-col gap-4 border-b border-slate-200 p-6 md:flex-row md:items-center md:justify-between dark:border-slate-800">
          <div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              إدارة الأجهزة المتصلة
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              حظر المتطفلين، تقييد السرعة، استثناء الأجهزة الموثوقة والكاميرات، وضبط أوقات نوم مخصصة لكل جهاز
            </p>
          </div>
          <button
            type="button"
            onClick={onScanNetwork}
            disabled={scanning || !wifiEnabled}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Radar className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'جارٍ فحص الشبكة...' : 'فحص الأجهزة'}</span>
          </button>
        </div>

        {/* Search & Filter Segmented Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
          <div
            role="tablist"
            aria-label="تصفية الأجهزة"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            {(
              [
                { id: 'all', label: `الكل (${counts.all})` },
                { id: 'connected', label: `المتصلة (${counts.connected})` },
                { id: 'blocked', label: `المحظورة (${counts.blocked})` },
                { id: 'priority', label: `أولوية (${counts.priority})` },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-slate-400" />
            <label htmlFor="device-search" className="sr-only">
              بحث في الأجهزة بالاسم أو عنوان IP أو MAC
            </label>
            <input
              id="device-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث بالاسم أو IP أو MAC..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        {/* High-Density Devices Table */}
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              لا توجد أجهزة مطابقة لخيارات البحث الحالية
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              جرّب إزالة نص البحث أو عرض جميع الأجهزة المتصلة والمحظورة.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setMode('all');
              }}
              className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              عرض جميع الأجهزة
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <th className="py-3 pr-6 pl-3 font-medium">الجهاز</th>
                  <th className="px-3 py-3 font-medium">الشبكة والعنوان</th>
                  <th className="px-3 py-3 font-medium">السرعة والجدولة</th>
                  <th className="px-3 py-3 font-medium">استهلاك البيانات</th>
                  <th className="px-3 py-3 font-medium">الحالة</th>
                  <th className="py-3 pr-3 pl-6 text-left font-medium">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((device) => {
                  const runtime = deviceRuntimeMap[device.id] ?? 'connected';
                  const isLive = runtime === 'connected' || runtime === 'connected_exempt';
                  const isBlocked = device.status === 'blocked';
                  const isExempt = isDeviceExemptFromSleep(device);
                  const todayTotals = getDevicePeriodTotalGb(device, 'daily');
                  const weekTotals = getDevicePeriodTotalGb(device, 'weekly');

                  return (
                    <tr
                      key={device.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3.5 pr-6 pl-3 align-middle">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                            <DeviceIcon type={device.type} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
                              {device.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              <span>{device.vendor}</span>
                              {device.priority && (
                                <>
                                  <span className="mx-1.5" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-medium text-blue-700 dark:text-blue-400">
                                    أولوية
                                  </span>
                                </>
                              )}
                              {isExempt && !isBlocked && (
                                <>
                                  <span className="mx-1.5" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                    مستثنى ليلاً
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-middle">
                        <p className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums ltr-inline text-right">
                          {device.ip}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono ltr-inline">{device.mac}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono ltr-inline">{device.band}</span>
                          <SignalBars dbm={device.signalDbm} />
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-middle">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          <span className="font-mono tabular-nums ltr-inline">
                            ↓ {isLive ? device.downloadMbps : 0} / ↑{' '}
                            {isLive ? device.uploadMbps : 0} Mbps
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {device.speedLimitMbps !== null ? (
                            <span className="font-medium text-amber-700 dark:text-amber-400">
                              حد:{' '}
                              <span className="font-mono tabular-nums ltr-inline">
                                {device.speedLimitMbps}M
                              </span>
                            </span>
                          ) : (
                            <span>غير مقيد</span>
                          )}
                          {device.sleepSchedule?.enabled && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400">
                                <Moon className="h-3 w-3" />
                                <span className="font-mono ltr-inline">
                                  {device.sleepSchedule.startTime}–{device.sleepSchedule.endTime}
                                </span>
                              </span>
                            </>
                          )}
                        </p>
                      </td>

                      <td className="px-3 py-3.5 align-middle">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          <span className="font-mono tabular-nums ltr-inline">
                            {todayTotals.totalGb.toFixed(2)} GB
                          </span>{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            اليوم
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums ltr-inline">
                            {weekTotals.totalGb.toFixed(1)} GB
                          </span>{' '}
                          <span>الأسبوع</span>
                        </p>
                      </td>

                      <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                        {runtime === 'blocked' ? (
                          <span className="text-xs font-semibold text-red-700 dark:text-red-400">
                            محظور
                          </span>
                        ) : runtime === 'connected_exempt' ? (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            متصل (مستثنى)
                          </span>
                        ) : runtime === 'paused_device_sleep' ? (
                          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                            متوقف (نوم مخصص)
                          </span>
                        ) : runtime === 'paused_global_sleep' ? (
                          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                            متوقف (نوم عام)
                          </span>
                        ) : runtime === 'connected' ? (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            متصل
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            غير متصل
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 pr-3 pl-6 align-middle">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() =>
                              onDeviceAction({
                                type: isBlocked ? 'unblock' : 'block',
                                id: device.id,
                              })
                            }
                            aria-label={
                              isBlocked
                                ? `إلغاء حظر ${device.name}`
                                : `حظر ${device.name}`
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
                              isBlocked
                                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70'
                            }`}
                          >
                            {isBlocked ? (
                              <>
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>إلغاء الحظر</span>
                              </>
                            ) : (
                              <>
                                <ShieldBan className="h-3.5 w-3.5" />
                                <span>حظر</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onDeviceAction({ type: 'togglePriority', id: device.id })
                            }
                            disabled={isBlocked || isLocked}
                            aria-label={`تبديل أولوية ${device.name}`}
                            title="منح أو إلغاء أولوية الاتصال"
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors disabled:opacity-40 ${
                              device.priority
                                ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-400'
                                : 'border-slate-200 bg-white text-slate-500 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
                            }`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                device.priority ? 'fill-blue-700 dark:fill-blue-400' : ''
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => openEditModal(device)}
                            aria-label={`تعديل ${device.name}`}
                            title="تعديل الاسم والسرعة وجدولة النوم المخصصة"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() =>
                              onDeviceAction({ type: 'remove', id: device.id })
                            }
                            aria-label={`إزالة ${device.name}`}
                            title="إزالة الجهاز من القائمة"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-40 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit Device, Speed Cap & Custom Per-Device Sleep Modal */}
      {editingDevice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-device-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2
                  id="edit-device-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  تعديل الجهاز، السرعة، وجدولة النوم المخصصة
                </h2>
                <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400 ltr-inline text-right">
                  {editingDevice.ip} · {editingDevice.mac}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDevice(null)}
                aria-label="إغلاق نافذة التعديل"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-dev-name"
                    className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    اسم الجهاز
                  </label>
                  <input
                    id="edit-dev-name"
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-dev-type"
                    className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    نوع الجهاز
                  </label>
                  <select
                    id="edit-dev-type"
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as DeviceType)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {DEVICE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Speed Limit (QoS) */}
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  الحد الأقصى لسرعة الإنترنت (QoS)
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditLimitMode('unlimited')}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      editLimitMode === 'unlimited'
                        ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    غير محدود
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditLimitMode('capped')}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      editLimitMode === 'capped'
                        ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    تقييد السرعة
                  </button>
                </div>

                {editLimitMode === 'capped' && (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {[5, 10, 15, 25, 50, 100].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setEditLimitValue(String(preset))}
                          className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                            Number(editLimitValue) === preset
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {preset} Mbps
                        </button>
                      ))}
                    </div>
                    <div>
                      <label
                        htmlFor="custom-speed-cap"
                        className="block text-xs text-slate-600 dark:text-slate-400"
                      >
                        أو أدخل قيمة مخصصة (Mbps)
                      </label>
                      <input
                        id="custom-speed-cap"
                        type="number"
                        min={1}
                        max={1000}
                        value={editLimitValue}
                        onChange={(e) => setEditLimitValue(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Sleep Exemption + Per-Device Custom Sleep Schedule */}
              <div className="border-t border-slate-100 pt-4 space-y-3 dark:border-slate-800">
                <label className="flex items-start gap-2.5 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editExempt || editType === 'iot'}
                    disabled={editType === 'iot'}
                    onChange={(e) => setEditExempt(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-emerald-700"
                  />
                  <span>
                    <strong className="font-semibold text-slate-900 dark:text-slate-100">
                      استثناء هذا الجهاز من الإيقاف الليلي العام
                    </strong>{' '}
                    (يبقى متصلاً كجهاز موثوق أو كاميرا مراقبة)
                  </span>
                </label>

                <div className="rounded-lg border border-slate-200 p-3.5 space-y-3 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        جدولة وقت نوم مخصص لهذا الجهاز
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        فصل الإنترنت عن هذا الجهاز تلقائياً خلال الساعات المحددة له فقط
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editSleepEnabled}
                      aria-label="تفعيل جدولة وقت نوم مخصص لهذا الجهاز"
                      onClick={() => setEditSleepEnabled((v) => !v)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        editSleepEnabled
                          ? 'bg-blue-700 dark:bg-blue-600'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                          editSleepEnabled ? '-translate-x-6' : '-translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {editSleepEnabled && (
                    <div className="space-y-3 pt-1">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="dev-sleep-start"
                            className="block text-[11px] font-medium text-slate-700 dark:text-slate-300"
                          >
                            بداية الإيقاف
                          </label>
                          <input
                            id="dev-sleep-start"
                            type="time"
                            value={editSleepStart}
                            onChange={(e) => setEditSleepStart(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="dev-sleep-end"
                            className="block text-[11px] font-medium text-slate-700 dark:text-slate-300"
                          >
                            نهاية الإيقاف
                          </label>
                          <input
                            id="dev-sleep-end"
                            type="time"
                            value={editSleepEnd}
                            onChange={(e) => setEditSleepEnd(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {DAY_ORDER.map((day) => {
                          const active = editSleepDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleEditSleepDay(day)}
                              className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                active
                                  ? 'border-blue-700 bg-blue-700 text-white'
                                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {DAY_LABELS[day]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingDevice(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  حفظ التعديل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
