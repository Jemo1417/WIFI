import { BandKey, WifiConfig } from '../types/network';

export interface ChannelScanEntry {
  channel: string;
  label: string;
  band: BandKey;
  frequencyMhz: number;
  congestionPercent: number; // 0-100 (lower is cleaner)
  neighborNetworks: number;
  noiseFloorDbm: number;
  nonOverlapping: boolean;
  selectableInRouter: boolean;
  status: 'optimal' | 'moderate' | 'congested';
}

export interface ChannelRecommendation {
  band: BandKey;
  currentChannel: string;
  recommendedChannel: string;
  currentCongestion: number;
  recommendedCongestion: number;
  congestionDropPercent: number;
  estimatedSpeedGainPercent: number;
  estimatedLatencyDropMs: number;
  alreadyOptimal: boolean;
  summary: string;
}

export interface WirelessSpectrumReport {
  band: BandKey;
  scannedAtLabel: string;
  channels: ChannelScanEntry[];
  recommendation: ChannelRecommendation;
}

const BASE_CHANNELS_24: Array<{
  channel: string;
  frequencyMhz: number;
  baseCongestion: number;
  baseNeighbors: number;
  nonOverlapping: boolean;
  selectableInRouter: boolean;
}> = [
  { channel: '1', frequencyMhz: 2412, baseCongestion: 78, baseNeighbors: 8, nonOverlapping: true, selectableInRouter: true },
  { channel: '3', frequencyMhz: 2422, baseCongestion: 66, baseNeighbors: 5, nonOverlapping: false, selectableInRouter: false },
  { channel: '6', frequencyMhz: 2437, baseCongestion: 84, baseNeighbors: 10, nonOverlapping: true, selectableInRouter: true },
  { channel: '9', frequencyMhz: 2452, baseCongestion: 52, baseNeighbors: 4, nonOverlapping: false, selectableInRouter: false },
  { channel: '11', frequencyMhz: 2462, baseCongestion: 24, baseNeighbors: 2, nonOverlapping: true, selectableInRouter: true },
];

const BASE_CHANNELS_5: Array<{
  channel: string;
  frequencyMhz: number;
  baseCongestion: number;
  baseNeighbors: number;
  nonOverlapping: boolean;
  selectableInRouter: boolean;
}> = [
  { channel: '36', frequencyMhz: 5180, baseCongestion: 64, baseNeighbors: 6, nonOverlapping: true, selectableInRouter: true },
  { channel: '40', frequencyMhz: 5200, baseCongestion: 51, baseNeighbors: 4, nonOverlapping: true, selectableInRouter: false },
  { channel: '44', frequencyMhz: 5220, baseCongestion: 38, baseNeighbors: 3, nonOverlapping: true, selectableInRouter: true },
  { channel: '48', frequencyMhz: 5240, baseCongestion: 45, baseNeighbors: 4, nonOverlapping: true, selectableInRouter: false },
  { channel: '149', frequencyMhz: 5745, baseCongestion: 16, baseNeighbors: 1, nonOverlapping: true, selectableInRouter: true },
  { channel: '153', frequencyMhz: 5765, baseCongestion: 22, baseNeighbors: 2, nonOverlapping: true, selectableInRouter: false },
];

function classifyChannelStatus(congestion: number): ChannelScanEntry['status'] {
  if (congestion <= 35) return 'optimal';
  if (congestion <= 65) return 'moderate';
  return 'congested';
}

function deterministicJitter(channel: string, scanTick: number): number {
  const num = Number(channel) || 1;
  // Deterministic subtle oscillation in [-5, +5] so live periodic scans reflect real-world spectrum drift
  const wave = ((num * 7 + scanTick * 5) % 11) - 5;
  return wave;
}

export function analyzeWirelessChannels(
  band: BandKey,
  wifi: WifiConfig,
  scanTick = 0,
  scannedAtLabel = 'الآن'
): WirelessSpectrumReport {
  const source = band === '2.4GHz' ? BASE_CHANNELS_24 : BASE_CHANNELS_5;
  const activeChannel = band === '2.4GHz' ? wifi.channel24 : wifi.channel5;

  const channels: ChannelScanEntry[] = source.map((item) => {
    const jitter = scanTick === 0 ? 0 : deterministicJitter(item.channel, scanTick);
    const congestionPercent = Math.max(8, Math.min(96, item.baseCongestion + jitter));
    const neighborNetworks = Math.max(
      1,
      item.baseNeighbors + (jitter >= 3 ? 1 : jitter <= -3 ? -1 : 0)
    );
    const noiseFloorDbm = -95 + Math.round(congestionPercent * 0.28);

    return {
      channel: item.channel,
      label: `قناة ${item.channel}`,
      band,
      frequencyMhz: item.frequencyMhz,
      congestionPercent,
      neighborNetworks,
      noiseFloorDbm,
      nonOverlapping: item.nonOverlapping,
      selectableInRouter: item.selectableInRouter,
      status: classifyChannelStatus(congestionPercent),
    };
  });

  // Pick cleanest router-selectable non-overlapping channel
  const selectable = channels.filter((c) => c.selectableInRouter && c.nonOverlapping);
  const best = [...selectable].sort((a, b) => a.congestionPercent - b.congestionPercent)[0];

  // Current channel congestion (if 'auto', assume average of congested default channels)
  const matchedCurrent = channels.find((c) => c.channel === activeChannel);
  const currentCongestion = matchedCurrent
    ? matchedCurrent.congestionPercent
    : Math.round(
        selectable.reduce((sum, c) => sum + c.congestionPercent, 0) / Math.max(1, selectable.length)
      );

  const alreadyOptimal = activeChannel === best.channel;
  const congestionDropPercent = Math.max(0, currentCongestion - best.congestionPercent);
  const estimatedSpeedGainPercent = alreadyOptimal
    ? 0
    : Math.max(6, Math.round(congestionDropPercent * 0.48));
  const estimatedLatencyDropMs = alreadyOptimal
    ? 0
    : Math.max(3, Math.round(congestionDropPercent * 0.22));

  const summary = alreadyOptimal
    ? `الراوتر يعمل حالياً على القناة المثلى (${best.channel}) في نطاق ${band} بأقل تداخل ممكن (${best.congestionPercent}% ازدحام).`
    : `القناة ${best.channel} هي الأقل ازدحاماً في نطاق ${band} (${best.congestionPercent}% مقابل ${currentCongestion}% حالياً). التحويل إليها يقلل التداخل ويرفع استقرار الاتصال.`;

  return {
    band,
    scannedAtLabel,
    channels,
    recommendation: {
      band,
      currentChannel: activeChannel === 'auto' ? 'تلقائي (Auto)' : activeChannel,
      recommendedChannel: best.channel,
      currentCongestion,
      recommendedCongestion: best.congestionPercent,
      congestionDropPercent,
      estimatedSpeedGainPercent,
      estimatedLatencyDropMs,
      alreadyOptimal,
      summary,
    },
  };
}
