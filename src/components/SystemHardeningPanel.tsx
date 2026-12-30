import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Flame,
  HardDrive,
  Lock,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { NetworkState, SecurityConfig } from '../types/network';
import {
  createBackupJson,
  LATEST_FIRMWARE_VERSION,
  parseAndValidateBackupJson,
} from '../utils/networkBackup';

interface SystemHardeningPanelProps {
  state: NetworkState;
  isLocked: boolean;
  onUpdateSecurity: (patch: Partial<SecurityConfig>) => void;
  onInstallFirmwareUpdate: () => void;
  onBackupExported: () => void;
  onRestoreBackup: (nextState: NetworkState) => void;
}

export function SystemHardeningPanel({
  state,
  isLocked,
  onUpdateSecurity,
  onInstallFirmwareUpdate,
  onBackupExported,
  onRestoreBackup,
}: SystemHardeningPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [updatingFirmware, setUpdatingFirmware] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const firewallIdsEnabled = state.security.firewallIdsEnabled !== false;
  const tlsManagementOnly = state.security.tlsManagementOnly !== false;
  const firmwareVersion = state.firmwareVersion ?? 'v4.2.1-stable';
  const firmwareUpToDate =
    Boolean(state.firmwareUpToDate) || firmwareVersion === LATEST_FIRMWARE_VERSION;

  const handleFirmwareClick = () => {
    if (isLocked || firmwareUpToDate || updatingFirmware) return;
    setUpdatingFirmware(true);
    window.setTimeout(() => {
      onInstallFirmwareUpdate();
      setUpdatingFirmware(false);
    }, 650);
  };

  const handleExportBackup = () => {
    const json = createBackupJson(state);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    link.download = `madar-network-backup-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    onBackupExported();
    setBackupMessage({
      type: 'success',
      text: 'تم تصدير النسخة الاحتياطية المشفرة بالتحقق من السلامة (Integrity Hash) بنجاح.',
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (isLocked) {
      setBackupMessage({
        type: 'error',
        text: 'يرجى فتح قفل رمز PIN قبل استعادة نسخة احتياطية.',
      });
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseAndValidateBackupJson(text);
      if (!parsed.valid || !parsed.state) {
        setBackupMessage({
          type: 'error',
          text: parsed.error ?? 'ملف النسخة الاحتياطية غير صالح.',
        });
        return;
      }

      onRestoreBackup(parsed.state);
      setBackupMessage({
        type: 'success',
        text: 'تمت استعادة إعدادات الشبكة والأجهزة من النسخة الاحتياطية بنجاح بعد التحقق من سلامتها.',
      });
    } catch {
      setBackupMessage({
        type: 'error',
        text: 'تعذر قراءة الملف المختار.',
      });
    }
  };

  return (
    <section
      aria-labelledby="system-hardening-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
          <Flame className="h-3.5 w-3.5" />
          <span>حماية النظام والتشفير والنسخ الاحتياطي</span>
        </div>
        <h2
          id="system-hardening-heading"
          className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100"
        >
          جدار الحماية (Firewall/IDS)، تحديث النظام، والنسخ الاحتياطي الآمن
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          مراقبة التسلل وتشفير TLS/SSL وتحديث نظام الراوتر مع نسخ احتياطي قابل للاستعادة محمي ببصمة سلامة لمنع التلاعب
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. SPI Firewall/IDS & SSL/TLS Enforcement */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              جدار الحماية (IDS) وتشفير SSL/TLS
            </h3>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div>
              <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                جدار الحماية وكشف التسلل (SPI + IDS)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                فحص الحزم المشبوهة ومنع المسح الخبيث للمنافذ
              </p>
            </div>
            <button
              type="button"
              role="switch"
              disabled={isLocked}
              aria-checked={firewallIdsEnabled}
              aria-label="تفعيل جدار الحماية ونظام كشف التسلل IDS"
              onClick={() =>
                onUpdateSecurity({ firewallIdsEnabled: !firewallIdsEnabled })
              }
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                firewallIdsEnabled
                  ? 'bg-emerald-700 dark:bg-emerald-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                  firewallIdsEnabled ? '-translate-x-5' : '-translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                فرض تشفير النقل (HTTPS / TLS 1.3)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                منع إرسال بيانات الإدارة أو كلمات المرور دون تشفير
              </p>
            </div>
            <button
              type="button"
              role="switch"
              disabled={isLocked}
              aria-checked={tlsManagementOnly}
              aria-label="فرض تشفير SSL/TLS للوحة الإدارة"
              onClick={() =>
                onUpdateSecurity({ tlsManagementOnly: !tlsManagementOnly })
              }
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
                tlsManagementOnly
                  ? 'bg-emerald-700 dark:bg-emerald-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                  tlsManagementOnly ? '-translate-x-5' : '-translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>

        {/* 2. Firmware Security Updates */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 flex flex-col justify-between gap-3 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  تحديث نظام الراوتر (Firmware)
                </h3>
              </div>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ltr-inline ${
                  firmwareUpToDate
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300'
                }`}
              >
                {firmwareVersion}
              </span>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              {firmwareUpToDate
                ? 'نظام الراوتر محدّث بالكامل بآخر حزمة أمنية ومحصّن ضد أحدث ثغرات البرمجيات.'
                : `يتوفر تحديث أمني جديد (${LATEST_FIRMWARE_VERSION}) لسد ثغرات الشبكة وتعزيز حماية الذاكرة وبروتوكول TLS.`}
            </p>
          </div>

          {firmwareUpToDate ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>النظام محدّث بالكامل ({LATEST_FIRMWARE_VERSION})</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={isLocked || updatingFirmware}
              onClick={handleFirmwareClick}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {isLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <RefreshCw
                  className={`h-3.5 w-3.5 ${updatingFirmware ? 'animate-spin' : ''}`}
                />
              )}
              <span>
                {updatingFirmware
                  ? 'جارٍ تثبيت التحديث الأمني...'
                  : `تثبيت التحديث الأمني (${LATEST_FIRMWARE_VERSION})`}
              </span>
            </button>
          )}
        </div>

        {/* 3. Encrypted Integrity-Verified Backup & Restore */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 flex flex-col justify-between gap-3 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-slate-700 dark:text-slate-300" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  النسخ الاحتياطي والاستعادة
                </h3>
              </div>
              {state.lastBackupAt && (
                <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                  آخر نسخة: {state.lastBackupAt}
                </span>
              )}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              احتفظ بنسخة احتياطية كاملة لإعدادات الشبكة وقواعد الأمان مع بصمة تحقق (Hash) ترفض أي ملف تم التلاعب به.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير نسخة (.json)</span>
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>استعادة نسخة</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
              aria-label="اختيار ملف النسخة الاحتياطية لاستعادة الإعدادات"
            />
          </div>
        </div>
      </div>

      {backupMessage && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            backupMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-300'
          }`}
        >
          {backupMessage.text}
        </div>
      )}
    </section>
  );
}
