import React, { useState } from 'react';
import { Lock, LockOpen, ShieldAlert } from 'lucide-react';
import { MAX_PIN_ATTEMPTS, PinAttemptOutcome } from '../utils/pinLockLogic';

interface PinUnlockBannerProps {
  title: string;
  description: string;
  failedAttempts: number;
  remainingLockSeconds: number;
  onUnlockWithPin: (pin: string) => PinAttemptOutcome;
}

export function PinUnlockBanner({
  title,
  description,
  failedAttempts,
  remainingLockSeconds,
  onUnlockWithPin,
}: PinUnlockBannerProps) {
  const [pinInput, setPinInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isTemporarilyLockedOut = remainingLockSeconds > 0;
  const remainingAttempts = Math.max(0, MAX_PIN_ATTEMPTS - failedAttempts);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isTemporarilyLockedOut) return;
    const outcome = onUnlockWithPin(pinInput.trim());
    if (outcome.success) {
      setPinInput('');
      setErrorMessage(null);
    } else {
      setPinInput('');
      setErrorMessage(outcome.errorMessage);
    }
  };

  return (
    <section
      className={`rounded-xl border p-5 ${
        isTemporarilyLockedOut
          ? 'border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40'
          : 'border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/35'
      }`}
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          {isTemporarilyLockedOut ? (
            <ShieldAlert className="mt-0.5 h-5 w-5 text-red-700 dark:text-red-400 shrink-0" />
          ) : (
            <Lock className="mt-0.5 h-5 w-5 text-amber-800 dark:text-amber-400 shrink-0" />
          )}
          <div>
            <h2
              className={`text-sm font-semibold ${
                isTemporarilyLockedOut
                  ? 'text-red-950 dark:text-red-100'
                  : 'text-amber-950 dark:text-amber-100'
              }`}
            >
              {isTemporarilyLockedOut
                ? 'تم القفل مؤقتاً بعد 3 محاولات خاطئة لرمز PIN'
                : title}
            </h2>
            <p
              className={`mt-1 text-xs ${
                isTemporarilyLockedOut
                  ? 'text-red-800 dark:text-red-200'
                  : 'text-amber-900 dark:text-amber-200'
              }`}
            >
              {isTemporarilyLockedOut ? (
                <>
                  حماية ضد التخمين مفعلة. يمكنك المحاولة مجدداً خلال{' '}
                  <span className="font-mono font-semibold tabular-nums ltr-inline">
                    {remainingLockSeconds}s
                  </span>
                  .
                </>
              ) : (
                <>
                  {description}{' '}
                  <span className="font-medium">
                    (المحاولات المتبقية:{' '}
                    <span className="font-mono tabular-nums ltr-inline">
                      {remainingAttempts}/{MAX_PIN_ATTEMPTS}
                    </span>
                    )
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 shrink-0">
          <label htmlFor="pin-unlock-input" className="sr-only">
            الرمز السري لفتح القفل
          </label>
          <input
            id="pin-unlock-input"
            type="password"
            inputMode="numeric"
            disabled={isTemporarilyLockedOut}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder={isTemporarilyLockedOut ? 'مقفل مؤقتاً' : 'أدخل رمز PIN'}
            className="w-36 rounded-lg border border-amber-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={isTemporarilyLockedOut || !pinInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <LockOpen className="h-4 w-4" />
            <span>فتح القفل</span>
          </button>
        </form>
      </div>

      {errorMessage && !isTemporarilyLockedOut && (
        <p className="mt-2.5 text-xs font-medium text-red-700 dark:text-red-400">
          {errorMessage}
        </p>
      )}
    </section>
  );
}
