import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '';

  useEffect(() => {
    if (!showGuide || !appUrl) return;
    let active = true;
    QRCode.toDataURL(appUrl, {
      width: 196,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [showGuide, appUrl]);

  // Hide completely when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleCopyUrl = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be restricted in iframe
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable && !isIOS) {
            void install();
          } else {
            setShowGuide(true);
          }
        }}
        aria-label={isInstallable && !isIOS ? 'تثبيت التطبيق' : 'تثبيت على الآيفون'}
        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-xs font-medium text-blue-800 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 sm:px-3 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/50"
      >
        {isInstallable && !isIOS ? (
          <>
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">تثبيت التطبيق</span>
          </>
        ) : (
          <>
            <Smartphone className="h-3.5 w-3.5" />
            <span className="hidden md:inline">تثبيت على الآيفون</span>
            <span className="hidden sm:inline md:hidden">آيفون</span>
          </>
        )}
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <img
                    src="/apple-touch-icon.png"
                    alt="أيقونة تطبيق مدار للآيفون"
                    className="h-12 w-12 rounded-xl border border-slate-200 shadow-xs dark:border-slate-700"
                  />
                  <div>
                    <h2
                      id="ios-install-title"
                      className="text-base font-semibold text-slate-900 dark:text-slate-100"
                    >
                      تثبيت مدار على الآيفون (iOS)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      يعمل كتطبيق مستقل بملء الشاشة بدون شريط المتصفح وبدون إنترنت
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="إغلاق نافذة التثبيت"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {!isIOS && qrDataUrl && (
                  <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                    <div className="rounded-lg bg-white p-2 border border-slate-200">
                      <img
                        src={qrDataUrl}
                        alt="رمز QR لفتح تطبيق مدار على الآيفون"
                        className="h-36 w-36"
                      />
                    </div>
                    <p className="mt-2.5 text-center text-xs text-slate-600 dark:text-slate-400">
                      وجّه كاميرا الآيفون لمسح الرمز وفتح التطبيق مباشرة في متصفح{' '}
                      <strong className="text-slate-900 dark:text-slate-100">Safari</strong>
                    </p>
                  </div>
                )}

                <ol className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-700 font-mono text-[11px] font-semibold text-white">
                      1
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      افتح رابط التطبيق على الآيفون باستخدام متصفح{' '}
                      <strong className="text-slate-900 dark:text-slate-100">Safari</strong> (تثبيت تطبيقات الويب على iOS يتطلب Safari).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-700 font-mono text-[11px] font-semibold text-white">
                      2
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      اضغط على زر{' '}
                      <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-slate-100">
                        المشاركة (Share)
                        <Share className="inline h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                      </strong>{' '}
                      في الشريط السفلي لمتصفح Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-700 font-mono text-[11px] font-semibold text-white">
                      3
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      مرّر للأسفل واختر{' '}
                      <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-slate-100">
                        إضافة إلى الصفحة الرئيسية (Add to Home Screen)
                        <PlusSquare className="inline h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                      </strong>{' '}
                      ثم اضغط <strong className="text-slate-900 dark:text-slate-100">إضافة</strong>.
                    </span>
                  </li>
                </ol>

                <div className="flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>تم نسخ رابط التطبيق</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ رابط التطبيق للآيفون</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGuide(false)}
                    className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    حسناً
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
