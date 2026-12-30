import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Network,
  RefreshCw,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { WifiConfig, WifiSecurityType } from '../types/network';
import {
  buildWifiQrPayload,
  evaluatePasswordStrength,
  generateStrongPassword,
  getUtf8ByteLength,
  validatePrivateGatewayIp,
  validateWifiConfig,
} from '../utils/networkLogic';
import { PinAttemptOutcome } from '../utils/pinLockLogic';
import { PinUnlockBanner } from './PinUnlockBanner';

interface WifiSettingsViewProps {
  wifi: WifiConfig;
  gatewayIp: string;
  isLocked: boolean;
  failedAttempts: number;
  remainingLockSeconds: number;
  onUnlockWithPin: (pin: string) => PinAttemptOutcome;
  onLockNow: () => void;
  antiTamperEnabled: boolean;
  onSaveWifi: (nextConfig: WifiConfig, nextGatewayIp?: string) => void;
}

const GATEWAY_PRESETS = ['192.168.88.1', '10.0.10.1', '172.16.20.1'];

export function WifiSettingsView({
  wifi,
  gatewayIp,
  isLocked,
  failedAttempts,
  remainingLockSeconds,
  onUnlockWithPin,
  onLockNow,
  antiTamperEnabled,
  onSaveWifi,
}: WifiSettingsViewProps) {
  const [draft, setDraft] = useState<WifiConfig>(wifi);
  const [draftGatewayIp, setDraftGatewayIp] = useState<string>(gatewayIp);
  const [showPassword, setShowPassword] = useState(false);
  const [showGuestPassword, setShowGuestPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [qrSvgUrl, setQrSvgUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraft(wifi);
  }, [wifi]);

  useEffect(() => {
    setDraftGatewayIp(gatewayIp);
  }, [gatewayIp]);

  const validation = validateWifiConfig(draft);
  const gatewayValidation = validatePrivateGatewayIp(draftGatewayIp);
  const strength = evaluatePasswordStrength(draft.password);
  const ssidBytes = getUtf8ByteLength(draft.ssid.trim());
  const isDirty =
    JSON.stringify(draft) !== JSON.stringify(wifi) ||
    draftGatewayIp.trim() !== gatewayIp;

  const qrPayload = buildWifiQrPayload(
    draft.ssid || wifi.ssid,
    draft.password,
    draft.security,
    draft.hidden
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrSvgUrl(url);
      })
      .catch(() => {
        if (active) setQrSvgUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!validation.valid || !gatewayValidation.valid || isLocked) return;

    setSaving(true);
    window.setTimeout(() => {
      onSaveWifi(
        {
          ...draft,
          ssid: draft.ssid.trim(),
          guestSsid: draft.guestSsid.trim(),
        },
        draftGatewayIp.trim()
      );
      setSaving(false);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3200);
    }, 260);
  };

  const handleCopyCredentials = async () => {
    const text = `اسم الشبكة: ${draft.ssid}\nكلمة المرور: ${
      draft.security === 'OPEN' ? 'بدون كلمة مرور' : draft.password
    }\nعنوان البوابة (IP): ${draftGatewayIp}\nحالة الشبكة: ${
      draft.hidden ? 'مخفية (أدخل الاسم يدوياً)' : 'ظاهرة'
    }`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadQr = () => {
    if (!qrSvgUrl) return;
    const link = document.createElement('a');
    link.href = qrSvgUrl;
    link.download = `wifi-${draft.ssid.replace(/[^a-zA-Z0-9_-]/g, '_') || 'network'}.png`;
    link.click();
  };

  const strengthColor =
    strength.score >= 4
      ? 'bg-emerald-600'
      : strength.score === 3
      ? 'bg-blue-700'
      : strength.score === 2
      ? 'bg-amber-600'
      : 'bg-red-600';

  return (
    <div className="space-y-6">
      {isLocked && (
        <PinUnlockBanner
          title="إعدادات الشبكة وعنوان الـ IP محمية بقفل PIN"
          description="أدخل الرمز السري للراوتر لتغيير اسم الشبكة أو عنوان الـ IP أو كلمة المرور أو إخفاء الشبكة."
          failedAttempts={failedAttempts}
          remainingLockSeconds={remainingLockSeconds}
          onUnlockWithPin={onUnlockWithPin}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Main Settings Form (8 cols) */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 space-y-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                اسم الشبكة، عنوان الـ IP، وإخفاء الواي فاي
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                تغيير اسم الشبكة (SSID)، تعديل عنوان البوابة (Gateway IP)، إخفاء البث وتحديث كلمة المرور
              </p>
            </div>
            {antiTamperEnabled && !isLocked && (
              <button
                type="button"
                onClick={onLockNow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>إعادة القفل الآن</span>
              </button>
            )}
          </div>

          <fieldset disabled={isLocked} className="space-y-6 disabled:opacity-60">
            {/* Master Power Toggle */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  تفعيل البث اللاسلكي (Wi-Fi)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  عند الإيقاف يتم فصل جميع الأجهزة اللاسلكية فوراً مع بقاء اتصال الكابل
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.enabled}
                aria-label="تفعيل البث اللاسلكي"
                onClick={() => setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  draft.enabled ? 'bg-blue-700 dark:bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    draft.enabled ? '-translate-x-6' : '-translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* SSID Name + Gateway IP Row */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800">
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="wifi-ssid"
                    className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    اسم الشبكة (SSID)
                  </label>
                  <span
                    className={`text-xs ${
                      ssidBytes > 32
                        ? 'font-semibold text-red-700 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span className="font-mono tabular-nums ltr-inline">{ssidBytes} / 32</span> بايت
                  </span>
                </div>
                <input
                  id="wifi-ssid"
                  type="text"
                  value={draft.ssid}
                  onChange={(e) => setDraft((prev) => ({ ...prev, ssid: e.target.value }))}
                  placeholder="مثال: Madar-Home-5G"
                  className={`mt-2 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 dark:bg-slate-950 dark:text-slate-100 ${
                    (submitted || draft.ssid !== wifi.ssid) && validation.errors.ssid
                      ? 'border-red-400 focus:border-red-600'
                      : 'border-slate-300 focus:border-blue-700 dark:border-slate-700'
                  }`}
                />
                {(submitted || draft.ssid !== wifi.ssid) && validation.errors.ssid && (
                  <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                    {validation.errors.ssid}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="gateway-ip-input"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    <Network className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                    <span>عنوان البوابة (Gateway IP)</span>
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    لتغيير العنوان الافتراضي
                  </span>
                </div>
                <input
                  id="gateway-ip-input"
                  type="text"
                  value={draftGatewayIp}
                  onChange={(e) => setDraftGatewayIp(e.target.value)}
                  placeholder="192.168.88.1"
                  className={`mt-2 w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 ltr-inline text-right focus:outline-none focus:ring-2 focus:ring-blue-700/20 dark:bg-slate-950 dark:text-slate-100 ${
                    (submitted || draftGatewayIp !== gatewayIp) && !gatewayValidation.valid
                      ? 'border-red-400 focus:border-red-600'
                      : 'border-slate-300 focus:border-blue-700 dark:border-slate-700'
                  }`}
                />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">نطاقات آمنة:</span>
                  {GATEWAY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDraftGatewayIp(preset)}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {(submitted || draftGatewayIp !== gatewayIp) && gatewayValidation.error && (
                  <p className="mt-1 text-xs font-medium text-red-700 dark:text-red-400">
                    {gatewayValidation.error}
                  </p>
                )}
              </div>
            </div>

            {/* Hide Network Toggle */}
            <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    إخفاء الشبكة (Hide SSID Broadcast)
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    عند التفعيل لن يظهر اسم الشبكة في قوائم الواي فاي، ويجب إدخال الاسم يدوياً أو مسح رمز QR للاتصال.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.hidden}
                  aria-label="إخفاء الشبكة (Hide SSID Broadcast)"
                  onClick={() => setDraft((prev) => ({ ...prev, hidden: !prev.hidden }))}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    draft.hidden ? 'bg-amber-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      draft.hidden ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Live Phone Discovery Preview */}
              <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 pb-2 border-b border-slate-200/70 dark:border-slate-700">
                  <span>معاينة ظهور الشبكة على الهواتف المجاورة</span>
                  <span className="font-medium">
                    {!draft.enabled ? 'البث متوقف' : draft.hidden ? 'الشبكة مخفية' : 'الشبكة ظاهرة'}
                  </span>
                </div>
                <div className="mt-2.5 space-y-2">
                  {!draft.enabled ? (
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <WifiOff className="h-4 w-4" />
                      <span>الشبكة غير متاحة للاتصال حالياً</span>
                    </div>
                  ) : draft.hidden ? (
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
                        <EyeOff className="h-4 w-4" />
                        <span>شبكة مخفية (لا تظهر باسمها في القائمة)</span>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">اتصال يدوي / QR فقط</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                        <Wifi className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                        <span className="font-mono ltr-inline">{draft.ssid || '—'}</span>
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        ظاهرة للجميع
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Security Protocol & Password */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800">
              <div>
                <label
                  htmlFor="wifi-security"
                  className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                >
                  بروتوكول التشفير
                </label>
                <select
                  id="wifi-security"
                  value={draft.security}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      security: e.target.value as WifiSecurityType,
                    }))
                  }
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="WPA3-Personal">WPA3-Personal (الأعلى أماناً)</option>
                  <option value="WPA2/WPA3-Mixed">WPA2 / WPA3 مختلط (موصى به)</option>
                  <option value="WPA2-PSK">WPA2-PSK (توافق تقليدي)</option>
                  <option value="OPEN">مفتوحة بدون كلمة مرور (غير آمن)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="wifi-password"
                    className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    كلمة مرور الشبكة
                  </label>
                  {draft.security !== 'OPEN' && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          password: generateStrongPassword(14),
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>توليد قوية</span>
                    </button>
                  )}
                </div>
                <div className="relative mt-2">
                  <input
                    id="wifi-password"
                    type={showPassword ? 'text' : 'password'}
                    disabled={draft.security === 'OPEN'}
                    value={draft.security === 'OPEN' ? '' : draft.password}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, password: e.target.value }))
                    }
                    placeholder={
                      draft.security === 'OPEN' ? 'الشبكة مفتوحة' : '8 أحرف على الأقل'
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 font-mono text-sm text-slate-900 ltr-inline text-right focus:border-blue-700 focus:outline-none disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800"
                  />
                  {draft.security !== 'OPEN' && (
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute inset-y-0 left-0 flex items-center px-3 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
                {draft.security !== 'OPEN' && (
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="flex flex-1 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className={`h-1.5 flex-1 rounded-full ${
                            step <= strength.score
                              ? strengthColor
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      {strength.label}
                    </span>
                  </div>
                )}
                {submitted && validation.errors.password && (
                  <p className="mt-1 text-xs font-medium text-red-700 dark:text-red-400">
                    {validation.errors.password}
                  </p>
                )}
              </div>
            </div>

            {/* Frequency Bands & Channels */}
            <div className="border-t border-slate-100 pt-5 space-y-4 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                نطاقات التردد والقنوات اللاسلكية
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-3 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        <span className="font-mono ltr-inline">5 GHz</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        سرعة عالية وتداخل أقل
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="تفعيل نطاق 5 GHz"
                      checked={draft.band5Enabled}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, band5Enabled: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ch-5"
                      className="block text-xs text-slate-600 dark:text-slate-400"
                    >
                      القناة
                    </label>
                    <select
                      id="ch-5"
                      value={draft.channel5}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          channel5: e.target.value as WifiConfig['channel5'],
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <option value="auto">تلقائي (الأقل ازدحاماً)</option>
                      <option value="36">القناة 36</option>
                      <option value="44">القناة 44</option>
                      <option value="149">القناة 149</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        <span className="font-mono ltr-inline">2.4 GHz</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        تغطية أوسع للأجهزة الذكية
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="تفعيل نطاق 2.4 GHz"
                      checked={draft.band24Enabled}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, band24Enabled: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ch-24"
                      className="block text-xs text-slate-600 dark:text-slate-400"
                    >
                      القناة
                    </label>
                    <select
                      id="ch-24"
                      value={draft.channel24}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          channel24: e.target.value as WifiConfig['channel24'],
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <option value="auto">تلقائي (الأقل ازدحاماً)</option>
                      <option value="1">القناة 1</option>
                      <option value="6">القناة 6</option>
                      <option value="11">القناة 11</option>
                    </select>
                  </div>
                </div>
              </div>
              {submitted && validation.errors.bands && (
                <p className="text-xs font-medium text-red-700 dark:text-red-400">
                  {validation.errors.bands}
                </p>
              )}
            </div>

            {/* Guest Network */}
            <div className="border-t border-slate-100 pt-5 space-y-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    شبكة الضيوف المعزولة (Guest Wi-Fi)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    تمنح الزوار إنترنت محدود السرعة مع عزلهم تماماً عن أجهزتك المنزلية
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.guestEnabled}
                  aria-label="تفعيل شبكة الضيوف"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, guestEnabled: !prev.guestEnabled }))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    draft.guestEnabled
                      ? 'bg-blue-700 dark:bg-blue-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      draft.guestEnabled ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {draft.guestEnabled && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-1">
                  <div>
                    <label
                      htmlFor="guest-ssid"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      اسم شبكة الضيوف
                    </label>
                    <input
                      id="guest-ssid"
                      type="text"
                      value={draft.guestSsid}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, guestSsid: e.target.value }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    {submitted && validation.errors.guestSsid && (
                      <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                        {validation.errors.guestSsid}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="guest-pass"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      كلمة مرور الضيوف
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="guest-pass"
                        type={showGuestPassword ? 'text' : 'password'}
                        value={draft.guestPassword}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, guestPassword: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 font-mono text-sm text-slate-900 ltr-inline text-right dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGuestPassword((v) => !v)}
                        aria-label="إظهار أو إخفاء كلمة مرور الضيوف"
                        className="absolute inset-y-0 left-0 flex items-center px-2.5 text-slate-500 dark:text-slate-400"
                      >
                        {showGuestPassword ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                    {submitted && validation.errors.guestPassword && (
                      <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                        {validation.errors.guestPassword}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="guest-limit"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      حد سرعة الضيوف
                    </label>
                    <select
                      id="guest-limit"
                      value={draft.guestSpeedLimitMbps}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          guestSpeedLimitMbps: Number(e.target.value),
                        }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value={10}>10 Mbps</option>
                      <option value={25}>25 Mbps</option>
                      <option value={50}>50 Mbps</option>
                      <option value={100}>100 Mbps</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </fieldset>

          {/* Form Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="text-xs">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                  <Check className="h-4 w-4" />
                  <span>تم حفظ وتطبيق إعدادات الشبكة والـ IP بنجاح</span>
                </span>
              ) : isDirty ? (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  لديك تغييرات غير محفوظة
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  جميع الإعدادات محدثة ومطبقة
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              {isDirty && !isLocked && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(wifi);
                    setDraftGatewayIp(gatewayIp);
                    setSubmitted(false);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  تراجع
                </button>
              )}
              <button
                type="submit"
                disabled={isLocked || saving}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {saving && <RefreshCw className="h-4 w-4 animate-spin" />}
                <span>{saving ? 'جارٍ التطبيق...' : 'حفظ التغييرات'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Side Column: Scannable Wi-Fi QR Code (4 cols) */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              رمز QR للاتصال السريع
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              امسح الرمز بكاميرا الهاتف للاتصال مباشرة حتى لو كانت الشبكة مخفية دون الحاجة لإدخال كلمة المرور يدوياً.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60">
            {qrSvgUrl ? (
              <img
                src={qrSvgUrl}
                alt={`رمز QR لشبكة ${draft.ssid}`}
                className="h-48 w-48 rounded bg-white p-2 border border-slate-200"
              />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-500">
                جارٍ توليد الرمز...
              </div>
            )}
            <p className="mt-3 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 ltr-inline">
              {draft.ssid || '—'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {draft.hidden ? 'مشفّر مع علامة الشبكة المخفية' : 'شبكة ظاهرة'} ·{' '}
              <span className="font-mono ltr-inline">{draftGatewayIp}</span>
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? 'تم النسخ إلى الحافظة' : 'نسخ بيانات الشبكة'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrSvgUrl}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-4 w-4" />
              <span>تحميل صورة رمز QR</span>
            </button>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              كيف تتصل الأجهزة الجديدة بالشبكة المخفية؟
            </h3>
            <div className="space-y-2 leading-relaxed">
              <p>
                <strong className="text-slate-800 dark:text-slate-200">الآيفون (iPhone):</strong>{' '}
                الإعدادات ← <span className="font-mono ltr-inline">Wi-Fi</span> ← اختر{' '}
                <strong className="text-slate-800 dark:text-slate-200">أخرى (Other)</strong> ← اكتب الاسم{' '}
                <span className="font-mono ltr-inline font-semibold text-slate-900 dark:text-slate-100">
                  {draft.ssid || '—'}
                </span>{' '}
                بدقة ← اختر نوع الأمان{' '}
                <span className="font-mono ltr-inline">{draft.security}</span> ← أدخل كلمة المرور واضغط انضمام.
              </p>
              <p>
                <strong className="text-slate-800 dark:text-slate-200">الأندرويد (Android):</strong>{' '}
                الإعدادات ← <span className="font-mono ltr-inline">Wi-Fi</span> ←{' '}
                <strong className="text-slate-800 dark:text-slate-200">إضافة شبكة (Add Network)</strong> ← أدخل الاسم ونوع التشفير وكلمة المرور ثم حفظ.
              </p>
              <p>
                <strong className="text-slate-800 dark:text-slate-200">الأسرع:</strong>{' '}
                امسح رمز QR بالأعلى بكاميرا الهاتف للانضمام الفوري للشبكة المخفية.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              تطبيق التغييرات على الراوتر المنزلي الحقيقي يتم من صفحة الراوتر المحلية عبر عنوان البوابة في متصفحك (المتصفحات تمنع المواقع السحابية من تعديل راوترك مباشرة لحمايتك).
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
