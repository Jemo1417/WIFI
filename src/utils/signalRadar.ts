import { BandKey, WifiConfig } from '../types/network';

export type WallMaterial = 'light' | 'brick' | 'concrete';

export type SignalQualityTier = 'excellent' | 'good' | 'fair' | 'weak';

export interface FloorPoint {
  x: number; // 0..100 normalized floorplan X (left to right)
  y: number; // 0..100 normalized floorplan Y (top to bottom)
}

export interface HomeRoom {
  id: string;
  name: string;
  /** Bounding box in 0..100 normalized floorplan coordinates */
  x: number;
  y: number;
  width: number;
  height: number;
  wallMaterial: WallMaterial;
  wallCount: number;
  isCustom?: boolean;
}

export interface PlacedExtender {
  id: string;
  label: string;
  x: number;
  y: number;
  enabled: boolean;
}

export interface RoomSignalReading {
  room: HomeRoom;
  center: FloorPoint;
  signalDbm: number;
  baselineDbm: number;
  gainDbm: number;
  qualityPercent: number;
  tier: SignalQualityTier;
  tierLabel: string;
  estimatedMbps: number;
  latencyMs: number;
  sourceLabel: string;
  distanceMeters: number;
}

export interface RepeaterRecommendation {
  id: string;
  rank: number;
  x: number;
  y: number;
  locationTitle: string;
  rationale: string;
  backhaulDbm: number;
  backhaulQualityLabel: string;
  targetRooms: string[];
  avgGainDbm: number;
  coverageBeforePercent: number;
  coverageAfterPercent: number;
  isAlreadyPlaced: boolean;
}

export interface RadarFloorplanState {
  routerPos: FloorPoint;
  rooms: HomeRoom[];
  extenders: PlacedExtender[];
}

export const WALL_MATERIAL_LABELS: Record<WallMaterial, string> = {
  light: 'جبس / قواطع خفيفة',
  brick: 'طوب أحمر عادي',
  concrete: 'خرسانة مسلحة سميكة',
};

const WALL_LOSS_DB: Record<BandKey, Record<WallMaterial, number>> = {
  '2.4GHz': {
    light: 2.8,
    brick: 5.5,
    concrete: 9.2,
  },
  '5GHz': {
    light: 4.2,
    brick: 8.6,
    concrete: 13.8,
  },
};

export const DEFAULT_RADAR_FLOORPLAN: RadarFloorplanState = {
  routerPos: { x: 12, y: 18 },
  rooms: [
    {
      id: 'room-majlis',
      name: 'المجلس الرئيسي',
      x: 4,
      y: 6,
      width: 42,
      height: 40,
      wallMaterial: 'light',
      wallCount: 0,
    },
    {
      id: 'room-living',
      name: 'الصالة العائلية',
      x: 48,
      y: 6,
      width: 48,
      height: 40,
      wallMaterial: 'brick',
      wallCount: 1,
    },
    {
      id: 'room-kitchen',
      name: 'المطبخ',
      x: 4,
      y: 48,
      width: 30,
      height: 46,
      wallMaterial: 'concrete',
      wallCount: 1,
    },
    {
      id: 'room-office',
      name: 'مكتب العمل',
      x: 36,
      y: 48,
      width: 28,
      height: 46,
      wallMaterial: 'brick',
      wallCount: 1,
    },
    {
      id: 'room-master',
      name: 'غرفة النوم الرئيسية',
      x: 66,
      y: 48,
      width: 30,
      height: 24,
      wallMaterial: 'concrete',
      wallCount: 2,
    },
    {
      id: 'room-annex',
      name: 'الغرفة الخلفية / الملحق',
      x: 66,
      y: 74,
      width: 30,
      height: 20,
      wallMaterial: 'concrete',
      wallCount: 2,
    },
  ],
  extenders: [],
};

const FLOORPLAN_WIDTH_METERS = 16;
const FLOORPLAN_HEIGHT_METERS = 12;

export function getRoomCenter(room: HomeRoom): FloorPoint {
  return {
    x: Math.round((room.x + room.width / 2) * 10) / 10,
    y: Math.round((room.y + room.height / 2) * 10) / 10,
  };
}

export function distanceInMeters(a: FloorPoint, b: FloorPoint): number {
  const dx = ((a.x - b.x) / 100) * FLOORPLAN_WIDTH_METERS;
  const dy = ((a.y - b.y) / 100) * FLOORPLAN_HEIGHT_METERS;
  return Math.max(0.6, Math.hypot(dx, dy));
}

export function classifySignalTier(dbm: number): {
  tier: SignalQualityTier;
  label: string;
} {
  if (dbm >= -55) return { tier: 'excellent', label: 'ممتازة' };
  if (dbm >= -66) return { tier: 'good', label: 'جيدة جداً' };
  if (dbm >= -74) return { tier: 'fair', label: 'متوسطة' };
  return { tier: 'weak', label: 'ضعيفة (نقطة ميتة)' };
}

export function dbmToQualityPercent(dbm: number): number {
  if (dbm <= -95) return 0;
  if (dbm >= -38) return 100;
  return Math.round(((dbm + 95) / (95 - 38)) * 100);
}

/**
 * Log-distance RF path loss + wall attenuation model.
 */
export function computeLinkDbm(
  source: FloorPoint,
  target: FloorPoint,
  band: BandKey,
  wallMaterial: WallMaterial,
  wallCount: number,
  txPowerOffsetDb = 0
): number {
  const distM = distanceInMeters(source, target);
  // Reference RSSI at 1 meter: 2.4GHz travels farther than 5GHz
  const refDbm = (band === '5GHz' ? -36 : -32) + txPowerOffsetDb;
  const pathLossExp = band === '5GHz' ? 2.55 : 2.15;
  const pathLoss = 10 * pathLossExp * Math.log10(Math.max(1, distM));
  const wallLoss = WALL_LOSS_DB[band][wallMaterial] * Math.max(0, wallCount);
  const raw = refDbm - pathLoss - wallLoss;
  return Math.max(-95, Math.min(-30, Math.round(raw)));
}

function deterministicJitter(roomId: string, tick: number): number {
  if (tick <= 0) return 0;
  let hash = tick * 31;
  for (let i = 0; i < roomId.length; i += 1) {
    hash = (hash * 37 + roomId.charCodeAt(i)) % 997;
  }
  const mod = hash % 5; // 0..4 => -2..+2 dBm subtle live RF breathing
  return mod - 2;
}

export function evaluateRoomSignals(
  floorplan: RadarFloorplanState,
  wifi: WifiConfig,
  band: BandKey,
  scanTick = 0
): RoomSignalReading[] {
  const bandEnabled =
    wifi.enabled && (band === '5GHz' ? wifi.band5Enabled : wifi.band24Enabled);
  const activeExtenders = floorplan.extenders.filter((e) => e.enabled);
  const maxBandMbps =
    band === '5GHz' ? wifi.maxPlanMbps : Math.min(wifi.maxPlanMbps, 150);

  return floorplan.rooms.map((room) => {
    const center = getRoomCenter(room);
    const distM = Math.round(distanceInMeters(floorplan.routerPos, center) * 10) / 10;

    if (!bandEnabled) {
      return {
        room,
        center,
        signalDbm: -95,
        baselineDbm: -95,
        gainDbm: 0,
        qualityPercent: 0,
        tier: 'weak',
        tierLabel: 'البث متوقف',
        estimatedMbps: 0,
        latencyMs: 0,
        sourceLabel: 'لا يوجد بث',
        distanceMeters: distM,
      };
    }

    const jitter = deterministicJitter(room.id, scanTick);
    const baselineDbm = computeLinkDbm(
      floorplan.routerPos,
      center,
      band,
      room.wallMaterial,
      room.wallCount
    );

    let bestDbm = baselineDbm;
    let sourceLabel = 'الراوتر الرئيسي';

    for (const ext of activeExtenders) {
      // Backhaul from router to extender (estimate 1 medium wall if far)
      const extDistToRouter = distanceInMeters(floorplan.routerPos, ext);
      const backhaulWalls = extDistToRouter > 6 ? 1 : 0;
      const backhaulDbm = computeLinkDbm(
        floorplan.routerPos,
        ext,
        band,
        'brick',
        backhaulWalls
      );
      // Extender cannot exceed a strong backhaul penalty if placed in a dead zone
      const backhaulPenalty = backhaulDbm < -68 ? Math.round((-68 - backhaulDbm) * 0.7) : 0;
      const extDistToRoom = distanceInMeters(ext, center);
      const roomWallsFromExt =
        extDistToRoom < 3.2 ? 0 : Math.max(0, Math.min(1, room.wallCount));
      const extDbm = computeLinkDbm(
        ext,
        center,
        band,
        room.wallMaterial,
        roomWallsFromExt,
        -2 - backhaulPenalty
      );

      if (extDbm > bestDbm) {
        bestDbm = extDbm;
        sourceLabel = ext.label;
      }
    }

    const liveDbm = Math.max(-95, Math.min(-30, bestDbm + jitter));
    const qualityPercent = dbmToQualityPercent(liveDbm);
    const { tier, label } = classifySignalTier(liveDbm);

    const speedRatio = Math.pow(qualityPercent / 100, 1.35);
    const estimatedMbps = Math.max(2, Math.round(maxBandMbps * speedRatio));
    const latencyMs = Math.round(8 + ((100 - qualityPercent) / 100) * 58);

    return {
      room,
      center,
      signalDbm: liveDbm,
      baselineDbm,
      gainDbm: Math.max(0, bestDbm - baselineDbm),
      qualityPercent,
      tier,
      tierLabel: label,
      estimatedMbps,
      latencyMs,
      sourceLabel,
      distanceMeters: distM,
    };
  });
}

export function computeHomeCoveragePercent(readings: RoomSignalReading[]): number {
  if (readings.length === 0) return 0;
  const sum = readings.reduce((acc, r) => acc + r.qualityPercent, 0);
  return Math.round(sum / readings.length);
}

function findNearestRoomName(point: FloorPoint, rooms: HomeRoom[]): string {
  if (rooms.length === 0) return 'منتصف المنزل';
  let closest = rooms[0];
  let bestDist = Infinity;
  for (const r of rooms) {
    const d = distanceInMeters(point, getRoomCenter(r));
    if (d < bestDist) {
      bestDist = d;
      closest = r;
    }
  }
  return closest.name;
}

/**
 * Evaluates candidate midpoint positions across the home floorplan and recommends
 * optimal Wi-Fi extender / Mesh node placements where router backhaul is healthy
 * and weak-room coverage improvement is maximized.
 */
export function recommendRepeaterPlacements(
  floorplan: RadarFloorplanState,
  wifi: WifiConfig,
  band: BandKey
): RepeaterRecommendation[] {
  const baselineReadings = evaluateRoomSignals(
    { ...floorplan, extenders: [] },
    wifi,
    band,
    0
  );
  const coverageBefore = computeHomeCoveragePercent(baselineReadings);

  const weakRooms = baselineReadings.filter((r) => r.signalDbm <= -68);
  if (!wifi.enabled || weakRooms.length === 0) {
    return [];
  }

  // Generate midpoint candidates between the router and every weak room + central corridors
  const rawCandidates: FloorPoint[] = [];
  for (const weak of weakRooms) {
    // 45%, 55%, 65% along the vector from router -> weak room center
    for (const t of [0.46, 0.56, 0.66]) {
      rawCandidates.push({
        x: Math.round(
          Math.max(8, Math.min(92, floorplan.routerPos.x + (weak.center.x - floorplan.routerPos.x) * t))
        ),
        y: Math.round(
          Math.max(8, Math.min(92, floorplan.routerPos.y + (weak.center.y - floorplan.routerPos.y) * t))
        ),
      });
    }
  }

  // Also test the centroid of all weak rooms pulled halfway toward the router
  if (weakRooms.length >= 2) {
    const avgX = weakRooms.reduce((s, r) => s + r.center.x, 0) / weakRooms.length;
    const avgY = weakRooms.reduce((s, r) => s + r.center.y, 0) / weakRooms.length;
    rawCandidates.push({
      x: Math.round(floorplan.routerPos.x + (avgX - floorplan.routerPos.x) * 0.55),
      y: Math.round(floorplan.routerPos.y + (avgY - floorplan.routerPos.y) * 0.55),
    });
  }

  // Deduplicate candidates closer than 8 normalized units
  const candidates: FloorPoint[] = [];
  for (const c of rawCandidates) {
    if (!candidates.some((ex) => Math.hypot(ex.x - c.x, ex.y - c.y) < 8)) {
      candidates.push(c);
    }
  }

  const scored = candidates.map((pt, idx) => {
    const distToRouter = distanceInMeters(floorplan.routerPos, pt);
    const backhaulWalls = distToRouter > 6 ? 1 : 0;
    const backhaulDbm = computeLinkDbm(
      floorplan.routerPos,
      pt,
      band,
      'brick',
      backhaulWalls
    );

    const simExt: PlacedExtender = {
      id: `sim-ext-${idx}`,
      label: 'مقوّي مقترح',
      x: pt.x,
      y: pt.y,
      enabled: true,
    };
    const withExtReadings = evaluateRoomSignals(
      { ...floorplan, extenders: [simExt] },
      wifi,
      band,
      0
    );
    const coverageAfter = computeHomeCoveragePercent(withExtReadings);

    const boostedWeak = withExtReadings.filter((r, i) => {
      const base = baselineReadings[i];
      return base.signalDbm <= -68 && r.signalDbm - base.signalDbm >= 4;
    });

    const avgGainDbm =
      boostedWeak.length > 0
        ? Math.round(
            boostedWeak.reduce((sum, r) => sum + r.gainDbm, 0) / boostedWeak.length
          )
        : 0;

    // Score prioritizes coverage gain + strong backhaul (-64 dBm or better)
    const backhaulBonus = backhaulDbm >= -62 ? 12 : backhaulDbm >= -68 ? 4 : -15;
    const score = (coverageAfter - coverageBefore) * 3 + avgGainDbm * 1.4 + backhaulBonus;

    const nearestRoom = findNearestRoomName(pt, floorplan.rooms);
    const isAlreadyPlaced = floorplan.extenders.some(
      (e) => e.enabled && Math.hypot(e.x - pt.x, e.y - pt.y) < 10
    );

    const backhaulQualityLabel =
      backhaulDbm >= -58
        ? 'ربط ممتاز مع الراوتر'
        : backhaulDbm >= -67
        ? 'ربط جيد ومستقر'
        : 'ربط متوسط (قريب من الحد)';

    return {
      score,
      recommendation: {
        id: `rec-${pt.x}-${pt.y}`,
        rank: 0,
        x: pt.x,
        y: pt.y,
        locationTitle: `ممر/نقطة وسطية قرب ${nearestRoom}`,
        rationale:
          boostedWeak.length > 0
            ? `تلتقط إشارة قوية (${backhaulDbm} dBm) من الراوتر الرئيسي وتعيد بثها مباشرة نحو ${boostedWeak
                .map((b) => b.room.name)
                .join(' و')}.`
            : `موقع وسطي متوازن لتحسين استقرار نطاق ${band}.`,
        backhaulDbm,
        backhaulQualityLabel,
        targetRooms: boostedWeak.map((b) => b.room.name),
        avgGainDbm,
        coverageBeforePercent: coverageBefore,
        coverageAfterPercent: coverageAfter,
        isAlreadyPlaced,
      },
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // Pick top 2 spatially distinct recommendations
  const finalRecs: RepeaterRecommendation[] = [];
  for (const item of scored) {
    if (item.recommendation.targetRooms.length === 0) continue;
    if (
      finalRecs.some(
        (chosen) =>
          Math.hypot(chosen.x - item.recommendation.x, chosen.y - item.recommendation.y) < 18
      )
    ) {
      continue;
    }
    finalRecs.push({
      ...item.recommendation,
      rank: finalRecs.length + 1,
    });
    if (finalRecs.length >= 2) break;
  }

  return finalRecs;
}

const RADAR_STORAGE_KEY = 'madar_wifi_radar_plan_v1';
const RADAR_BACKUP_KEY = 'madar_wifi_radar_plan_backup_v1';

export function loadRadarFloorplan(): RadarFloorplanState {
  if (typeof window === 'undefined') return DEFAULT_RADAR_FLOORPLAN;
  try {
    const raw =
      window.localStorage.getItem(RADAR_STORAGE_KEY) ||
      window.localStorage.getItem(RADAR_BACKUP_KEY);
    if (!raw) return DEFAULT_RADAR_FLOORPLAN;
    const parsed = JSON.parse(raw) as Partial<RadarFloorplanState>;
    if (!parsed || !Array.isArray(parsed.rooms) || parsed.rooms.length === 0) {
      return DEFAULT_RADAR_FLOORPLAN;
    }
    return {
      routerPos:
        parsed.routerPos &&
        typeof parsed.routerPos.x === 'number' &&
        typeof parsed.routerPos.y === 'number'
          ? parsed.routerPos
          : DEFAULT_RADAR_FLOORPLAN.routerPos,
      rooms: parsed.rooms,
      extenders: Array.isArray(parsed.extenders) ? parsed.extenders : [],
    };
  } catch {
    return DEFAULT_RADAR_FLOORPLAN;
  }
}

export function saveRadarFloorplan(plan: RadarFloorplanState): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(plan);
    window.localStorage.setItem(RADAR_STORAGE_KEY, serialized);
    window.localStorage.setItem(RADAR_BACKUP_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
}
