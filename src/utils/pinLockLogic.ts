export const MAX_PIN_ATTEMPTS = 3;
export const PIN_LOCKOUT_DURATION_MS = 60_000;

export interface PinLockState {
  unlocked: boolean;
  failedAttempts: number;
  lockedUntilMs: number | null;
}

export const INITIAL_PIN_LOCK_STATE: PinLockState = {
  unlocked: false,
  failedAttempts: 0,
  lockedUntilMs: null,
};

export interface PinAttemptOutcome {
  nextState: PinLockState;
  success: boolean;
  lockedOut: boolean;
  justLockedOut: boolean;
  remainingAttempts: number;
  remainingLockSeconds: number;
  errorMessage: string | null;
}

export function getRemainingLockSeconds(
  state: PinLockState,
  nowMs: number
): number {
  if (!state.lockedUntilMs || state.lockedUntilMs <= nowMs) {
    return 0;
  }
  return Math.ceil((state.lockedUntilMs - nowMs) / 1000);
}

export function evaluatePinAttempt(
  state: PinLockState,
  enteredPin: string,
  expectedPin: string,
  nowMs: number
): PinAttemptOutcome {
  const activeLockSeconds = getRemainingLockSeconds(state, nowMs);
  if (activeLockSeconds > 0) {
    return {
      nextState: state,
      success: false,
      lockedOut: true,
      justLockedOut: false,
      remainingAttempts: 0,
      remainingLockSeconds: activeLockSeconds,
      errorMessage: `تم قفل المحاولات مؤقتاً بعد ${MAX_PIN_ATTEMPTS} محاولات خاطئة. أعد المحاولة خلال ${activeLockSeconds} ثانية.`,
    };
  }

  // If a previous lockout expired, clear counters before checking
  const normalizedFailed =
    state.lockedUntilMs !== null && state.lockedUntilMs <= nowMs
      ? 0
      : state.failedAttempts;

  if (enteredPin.trim() === expectedPin) {
    return {
      nextState: {
        unlocked: true,
        failedAttempts: 0,
        lockedUntilMs: null,
      },
      success: true,
      lockedOut: false,
      justLockedOut: false,
      remainingAttempts: MAX_PIN_ATTEMPTS,
      remainingLockSeconds: 0,
      errorMessage: null,
    };
  }

  const nextFailed = normalizedFailed + 1;
  if (nextFailed >= MAX_PIN_ATTEMPTS) {
    const lockedUntilMs = nowMs + PIN_LOCKOUT_DURATION_MS;
    const lockSecs = Math.ceil(PIN_LOCKOUT_DURATION_MS / 1000);
    return {
      nextState: {
        unlocked: false,
        failedAttempts: nextFailed,
        lockedUntilMs,
      },
      success: false,
      lockedOut: true,
      justLockedOut: true,
      remainingAttempts: 0,
      remainingLockSeconds: lockSecs,
      errorMessage: `تم القفل المؤقت لمدة ${lockSecs} ثانية بعد ${MAX_PIN_ATTEMPTS} محاولات خاطئة متتالية.`,
    };
  }

  const remaining = MAX_PIN_ATTEMPTS - nextFailed;
  return {
    nextState: {
      unlocked: false,
      failedAttempts: nextFailed,
      lockedUntilMs: null,
    },
    success: false,
    lockedOut: false,
    justLockedOut: false,
    remainingAttempts: remaining,
    remainingLockSeconds: 0,
    errorMessage: `الرمز السري غير صحيح. تبقى لك ${remaining} ${
      remaining === 1 ? 'محاولة واحدة' : 'محاولات'
    } قبل القفل المؤقت.`,
  };
}
