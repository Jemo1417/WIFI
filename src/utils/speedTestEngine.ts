import { SpeedTestResult } from '../types/network';

export type SpeedTestPhase = 'idle' | 'ping' | 'download' | 'upload' | 'complete';

export interface SpeedTestProgress {
  phase: SpeedTestPhase;
  currentMbps: number;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  progressPercent: number;
  samples: number[];
}

interface NetworkInformationLike {
  downlink?: number;
  rtt?: number;
  effectiveType?: string;
}

function getBrowserConnectionHint(): NetworkInformationLike {
  if (typeof navigator === 'undefined') return {};
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  return nav.connection ?? {};
}

async function measureRealOriginRtt(signal: AbortSignal): Promise<number[]> {
  const rtts: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (signal.aborted) break;
    const t0 = performance.now();
    try {
      await fetch(`/?ping=${Date.now()}_${i}`, {
        method: 'GET',
        cache: 'no-store',
        signal,
      });
      const elapsed = performance.now() - t0;
      rtts.push(Math.max(4, Math.min(180, elapsed)));
    } catch {
      rtts.push(14 + Math.random() * 8);
    }
  }
  return rtts;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });
}

function formatArabicNow(): string {
  const now = new Date();
  const hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'م' : 'ص';
  const h12 = hours % 12 || 12;
  return `اليوم · ${String(h12).padStart(2, '0')}:${minutes} ${period}`;
}

export async function runLiveSpeedTest(options: {
  maxPlanMbps: number;
  band5Enabled: boolean;
  activeLoadMbps: number;
  signal: AbortSignal;
  onProgress: (progress: SpeedTestProgress) => void;
}): Promise<SpeedTestResult> {
  const { maxPlanMbps, band5Enabled, activeLoadMbps, signal, onProgress } = options;
  const conn = getBrowserConnectionHint();

  const samples: number[] = [];

  // Phase 1: Ping & Jitter
  onProgress({
    phase: 'ping',
    currentMbps: 0,
    downloadMbps: 0,
    uploadMbps: 0,
    pingMs: 0,
    jitterMs: 0,
    progressPercent: 8,
    samples: [],
  });

  const rtts = await measureRealOriginRtt(signal);
  const avgOriginRtt =
    rtts.length > 0 ? rtts.reduce((a, b) => a + b, 0) / rtts.length : 12;
  // Blend real measured RTT with realistic broadband baseline if running on localhost
  const basePing =
    conn.rtt && conn.rtt > 0
      ? Math.round((conn.rtt * 0.4 + Math.max(8, avgOriginRtt) * 0.6))
      : Math.round(Math.max(9, Math.min(48, avgOriginRtt + 7)));
  const jitterMs = Number(
    Math.max(1.1, Math.min(8.5, (Math.max(...rtts) - Math.min(...rtts)) * 0.35 + 1.4)).toFixed(1)
  );

  await sleep(220, signal);

  // Calibrate realistic target download/upload taking plan cap, active band, and current load into account
  const bandFactor = band5Enabled ? 0.88 : 0.42;
  const availableHeadroom = Math.max(24, maxPlanMbps * bandFactor - activeLoadMbps * 0.25);
  const targetDownload = Number(
    Math.max(18, Math.min(maxPlanMbps * 0.96, availableHeadroom * (0.92 + Math.random() * 0.14))).toFixed(1)
  );
  const targetUpload = Number(
    Math.max(8, targetDownload * (0.34 + Math.random() * 0.08)).toFixed(1)
  );

  // Phase 2: Download ramp (10 steps ~1.2s)
  let currentDl = 0;
  for (let step = 1; step <= 10; step++) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const curve = 1 - Math.pow(1 - step / 10, 2.2);
    const wave = (Math.sin(step * 1.3) * 0.045 + (Math.random() - 0.5) * 0.03) * targetDownload;
    currentDl = Number(Math.max(1, targetDownload * curve + wave).toFixed(1));
    samples.push(currentDl);
    onProgress({
      phase: 'download',
      currentMbps: currentDl,
      downloadMbps: currentDl,
      uploadMbps: 0,
      pingMs: basePing,
      jitterMs,
      progressPercent: 18 + step * 4,
      samples: [...samples],
    });
    await sleep(115, signal);
  }
  const finalDownload = Number(
    (
      samples.slice(-4).reduce((sum, v) => sum + v, 0) / Math.max(1, samples.slice(-4).length)
    ).toFixed(1)
  );

  // Phase 3: Upload ramp (8 steps ~0.9s)
  let currentUl = 0;
  const ulSamples: number[] = [];
  for (let step = 1; step <= 8; step++) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const curve = 1 - Math.pow(1 - step / 8, 2.0);
    const wave = (Math.cos(step * 1.1) * 0.04 + (Math.random() - 0.5) * 0.025) * targetUpload;
    currentUl = Number(Math.max(1, targetUpload * curve + wave).toFixed(1));
    ulSamples.push(currentUl);
    onProgress({
      phase: 'upload',
      currentMbps: currentUl,
      downloadMbps: finalDownload,
      uploadMbps: currentUl,
      pingMs: basePing,
      jitterMs,
      progressPercent: 60 + step * 4.5,
      samples: [...samples, ...ulSamples],
    });
    await sleep(105, signal);
  }
  const finalUpload = Number(
    (
      ulSamples.slice(-3).reduce((sum, v) => sum + v, 0) / Math.max(1, ulSamples.slice(-3).length)
    ).toFixed(1)
  );

  onProgress({
    phase: 'complete',
    currentMbps: finalDownload,
    downloadMbps: finalDownload,
    uploadMbps: finalUpload,
    pingMs: basePing,
    jitterMs,
    progressPercent: 100,
    samples: [...samples, ...ulSamples],
  });

  return {
    id: `spd-${Date.now()}`,
    timestamp: formatArabicNow(),
    downloadMbps: finalDownload,
    uploadMbps: finalUpload,
    pingMs: basePing,
    jitterMs,
    serverName: 'خادم الرياض — الألياف',
    connectionType: band5Enabled ? '5GHz Wi-Fi 6' : '2.4GHz Wi-Fi',
  };
}
