import React, { useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  FileText,
  Lock,
  Radar,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  AccessPolicyMode,
  EmergencyAlertConfig,
  NetworkState,
  SecurityConfig,
} from '../types/network';
import { computeSecurityPosture } from '../utils/networkLogic';
import {
  CyberSimulationReport,
  runCyberAttackSimulation,
} from '../utils/cyberDefense';
import { MacSpoofingTestReport } from '../utils/macSpoofingLab';
import { playSecurityAlertSound } from '../utils/alertSound';
import { PinAttemptOutcome } from '../utils/pinLockLogic';
import { PinUnlockBanner } from './PinUnlockBanner';
import { EmergencyAlertsPanel } from './EmergencyAlertsPanel';
import { MacSpoofingLabPanel } from './MacSpoofingLabPanel';
import { SystemHardeningPanel } from './SystemHardeningPanel';
import { LivePacketStreamPanel } from './LivePacketStreamPanel';

interface SecurityViewProps {
  state: NetworkState;
  isLocked: boolean;
  failedAttempts: number;
  remainingLockSeconds: number;
  onUnlockWithPin: (pin: string) => PinAttemptOutcome;
  onLockNow: () => void;
  onUpdateSecurity: (next: Partial<SecurityConfig>) => void;
  onResolvePending: (requestId: string, decision: 'allow' | 'block') => void;
  onSimulateIncomingDevice: () => void;
  onApplyMaxHardening: () => void;
  onLogCyberSimulation: (report: CyberSimulationReport) => void;
  onLogMacSpoofingTest: (report: MacSpoofingTestReport) => void;
  onSendTestEmergencyAlert: (config: EmergencyAlertConfig) => void;
  onClearEmergencyLog: () => void;
  onInstallFirmwareUpdate: () => void;
  onBackupExported: () => void;
  onRestoreBackup: (nextState: NetworkState) => void;
  onOpenAuditReport: () => void;
}

const POLICY_OPTIONS: {
  id: AccessPolicyMode;
  title: string;
  description: string;
}[] = [
  {
    id: 'require_approval',
    title: 'طلب الموافقة الفورية (موصى به)',
    description:
      'يتم تعليق أي جهاز جديد يحاول الاتصال وإرسال إشعار فوري لك لتقرر السماح أو الحظر.',
  },
  {
    id: 'strict_block',
    title: 'حظر تلقائي صارم (القائمة البيضاء فقط)',
    description:
      'يُمنع أي جهاز غير مسجل مسبقاً من الاتصال بالشبكة تلقائياً مع تسجيل المحاولة وإرسال تنبيه.',
  },
  {
    id: 'allow_notify',
    title: 'السماح مع إشعار فوري',
    description:
      'يُسمح للجهاز بالاتصال بكلمة المرور مع إرسال تنبيه فوري يتيح لك حظره بنقرة واحدة.',
  },
];

export function SecurityView({
  state,
  isLocked,
  failedAttempts,
  remainingLockSeconds,
  onUnlockWithPin,
  onLockNow,
  onUpdateSecurity,
  onResolvePending,
  onSimulateIncomingDevice,
  onApplyMaxHardening,
  onLogCyberSimulation,
  onLogMacSpoofingTest,
  onSendTestEmergencyAlert,
  onClearEmergencyLog,
  onInstallFirmwareUpdate,
  onBackupExported,
  onRestoreBackup,
  onOpenAuditReport,
}: SecurityViewProps) {
  const [newPin, setNewPin] = useState(state.security.adminPin);
  const [pinSaved, setPinSaved] = useState(false);
  const [pinError, setPinError] = useState('');
  const [simReport, setSimReport] = useState<CyberSimulationReport | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');

  const filteredEvents =
    logFilter === 'all'
      ? state.securityEvents
      : state.securityEvents.filter((evt) => evt.severity === logFilter);

  const posture = computeSecurityPosture(state.wifi, state.security);
  const livePreviewSim = simReport ? runCyberAttackSimulation(state) : null;

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    const cleaned = newPin.trim();
    if (!/^\d{4,6}$/.test(cleaned)) {
      setPinError('يجب أن يتكون الرمز السري من 4 إلى 6 أرقام فقط.');
      return;
    }
    setPinError('');
    onUpdateSecurity({ adminPin: cleaned });
    setPinSaved(true);
    window.setTimeout(() => setPinSaved(false), 2400);
  };

  const handleRunSimulation = () => {
    const report = runCyberAttackSimulation(state);
    setSimReport(report);
    onLogCyberSimulation(report);
    if (state.security.alertSoundEnabled !== false) {
      playSecurityAlertSound(report.verdict === 'impenetrable' ? 'info' : 'critical');
    }
  };

  const soundEnabled = state.security.alertSoundEnabled !== false;

  return (
    <div className="space-y-6">
      {isLocked && (
        <PinUnlockBanner
          title="مركز الحماية والتحكم مقفل برمز PIN (مغلق ضد العبث)"
          description="أدخل رمز المالك لفتح إمكانية تعديل سياسات الحماية أو قبول الأجهزة أو تعطيل القفل."
          failedAttempts={failedAttempts}
          remainingLockSeconds={remainingLockSeconds}
          onUnlockWithPin={onUnlockWithPin}
        />
      )}

      {/* Top Security Posture Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>مركز الدفاع السيبراني ومنع الاختراق</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                <span className="font-mono tabular-nums ltr-inline">
                  {posture.passedCount} / {posture.totalCount}
                </span>{' '}
                معايير مفعلة
              </span>
            </div>
            <h1 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
              مستوى حماية الشبكة: {posture.levelLabel}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              تحصين كامل ضد هجمات Deauth وWPS وUPnP وMITM والتسلل الخارجي مع قفل PIN (3 محاولات) وتنبيهات صوتية فورية
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAuditReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileText className="h-4 w-4" />
              <span>تصدير التقرير الأمني</span>
            </button>
            <button
              type="button"
              onClick={onSimulateIncomingDevice}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <BellRing className="h-4 w-4" />
              <span>محاكاة جهاز جديد</span>
            </button>
            <button
              type="button"
              onClick={onApplyMaxHardening}
              disabled={
                isLocked ||
                (posture.passedCount === posture.totalCount &&
                  state.gatewayIp !== '192.168.1.1')
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>تفعيل الحصن السيبراني الأقصى</span>
            </button>
          </div>
        </div>
      </section>

      {/* Red-Team Cyber Attack Challenge Simulator */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Radar className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
              <span>محاكاة اختبار الاختراق (Red-Team Challenge)</span>
            </div>
            <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
              اختبار صد الهجمات السيبرانية (6 سيناريوهات اختراق)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              اختبر جاهزية شبكتك الحالية ضد هجمات Deauth وWPS وWAN Admin وMITM وUPnP لتتأكد من إغلاق كل الثغرات
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunSimulation}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100 transition-colors whitespace-nowrap dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/50"
          >
            <Radar className="h-4 w-4" />
            <span>تشغيل اختبار صد الهجمات</span>
          </button>
        </div>

        {livePreviewSim && (
          <div className="mt-5 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div
              className={`flex flex-col gap-2 rounded-lg border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                livePreviewSim.verdict === 'impenetrable'
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-100'
                  : livePreviewSim.verdict === 'strong'
                  ? 'border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100'
                  : 'border-red-200 bg-red-50/70 text-red-950 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-100'
              }`}
            >
              <div>
                <p className="text-sm font-semibold">{livePreviewSim.verdictTitle}</p>
                <p className="mt-0.5 text-xs opacity-80">
                  تم صد{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {livePreviewSim.blockedCount} / {livePreviewSim.totalCount}
                  </span>{' '}
                  هجمات سيبرانية بنجاح
                </p>
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums ltr-inline">
                {livePreviewSim.immunityPercent}%
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {livePreviewSim.results.map((vec) => (
                <div
                  key={vec.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {vec.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 ltr-inline text-right dark:text-slate-400">
                        {vec.technique}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                        vec.blocked
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {vec.blocked ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>تم الصد</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" />
                          <span>ثغرة مكشوفة</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                    {vec.blocked ? vec.defenseSummary : vec.remediation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* MAC Spoofing Penetration Testing Lab */}
      <MacSpoofingLabPanel
        state={state}
        isLocked={isLocked}
        onReportGenerated={onLogMacSpoofingTest}
        onApplyMaxHardening={onApplyMaxHardening}
      />

      {/* Instant Emergency Alerts (Email & SMS) */}
      <EmergencyAlertsPanel
        config={state.security.emergencyAlerts}
        dispatchLog={state.emergencyDispatchLog ?? []}
        isLocked={isLocked}
        onSaveConfig={(nextEmergency) =>
          onUpdateSecurity({ emergencyAlerts: nextEmergency })
        }
        onSendTestAlert={onSendTestEmergencyAlert}
        onClearLog={onClearEmergencyLog}
      />

      {/* Firewall/IDS, SSL/TLS, Firmware Patching, and Integrity-Verified Backup */}
      <SystemHardeningPanel
        state={state}
        isLocked={isLocked}
        onUpdateSecurity={onUpdateSecurity}
        onInstallFirmwareUpdate={onInstallFirmwareUpdate}
        onBackupExported={onBackupExported}
        onRestoreBackup={onRestoreBackup}
      />

      {/* Live Packet Stream (Inbound & Outbound Real-Time Inspector) */}
      <LivePacketStreamPanel state={state} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Pending Requests + Access Policy & Cyber Defenses (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Pending Device Connection Requests */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  طلبات الاتصال الجديدة المعلّقة ({state.pendingRequests.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  الأجهزة التي حاولت الانضمام للشبكة وتنتظر قرارك بالسماح أو الحظر
                </p>
              </div>
            </div>

            {state.pendingRequests.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  لا توجد أجهزة جديدة بانتظار الموافقة حالياً
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  اضغط على «محاكاة جهاز جديد» لاختبار الإشعارات الفورية والتنبيه الصوتي والقبول أو الحظر.
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {state.pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {req.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{req.vendor}</span>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono ltr-inline">{req.mac}</span>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono ltr-inline">{req.band}</span>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span>{req.requestedAt}</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{req.note}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => onResolvePending(req.id, 'allow')}
                        aria-label={`السماح باتصال ${req.name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>السماح بالاتصال</span>
                      </button>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => onResolvePending(req.id, 'block')}
                        aria-label={`حظر دائم لجهاز ${req.name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-40 transition-colors whitespace-nowrap dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400"
                      >
                        <ShieldBan className="h-3.5 w-3.5" />
                        <span>حظر دائم</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Access Policy & Advanced Cybersecurity Defenses */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                سياسة قبول الأجهزة ودروع الحماية السيبرانية
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                إعدادات إغلاق الثغرات المتقدمة، والتنبيهات الفورية والصوتية عند محاولة أي جهاز جديد الدخول
              </p>
            </div>

            <div className="space-y-2.5" role="radiogroup" aria-label="سياسة قبول الأجهزة الجديدة">
              {POLICY_OPTIONS.map((option) => {
                const selected = state.security.accessPolicy === option.id;
                return (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                      selected
                        ? 'border-blue-700 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/35'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
                    } ${isLocked ? 'opacity-60 pointer-events-none' : ''}`}
                  >
                    <input
                      type="radio"
                      name="access-policy"
                      disabled={isLocked}
                      checked={selected}
                      onChange={() =>
                        onUpdateSecurity({
                          accessPolicy: option.id,
                          macWhitelistEnabled: option.id === 'strict_block',
                        })
                      }
                      className="mt-1 h-4 w-4 accent-blue-700"
                    />
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {option.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {option.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 dark:divide-slate-800 dark:border-slate-800">
              {/* Optional Alert Sound Effects */}
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    مؤثرات صوتية عند اكتشاف جهاز جديد (اختياري)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    إصدار نغمة تنبيه مسموعة لزيادة الانتباه فور محاولة أي جهاز غريب الاتصال
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => playSecurityAlertSound('warning')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>تجربة</span>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soundEnabled}
                    aria-label="تفعيل المؤثرات الصوتية للتنبيهات"
                    onClick={() => {
                      const nextVal = !soundEnabled;
                      onUpdateSecurity({ alertSoundEnabled: nextVal });
                      if (nextVal) playSecurityAlertSound('info');
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      soundEnabled
                        ? 'bg-blue-700 dark:bg-blue-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                        soundEnabled ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Instant Visual Notifications */}
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    إرسال إشعارات فورية عند محاولة الاتصال
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    إظهار تنبيه فوري أعلى الشاشة مع أزرار السماح والحظر السريع
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={isLocked}
                  aria-checked={state.security.instantNotifications}
                  aria-label="إرسال إشعارات فورية عند محاولة الاتصال"
                  onClick={() =>
                    onUpdateSecurity({
                      instantNotifications: !state.security.instantNotifications,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                    state.security.instantNotifications
                      ? 'bg-blue-700 dark:bg-blue-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      state.security.instantNotifications ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* 802.11w PMF */}
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    حماية إطارات الإدارة (802.11w PMF الإلزامية)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    يمنع هجمات فصل الأجهزة القسري (Deauth) والتوأم الشرير (Evil Twin)
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={isLocked}
                  aria-checked={Boolean(state.security.pmfRequired)}
                  aria-label="حماية إطارات الإدارة 802.11w PMF"
                  onClick={() =>
                    onUpdateSecurity({ pmfRequired: !state.security.pmfRequired })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                    state.security.pmfRequired
                      ? 'bg-emerald-700 dark:bg-emerald-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      state.security.pmfRequired ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* AP Client Isolation & ARP Guard */}
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    عزل الأجهزة ومنع التنصت الداخلي (AP Isolation & ARP Guard)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    يمنع أي جهاز متصل من التجسس على بقية الأجهزة أو شن هجمات MITM وARP Spoofing
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={isLocked}
                  aria-checked={Boolean(state.security.clientIsolationEnabled)}
                  aria-label="عزل الأجهزة المتصلة"
                  onClick={() =>
                    onUpdateSecurity({
                      clientIsolationEnabled: !state.security.clientIsolationEnabled,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                    state.security.clientIsolationEnabled
                      ? 'bg-emerald-700 dark:bg-emerald-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      state.security.clientIsolationEnabled ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Encrypted DNS DoH/DoT */}
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    تشفير استعلامات DNS (DoH / DoT) ومنع التسميم
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    يفرض خوادم DNS مشفرة (1.1.1.2 / 9.9.9.9) لمنع اختطاف المسارات والمواقع المزيفة
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={isLocked}
                  aria-checked={state.security.dnsProtectionEnabled !== false}
                  aria-label="حماية DNS المشفر"
                  onClick={() =>
                    onUpdateSecurity({
                      dnsProtectionEnabled: state.security.dnsProtectionEnabled === false,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                    state.security.dnsProtectionEnabled !== false
                      ? 'bg-emerald-700 dark:bg-emerald-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      state.security.dnsProtectionEnabled !== false
                        ? '-translate-x-6'
                        : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Disable UPnP */}
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    تعطيل منفذ UPnP وفتح المنافذ التلقائي
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    يغلق الثغرات الخلفية التي تسمح للبرامج بفتح منافذ في جدار الحماية دون إذنك
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={isLocked}
                  aria-checked={state.security.upnpDisabled !== false}
                  aria-label="تعطيل منفذ UPnP"
                  onClick={() =>
                    onUpdateSecurity({
                      upnpDisabled: state.security.upnpDisabled === false,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                    state.security.upnpDisabled !== false
                      ? 'bg-emerald-700 dark:bg-emerald-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      state.security.upnpDisabled !== false ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Disable Remote Admin */}
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    إغلاق التحكم عن بُعد (حصر الإدارة بالشبكة المحلية)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    يغلق ثغرة الدخول الخارجي (WAN Admin) ليقتصر التحكم بالراوتر عليك فقط
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={isLocked}
                  aria-checked={state.security.remoteAdminDisabled !== false}
                  aria-label="إغلاق التحكم عن بُعد"
                  onClick={() =>
                    onUpdateSecurity({
                      remoteAdminDisabled: state.security.remoteAdminDisabled === false,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                    state.security.remoteAdminDisabled !== false
                      ? 'bg-emerald-700 dark:bg-emerald-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      state.security.remoteAdminDisabled !== false
                        ? '-translate-x-6'
                        : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Disable WPS */}
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    تعطيل ثغرة الاتصال السريع (WPS)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    يمنع هجمات اختراق الشبكة عبر تخمين رمز WPS PIN
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={isLocked}
                  aria-checked={state.security.wpsDisabled}
                  aria-label="تعطيل ثغرة WPS"
                  onClick={() =>
                    onUpdateSecurity({ wpsDisabled: !state.security.wpsDisabled })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                    state.security.wpsDisabled
                      ? 'bg-emerald-700 dark:bg-emerald-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      state.security.wpsDisabled ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Anti-Tamper PIN Lock + Hardening Checklist + Audit Log (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Anti-Tamper PIN Lock */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-slate-700 dark:text-slate-300" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  قفل الإعدادات وحظر الأجهزة (PIN)
                </h2>
              </div>
              <button
                type="button"
                role="switch"
                disabled={isLocked}
                aria-checked={state.security.antiTamperLockEnabled}
                aria-label="تفعيل قفل منع تعديل الشبكة"
                onClick={() =>
                  onUpdateSecurity({
                    antiTamperLockEnabled: !state.security.antiTamperLockEnabled,
                  })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                  state.security.antiTamperLockEnabled
                    ? 'bg-blue-700 dark:bg-blue-600'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    state.security.antiTamperLockEnabled ? '-translate-x-6' : '-translate-x-1'
                  }`}
                />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              يمنع أي شخص آخر من تعديل اسم الشبكة أو الـ IP أو كلمة المرور أو حظر الأجهزة أو إعادة ضبط الراوتر، مع قفل تلقائي لمدة 60 ثانية بعد 3 محاولات خاطئة.
            </p>

            {state.security.antiTamperLockEnabled && !isLocked && (
              <button
                type="button"
                onClick={onLockNow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>إعادة القفل فوراً</span>
              </button>
            )}

            <form onSubmit={handleSavePin} className="space-y-2.5 pt-1">
              <label
                htmlFor="admin-pin-field"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                الرمز السري للحماية (4 إلى 6 أرقام)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="admin-pin-field"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  disabled={isLocked}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 ltr-inline text-right focus:border-blue-700 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={isLocked}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  تحديث الرمز
                </button>
              </div>
              {pinError && <p className="text-xs text-red-700 dark:text-red-400">{pinError}</p>}
              {pinSaved && (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  تم تحديث الرمز السري بنجاح.
                </p>
              )}
            </form>
          </section>

          {/* Security Checklist (10 points) */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              فحص معايير التحصين السيبراني ({posture.passedCount}/{posture.totalCount})
            </h2>
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {posture.checks.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0"
                >
                  {item.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Real Router Physical Sticker Invalidation Guide */}
          <section className="rounded-xl border border-amber-200 bg-amber-50/50 p-6 space-y-3 dark:border-amber-900/60 dark:bg-amber-950/25">
            <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
              خطة إبطال بيانات ملصق الراوتر الحقيقي (إذا كان خصمك يملكها)
            </h2>
            <p className="text-xs leading-relaxed text-amber-900/80 dark:text-amber-200/80">
              المتصفح يمنع أي تطبيق ويب من تعديل راوترك الحقيقي مباشرة؛ طبّق هذه الخطوات الـ 5 داخل صفحة راوترك ({' '}
              <span className="font-mono ltr-inline font-semibold">{state.gatewayIp}</span> ) لتصبح كلمة السر والـ IP المطبوعة أسفل الجهاز بلا أي فائدة:
            </p>
            <ol className="space-y-2 text-xs text-amber-950 dark:text-amber-100 list-decimal list-inside leading-relaxed">
              <li>
                <strong>غيّر كلمة سر الدخول للوحة الراوتر (Admin Password)</strong> — هذا يبطل كلمة سر الملصق فوراً.
              </li>
              <li>
                <strong>عطّل WPS نهائياً</strong> — يمنع الدخول برمز الـ 8 أرقام المطبوع أسفل الراوتر.
              </li>
              <li>
                <strong>غيّر عنوان الـ IP الداخلي (LAN IP)</strong> من <span className="font-mono ltr-inline">192.168.1.1</span> إلى نطاق مثل <span className="font-mono ltr-inline">192.168.88.1</span> وأغلق <strong>Remote/WAN Admin</strong> و<strong>UPnP</strong>.
              </li>
              <li>
                <strong>فعّل WPA3 + إخفاء الشبكة (Hide SSID)</strong> مع كلمة سر واي فاي جديدة (14+ حرفاً).
              </li>
              <li>
                <strong>فعّل القائمة البيضاء (MAC Allow List)</strong> لأجهزتك فقط واحمِ زر <strong>Reset</strong> الخلفي من العبث الجسدي.
              </li>
            </ol>
          </section>

          {/* Audit Log */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                سجل التنبيهات والأحداث ({filteredEvents.length})
              </h2>
              <div
                role="tablist"
                aria-label="تصفية سجل الأحداث الأمنية"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
              >
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'critical', label: 'حرج' },
                    { id: 'warning', label: 'تحذير' },
                    { id: 'info', label: 'معلومة' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={logFilter === tab.id}
                    onClick={() => setLogFilter(tab.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      logFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                لا توجد أحداث أمنية مطابقة لهذا التصنيف حالياً.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEvents.slice(0, 8).map((evt) => (
                  <div key={evt.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          evt.severity === 'critical'
                            ? 'text-red-700 dark:text-red-400'
                            : evt.severity === 'warning'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {evt.severity === 'critical' && (
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{evt.title}</span>
                      </span>
                      <span className="text-[11px] text-slate-400 whitespace-nowrap">
                        {evt.timestamp}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{evt.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
