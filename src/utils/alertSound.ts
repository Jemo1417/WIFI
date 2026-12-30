export type AlertSoundSeverity = 'info' | 'warning' | 'critical';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

interface ToneStep {
  freq: number;
  startOffsetSec: number;
  durationSec: number;
  type: OscillatorType;
  peakGain: number;
}

const SOUND_PATTERNS: Record<AlertSoundSeverity, ToneStep[]> = {
  // Two-tone attentive chime for a new unknown device attempting to connect
  warning: [
    { freq: 880, startOffsetSec: 0, durationSec: 0.14, type: 'sine', peakGain: 0.16 },
    { freq: 1174.66, startOffsetSec: 0.16, durationSec: 0.22, type: 'sine', peakGain: 0.18 },
  ],
  // Urgent triple-pulse security siren for blocked intrusion / 3-strike lockout
  critical: [
    { freq: 987.77, startOffsetSec: 0, durationSec: 0.11, type: 'triangle', peakGain: 0.2 },
    { freq: 739.99, startOffsetSec: 0.13, durationSec: 0.11, type: 'triangle', peakGain: 0.2 },
    { freq: 987.77, startOffsetSec: 0.26, durationSec: 0.18, type: 'triangle', peakGain: 0.22 },
  ],
  // Gentle crisp chime for allowed new device notification
  info: [
    { freq: 659.25, startOffsetSec: 0, durationSec: 0.12, type: 'sine', peakGain: 0.12 },
    { freq: 880, startOffsetSec: 0.13, durationSec: 0.16, type: 'sine', peakGain: 0.12 },
  ],
};

/**
 * Synthesizes a clean, zero-asset notification sound via the Web Audio API.
 * Returns true if audio playback was scheduled, false if unavailable.
 */
export function playSecurityAlertSound(severity: AlertSoundSeverity): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    const now = ctx.currentTime;
    const steps = SOUND_PATTERNS[severity] ?? SOUND_PATTERNS.warning;

    for (const step of steps) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = step.type;
      osc.frequency.setValueAtTime(step.freq, now + step.startOffsetSec);

      const tStart = now + step.startOffsetSec;
      const tEnd = tStart + step.durationSec;
      gain.gain.setValueAtTime(0.0001, tStart);
      gain.gain.exponentialRampToValueAtTime(step.peakGain, tStart + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(tStart);
      osc.stop(tEnd + 0.01);
    }
    return true;
  } catch {
    return false;
  }
}
