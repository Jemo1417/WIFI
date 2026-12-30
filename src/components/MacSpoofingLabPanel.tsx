import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { NetworkState } from '../types/network';
import {
  MAC_SPOOFING_TECHNIQUES,
  MacSpoofingTechnique,
  MacSpoofingTestReport,
  runMacSpoofingTest,
  validateMacAddress,
} from '../utils/macSpoofingLab';

interface MacSpoofingLabPanelProps {
  state: NetworkState;
  isLocked: boolean;
  onReportGenerated: (report: MacSpoofingTestReport) => void;
  onApplyMaxHardening: () => void;
}

export function MacSpoofingLabPanel({
  state,
  isLocked,
  onReportGenerated,
  onApplyMaxHardening,
}: MacSpoofingLabPanelProps) {
  const connectedDevices = state.devices.filter((d) => d.status === 'connected');
  const [targetMode, setTargetMode] = useState<'device' | 'custom'>('device');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    connectedDevices[0]?.id ?? state.devices[0]?.id ?? ''
  );
  const [customMac, setCustomMac] = useState('A4:83:E7:99:12:FE');
  const [macError, setMacError] = useState('');
  const [technique, setTechnique] = useState<MacSpoofingTechnique>('deauth_then_spoof');
  const [lastReport, setLastReport] = useState<MacSpoofingTestReport | null>(null);

  const activeSelectedDevice =
    state.devices.find((d) => d.id === selectedDeviceId) ?? connectedDevices[0];

  const handleRunTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (targetMode === 'custom') {
      const check = validateMacAddress(customMac);
      if (!check.valid) {
        setMacError(check.error ?? 'عنوان MAC غير صالح.');
        return;
      }
      setMacError('');
      const report = runMacSpoofingTest(state, {
        technique,
        customMac: check.normalized,
      });
      setLastReport(report);
      onReportGenerated(report);
      return;
    }

    setMacError('');
    const report = runMacSpoofingTest(state, {
      technique,
      targetDevice: activeSelectedDevice,
    });
    setLastReport(report);
    onReportGenerated(report);
  };

  // Re-evaluate live if a report has been run so hardening upgrades reflect immediately
  const liveReport = lastReport
    ? runMacSpoofingTest(state, {
        technique: lastReport.technique,
        targetDevice:
          targetMode === 'device' ? activeSelectedDevice : undefined,
        customMac: targetMode === 'custom' ? lastReport.targetMac : undefined,
      })
    : null;

  return (
    <section
      aria-labelledby="mac-spoofing-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
            <Fingerprint className="h-3.5 w-3.5" />
            <span>مختبر اختبار الاختراق (MAC Spoofing Lab)</span>
          </div>
          <h2
            id="mac-spoofing-heading"
            className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            محاكاة اختبار اختراق انتحال العناوين (MAC Spoofing)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            تحقّق من صمود شبكتك إذا نسخ مهاجم عنوان MAC لأحد أجهزتك الموثوقة أو حاول فصله وانتحال هويته
          </p>
        </div>
      </div>

      <form onSubmit={handleRunTest} className="space-y-4">
        {/* Target selection */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              1. اختر هدف الانتحال (عنوان MAC المستنسخ)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTargetMode('device')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  targetMode === 'device'
                    ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                استنساخ جهاز موثوق من الشبكة
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('custom')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  targetMode === 'custom'
                    ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                إدخال MAC مخصص
              </button>
            </div>

            {targetMode === 'device' ? (
              <div>
                <label htmlFor="spoof-target-device" className="sr-only">
                  الجهاز المستهدف لانتحال عنوان MAC
                </label>
                <select
                  id="spoof-target-device"
                  value={activeSelectedDevice?.id ?? ''}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {state.devices.map((dev) => (
                    <option key={dev.id} value={dev.id}>
                      {dev.name} — {dev.mac} ({dev.status === 'connected' ? 'متصل' : 'محظور'})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="spoof-custom-mac" className="sr-only">
                  عنوان MAC المنتحل المخصص
                </label>
                <input
                  id="spoof-custom-mac"
                  type="text"
                  dir="ltr"
                  value={customMac}
                  onChange={(e) => {
                    setCustomMac(e.target.value);
                    if (macError) setMacError('');
                  }}
                  placeholder="A4:83:E7:2B:91:40"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 text-right focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {macError && (
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">{macError}</p>
                )}
              </div>
            )}
          </div>

          {/* Attack Technique Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              2. اختر سيناريو هجوم انتحال MAC
            </span>
            <div className="space-y-2" role="radiogroup" aria-label="سيناريو هجوم انتحال MAC">
              {MAC_SPOOFING_TECHNIQUES.map((item) => {
                const active = technique === item.id;
                return (
                  <label
                    key={item.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/35'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="mac-spoof-technique"
                      checked={active}
                      onChange={() => setTechnique(item.id)}
                      className="mt-0.5 h-3.5 w-3.5 accent-blue-700"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Play className="h-3.5 w-3.5" />
            <span>تشغيل اختبار اختراق MAC Spoofing</span>
          </button>

          {liveReport && liveReport.verdict !== 'blocked' && (
            <button
              type="button"
              disabled={isLocked}
              onClick={onApplyMaxHardening}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>إغلاق ثغرات الانتحال الآن (الحصن الأقصى)</span>
            </button>
          )}
        </div>
      </form>

      {/* Simulation Results */}
      {liveReport && (
        <div className="space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
          {/* Verdict Banner */}
          <div
            className={`flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between ${
              liveReport.verdict === 'blocked'
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-100'
                : liveReport.verdict === 'detected_partial'
                ? 'border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100'
                : 'border-red-200 bg-red-50/70 text-red-950 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-100'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {liveReport.verdict === 'blocked' ? (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              ) : liveReport.verdict === 'detected_partial' ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
              ) : (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700 dark:text-red-400" />
              )}
              <div>
                <p className="text-sm font-semibold">{liveReport.verdictTitle}</p>
                <p className="mt-0.5 text-xs opacity-90">{liveReport.verdictDetail}</p>
                <p className="mt-1 text-[11px] opacity-80">
                  العنوان المختبر:{' '}
                  <span className="font-mono font-semibold ltr-inline">
                    {liveReport.targetMac}
                  </span>{' '}
                  · الجهاز: {liveReport.targetDeviceName}
                </p>
              </div>
            </div>

            <div className="text-left shrink-0">
              <div className="font-mono text-2xl font-bold tabular-nums ltr-inline">
                {liveReport.resiliencePercent}%
              </div>
              <p className="text-[11px] opacity-80">
                صمود {liveReport.heldCount}/{liveReport.totalLayers} طبقات
              </p>
            </div>
          </div>

          {/* 4-Phase Attack Timeline */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {liveReport.phases.map((phase) => (
              <div
                key={phase.step}
                className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    مرحلة {phase.step}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      phase.status === 'blocked'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : phase.status === 'detected'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {phase.status === 'blocked'
                      ? 'تم الصد'
                      : phase.status === 'detected'
                      ? 'تم الرصد'
                      : 'تجاوزها المهاجم'}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {phase.title}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {phase.detail}
                </p>
              </div>
            ))}
          </div>

          {/* 5 Defense Layers Breakdown */}
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {liveReport.layers.map((layer) => (
              <div
                key={layer.id}
                className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/40"
              >
                {layer.held ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {layer.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    {layer.explanation}
                  </p>
                  {!layer.held && (
                    <p className="mt-1 text-[11px] font-medium text-red-700 dark:text-red-400">
                      الحل: {layer.remediation}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
