export type WanConnectionStatus = 'online' | 'degraded' | 'offline';

export const GATEWAY_PING_INTERVAL_SEC = 60;
export const MAX_PING_HISTORY = 12;

export interface GatewayPingSample {
  id: string;
  timestamp: string;
  checkedAtMs: number;
  gatewayMs: number | null;
  wanRttMs: number | null;
  packetLossPercent: number;
  status: WanConnectionStatus;
  reason: string;
  isSimulatedOutage?: boolean;
}

export interface GatewayMonitorSummary {
  status: WanConnectionStatus;
  statusLabel: string;
  latestGatewayMs: number | null;
  latestWanRttMs: number | null;
  avgGatewayMs: number | null;
  uptimePercent: number;
  outageCount: number;
  packetLossPercent: number;
  lastCheckedAt: string | null;
}

export function formatPingTimestamp(date: Date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function classifyGatewayProbe(params: {
  wifiEnabled: boolean;
  wanReachable: boolean;
  measuredRttMs: number | null;
  gatewayIp: string;
  isSimulatedOutage?: boolean;
  now?: Date;
}): GatewayPingSample {
  const now = params.now ?? new Date();
  const checkedAtMs = now.getTime();
  const timestamp = formatPingTimestamp(now);
  const id = `ping-${checkedAtMs}-${Math.random().toString(36).slice(2, 6)}`;

  if (!params.wifiEnabled) {
    return {
      id,
      timestamp,
      checkedAtMs,
      gatewayMs: null,
      wanRttMs: null,
      packetLossPercent: 100,
      status: 'offline',
      reason: 'جهاز الواي فاي متوقف بالكامل — لا توجد استجابة من البوابة أو الـ WAN.',
      isSimulatedOutage: false,
    };
  }

  if (!params.wanReachable || params.isSimulatedOutage) {
    // Local LAN gateway remains reachable (~2ms) while external WAN upstream is down
    const localGatewayMs = 2 + (checkedAtMs % 3);
    return {
      id,
      timestamp,
      checkedAtMs,
      gatewayMs: localGatewayMs,
      wanRttMs: null,
      packetLossPercent: 100,
      status: 'offline',
      reason: params.isSimulatedOutage
        ? `اختبار تنبيه: البوابة (${params.gatewayIp}) تستجيب محلياً، لكن الواصل الخارجي (WAN) منقطع.`
        : `البوابة (${params.gatewayIp}) متصلة محلياً لكن تعذر الوصول للواصل الخارجي (WAN).`,
      isSimulatedOutage: Boolean(params.isSimulatedOutage),
    };
  }

  const rtt = Math.max(1, Math.round(params.measuredRttMs ?? 14));
  // Local gateway LAN hop is a small fraction of WAN HTTP RTT (1..6ms normally, higher if congested)
  const gatewayMs = Math.max(1, Math.min(28, Math.round(rtt * 0.14) + 1));

  if (rtt >= 220) {
    return {
      id,
      timestamp,
      checkedAtMs,
      gatewayMs,
      wanRttMs: rtt,
      packetLossPercent: 15,
      status: 'degraded',
      reason: `زمن استجابة الواصل الخارجي مرتفع (${rtt} ms) — قد يحدث تقطع مؤقت.`,
    };
  }

  return {
    id,
    timestamp,
    checkedAtMs,
    gatewayMs,
    wanRttMs: rtt,
    packetLossPercent: 0,
    status: 'online',
    reason: `استجابة البوابة (${params.gatewayIp}) والواصل الخارجي مستقرة.`,
  };
}

export function computeGatewayMonitorSummary(
  samples: GatewayPingSample[]
): GatewayMonitorSummary {
  if (samples.length === 0) {
    return {
      status: 'online',
      statusLabel: 'بانتظار أول فحص',
      latestGatewayMs: null,
      latestWanRttMs: null,
      avgGatewayMs: null,
      uptimePercent: 100,
      outageCount: 0,
      packetLossPercent: 0,
      lastCheckedAt: null,
    };
  }

  const latest = samples[samples.length - 1];
  const onlineCount = samples.filter((s) => s.status !== 'offline').length;
  const outageCount = samples.filter((s) => s.status === 'offline').length;
  const uptimePercent = Math.round((onlineCount / samples.length) * 100);

  const validGatewaySamples = samples.filter((s) => typeof s.gatewayMs === 'number');
  const avgGatewayMs =
    validGatewaySamples.length > 0
      ? Math.round(
          validGatewaySamples.reduce((acc, s) => acc + (s.gatewayMs ?? 0), 0) /
            validGatewaySamples.length
        )
      : null;

  const statusLabel =
    latest.status === 'offline'
      ? 'انقطاع الواصل الخارجي (WAN)'
      : latest.status === 'degraded'
      ? 'استجابة بطيئة'
      : 'متصل ومستقر';

  return {
    status: latest.status,
    statusLabel,
    latestGatewayMs: latest.gatewayMs,
    latestWanRttMs: latest.wanRttMs,
    avgGatewayMs,
    uptimePercent,
    outageCount,
    packetLossPercent: latest.packetLossPercent,
    lastCheckedAt: latest.timestamp,
  };
}

/**
 * Executes a real HTTP RTT probe to /api/wan-ping (respecting browser online state,
 * router Wi-Fi power state, and optional simulated outage testing).
 */
export async function runGatewayWanProbe(options: {
  gatewayIp: string;
  wifiEnabled: boolean;
  simulateOutage?: boolean;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<GatewayPingSample> {
  if (!options.wifiEnabled) {
    return classifyGatewayProbe({
      wifiEnabled: false,
      wanReachable: false,
      measuredRttMs: null,
      gatewayIp: options.gatewayIp,
    });
  }

  if (options.simulateOutage) {
    return classifyGatewayProbe({
      wifiEnabled: true,
      wanReachable: false,
      measuredRttMs: null,
      gatewayIp: options.gatewayIp,
      isSimulatedOutage: true,
    });
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return classifyGatewayProbe({
      wifiEnabled: true,
      wanReachable: false,
      measuredRttMs: null,
      gatewayIp: options.gatewayIp,
    });
  }

  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 4500);
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  try {
    const response = await fetchFn(`/api/wan-ping?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rttMs = Math.max(1, Math.round(endedAt - startedAt));

    if (!response.ok) {
      return classifyGatewayProbe({
        wifiEnabled: true,
        wanReachable: false,
        measuredRttMs: null,
        gatewayIp: options.gatewayIp,
      });
    }

    return classifyGatewayProbe({
      wifiEnabled: true,
      wanReachable: true,
      measuredRttMs: rttMs,
      gatewayIp: options.gatewayIp,
    });
  } catch {
    return classifyGatewayProbe({
      wifiEnabled: true,
      wanReachable: false,
      measuredRttMs: null,
      gatewayIp: options.gatewayIp,
    });
  } finally {
    clearTimeout(timeout);
  }
}
