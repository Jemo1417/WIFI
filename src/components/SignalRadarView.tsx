import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Move,
  Pause,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Router,
  Signal,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BandKey, WifiConfig } from '../types/network';
import { AppTheme } from '../utils/storage';
import {
  computeHomeCoveragePercent,
  DEFAULT_RADAR_FLOORPLAN,
  evaluateRoomSignals,
  HomeRoom,
  loadRadarFloorplan,
  PlacedExtender,
  RadarFloorplanState,
  recommendRepeaterPlacements,
  RepeaterRecommendation,
  RoomSignalReading,
  saveRadarFloorplan,
  SignalQualityTier,
  WALL_MATERIAL_LABELS,
  WallMaterial,
} from '../utils/signalRadar';

interface SignalRadarViewProps {
  wifi: WifiConfig;
  routerModel: string;
  theme: AppTheme;
}

type MapInteractionMode = 'inspect' | 'move_router' | 'place_extender';

function getTierColors(tier: SignalQualityTier, isDark: boolean) {
  switch (tier) {
    case 'excellent':
      return {
        fill: isDark ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.16)',
        stroke: isDark ? '#10B981' : '#059669',
        textClass: 'text-emerald-700 dark:text-emerald-400',
        barClass: 'bg-emerald-600 dark:bg-emerald-500',
      };
    case 'good':
      return {
        fill: isDark ? 'rgba(59, 130, 246, 0.20)' : 'rgba(37, 99, 235, 0.14)',
        stroke: isDark ? '#3B82F6' : '#2563EB',
        textClass: 'text-blue-700 dark:text-blue-400',
        barClass: 'bg-blue-600 dark:bg-blue-500',
      };
    case 'fair':
      return {
        fill: isDark ? 'rgba(245, 158, 11, 0.22)' : 'rgba(217, 119, 6, 0.15)',
        stroke: isDark ? '#F59E0B' : '#D97706',
        textClass: 'text-amber-700 dark:text-amber-400',
        barClass: 'bg-amber-500',
      };
    case 'weak':
    default:
      return {
        fill: isDark ? 'rgba(239, 68, 68, 0.24)' : 'rgba(220, 38, 38, 0.16)',
        stroke: isDark ? '#EF4444' : '#DC2626',
        textClass: 'text-red-700 dark:text-red-400',
        barClass: 'bg-red-600 dark:bg-red-500',
      };
  }
}

export function SignalRadarView({ wifi, routerModel, theme }: SignalRadarViewProps) {
  const [floorplan, setFloorplan] = useState<RadarFloorplanState>(() =>
    loadRadarFloorplan()
  );
  const [band, setBand] = useState<BandKey>('5GHz');
  const [liveScanning, setLiveScanning] = useState(true);
  const [scanTick, setScanTick] = useState(1);
  const [sweepAngle, setSweepAngle] = useState(0);
  const [mapMode, setMapMode] = useState<MapInteractionMode>('inspect');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    () => loadRadarFloorplan().rooms[4]?.id ?? loadRadarFloorplan().rooms[0]?.id ?? ''
  );

  // Add custom room form state
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomWall, setNewRoomWall] = useState<WallMaterial>('brick');
  const [newRoomWallsCount, setNewRoomWallsCount] = useState(2);

  useEffect(() => {
    saveRadarFloorplan(floorplan);
  }, [floorplan]);

  // Real-time radar sweep & live RF sampling tick
  useEffect(() => {
    if (!liveScanning || !wifi.enabled) return;

    const sweepTimer = window.setInterval(() => {
      setSweepAngle((prev) => (prev + 6) % 360);
    }, 65);

    const sampleTimer = window.setInterval(() => {
      setScanTick((prev) => prev + 1);
    }, 1800);

    return () => {
      window.clearInterval(sweepTimer);
      window.clearInterval(sampleTimer);
    };
  }, [liveScanning, wifi.enabled]);

  const readings = useMemo(
    () => evaluateRoomSignals(floorplan, wifi, band, scanTick),
    [floorplan, wifi, band, scanTick]
  );

  const recommendations = useMemo(
    () => recommendRepeaterPlacements(floorplan, wifi, band),
    [floorplan, wifi, band]
  );

  const coveragePercent = useMemo(
    () => computeHomeCoveragePercent(readings),
    [readings]
  );

  const averageDbm = useMemo(() => {
    if (readings.length === 0) return -95;
    return Math.round(
      readings.reduce((sum, r) => sum + r.signalDbm, 0) / readings.length
    );
  }, [readings]);

  const weakRoomsCount = useMemo(
    () => readings.filter((r) => r.tier === 'weak' || r.tier === 'fair').length,
    [readings]
  );

  const selectedReading: RoomSignalReading | null = useMemo(
    () => readings.find((r) => r.room.id === selectedRoomId) ?? readings[0] ?? null,
    [readings, selectedRoomId]
  );

  const isDark = theme === 'dark';

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (mapMode === 'inspect') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.round(Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100)));

    if (mapMode === 'move_router') {
      setFloorplan((prev) => ({
        ...prev,
        routerPos: { x, y },
      }));
      setScanTick((t) => t + 1);
    } else if (mapMode === 'place_extender') {
      setFloorplan((prev) => {
        const nextNum = prev.extenders.length + 1;
        const nextExt: PlacedExtender = {
          id: `ext-${Date.now()}`,
          label: `مقوّي #${nextNum}`,
          x,
          y,
          enabled: true,
        };
        return {
          ...prev,
          extenders: [...prev.extenders.slice(-3), nextExt],
        };
      });
      setScanTick((t) => t + 1);
    }
  };

  const handleApplyRecommendation = (rec: RepeaterRecommendation) => {
    setFloorplan((prev) => {
      const exists = prev.extenders.some(
        (e) => Math.hypot(e.x - rec.x, e.y - rec.y) < 10
      );
      if (exists) return prev;
      const nextNum = prev.extenders.length + 1;
      return {
        ...prev,
        extenders: [
          ...prev.extenders,
          {
            id: `ext-rec-${rec.rank}-${Date.now()}`,
            label: `مقوّي مقترح #${nextNum}`,
            x: rec.x,
            y: rec.y,
            enabled: true,
          },
        ],
      };
    });
    setScanTick((t) => t + 1);
  };

  const handleToggleExtender = (id: string) => {
    setFloorplan((prev) => ({
      ...prev,
      extenders: prev.extenders.map((e) =>
        e.id === id ? { ...e, enabled: !e.enabled } : e
      ),
    }));
  };

  const handleRemoveExtender = (id: string) => {
    setFloorplan((prev) => ({
      ...prev,
      extenders: prev.extenders.filter((e) => e.id !== id),
    }));
  };

  const handleChangeRoomWall = (roomId: string, wallMaterial: WallMaterial) => {
    setFloorplan((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId ? { ...r, wallMaterial } : r
      ),
    }));
    setScanTick((t) => t + 1);
  };

  const handleAddCustomRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newRoomName.trim();
    if (!cleanName) return;

    const customIndex = floorplan.rooms.filter((r) => r.isCustom).length;
    const x = Math.min(72, 12 + (customIndex % 3) * 28);
    const y = Math.min(76, 68 + Math.floor(customIndex / 3) * 14);
    const created: HomeRoom = {
      id: `room-custom-${Date.now()}`,
      name: cleanName,
      x,
      y,
      width: 24,
      height: 18,
      wallMaterial: newRoomWall,
      wallCount: Math.max(0, Math.min(4, newRoomWallsCount)),
      isCustom: true,
    };

    setFloorplan((prev) => ({
      ...prev,
      rooms: [...prev.rooms, created],
    }));
    setSelectedRoomId(created.id);
    setNewRoomName('');
    setShowAddRoom(false);
    setScanTick((t) => t + 1);
  };

  const handleDeleteRoom = (roomId: string) => {
    setFloorplan((prev) => {
      if (prev.rooms.length <= 2) return prev;
      return {
        ...prev,
        rooms: prev.rooms.filter((r) => r.id !== roomId),
      };
    });
  };

  const handleResetFloorplan = () => {
    setFloorplan(DEFAULT_RADAR_FLOORPLAN);
    setSelectedRoomId(DEFAULT_RADAR_FLOORPLAN.rooms[4].id);
    setMapMode('inspect');
    setScanTick((t) => t + 1);
  };

  // Convert routerPos (0..100) to SVG coordinates (viewBox 640x420)
  const SVG_W = 640;
  const SVG_H = 420;
  const routerSvgX = (floorplan.routerPos.x / 100) * SVG_W;
  const routerSvgY = (floorplan.routerPos.y / 100) * SVG_H;

  return (
    <div className="space-y-6">
      {/* Top Header & Primary Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-blue-700 dark:text-blue-400">
                رادار الإشارة اللاسلكي
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono ltr-inline">{wifi.ssid}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono ltr-inline">{routerModel}</span>
            </div>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              فحص جودة الإشارة اللحظي وتوزيع مقوّيات الواي فاي
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              راقب قوة الإشارة (<span className="font-mono ltr-inline">dBm</span>) في كل غرفة لحظياً، انقل موقع الراوتر على المخطط، واختبر تثبيت المقوّيات في النقاط الوسطية المثلى.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Band Switcher */}
            <div
              role="tablist"
              aria-label="اختيار نطاق التردد للرادار"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={band === '5GHz'}
                onClick={() => setBand('5GHz')}
                className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors ltr-inline whitespace-nowrap ${
                  band === '5GHz'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                5GHz
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={band === '2.4GHz'}
                onClick={() => setBand('2.4GHz')}
                className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors ltr-inline whitespace-nowrap ${
                  band === '2.4GHz'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                2.4GHz
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLiveScanning((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                liveScanning && wifi.enabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {liveScanning && wifi.enabled ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>إيقاف المسح اللحظي</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>بدء المسح اللحظي</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setScanTick((prev) => prev + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>مسح فوري</span>
            </button>
          </div>
        </div>

        {/* 4-Column KPI Summary Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 lg:grid-cols-4 dark:border-slate-800">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">تغطية المنزل الإجمالية</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 ltr-inline text-right dark:text-slate-100">
              {coveragePercent}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              نطاق {band} · {floorplan.rooms.length} غرف
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">متوسط قوة الإشارة</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 ltr-inline text-right dark:text-slate-100">
              {averageDbm} <span className="text-xs font-normal text-slate-500">dBm</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {averageDbm >= -62 ? 'جودة قوية ومستقرة' : averageDbm >= -70 ? 'تحتاج تحسين في الأطراف' : 'تغطية ضعيفة في عدة غرف'}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">غرف تحتاج تقوية</p>
            <p
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                weakRoomsCount > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {weakRoomsCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {weakRoomsCount === 0 ? 'جميع الغرف بإشارة ممتازة' : 'تحت -66 dBm على هذا النطاق'}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">المقوّيات المثبّتة على الخريطة</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {floorplan.extenders.filter((e) => e.enabled).length}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {recommendations.length > 0
                ? `${recommendations.length} موقع مقترح للتثبيت`
                : 'لا حاجة لمقوّيات إضافية'}
            </p>
          </div>
        </div>
      </section>

      {!wifi.enabled && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 text-xs font-medium text-red-900 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200">
          <WifiOff className="h-4 w-4 shrink-0 text-red-700 dark:text-red-400" />
          <span>جهاز الواي فاي متوقف حالياً — شغّل الجهاز من الشريط العلوي لبدء قياس الإشارة عبر الغرف.</span>
        </div>
      )}

      {/* Main Split: Interactive Radar Floorplan (8 cols) + Repeater Recommendations & Telemetry (4 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Interactive Floorplan Radar Canvas */}
        <section className="lg:col-span-8 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  خريطة الرادار الحرارية لغرف المنزل
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {mapMode === 'inspect' && 'اضغط على أي غرفة لعرض تفاصيل التغطية، أو اضغط على أي نقطة مقترحة لتجربة المقوّي.'}
                  {mapMode === 'move_router' && 'اضغط في أي مكان على المخطط لنقل الراوتر الرئيسي ومشاهدة تغيّر الإشارة فوراً.'}
                  {mapMode === 'place_extender' && 'اضغط في أي ممر أو غرفة على المخطط لتثبيت مقوّي واي فاي مخصص واختبار أثره.'}
                </p>
              </div>

              {/* Map Interaction Mode Switcher */}
              <div
                role="tablist"
                aria-label="وضع التفاعل مع خريطة الرادار"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto dark:bg-slate-800"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mapMode === 'inspect'}
                  onClick={() => setMapMode('inspect')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mapMode === 'inspect'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Radar className="h-3.5 w-3.5" />
                  <span>فحص الغرف</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mapMode === 'move_router'}
                  onClick={() => setMapMode('move_router')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mapMode === 'move_router'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Move className="h-3.5 w-3.5" />
                  <span>نقل الراوتر</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mapMode === 'place_extender'}
                  onClick={() => setMapMode('place_extender')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mapMode === 'place_extender'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>وضع مقوّي</span>
                </button>
              </div>
            </div>

            {/* Interactive SVG Architectural Radar Map */}
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                onClick={handleSvgClick}
                aria-label="خريطة رادار جودة إشارة الواي فاي في غرف المنزل"
                className={`block h-auto w-full select-none ${
                  mapMode === 'inspect' ? 'cursor-default' : 'cursor-crosshair'
                }`}
              >
                <defs>
                  <pattern id="radar-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                    <path
                      d="M 32 0 L 0 0 0 32"
                      fill="none"
                      stroke="rgba(148, 163, 184, 0.12)"
                      strokeWidth="1"
                    />
                  </pattern>
                  <radialGradient id="router-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(59, 130, 246, 0.45)" />
                    <stop offset="55%" stopColor="rgba(59, 130, 246, 0.12)" />
                    <stop offset="100%" stopColor="rgba(59, 130, 246, 0)" />
                  </radialGradient>
                  <radialGradient id="extender-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(16, 185, 129, 0.42)" />
                    <stop offset="60%" stopColor="rgba(16, 185, 129, 0.10)" />
                    <stop offset="100%" stopColor="rgba(16, 185, 129, 0)" />
                  </radialGradient>
                  <linearGradient id="sweep-beam" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="rgba(56, 189, 248, 0.42)" />
                    <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
                  </linearGradient>
                </defs>

                {/* Subtle Blueprint Grid Background */}
                <rect width={SVG_W} height={SVG_H} fill="#0B1220" />
                <rect width={SVG_W} height={SVG_H} fill="url(#radar-grid)" />

                {/* Router RF Glow & Concentric Range Rings */}
                {wifi.enabled && (
                  <g pointerEvents="none">
                    <circle cx={routerSvgX} cy={routerSvgY} r="220" fill="url(#router-glow)" />
                    {[70, 140, 215, 295].map((radius) => (
                      <circle
                        key={radius}
                        cx={routerSvgX}
                        cy={routerSvgY}
                        r={radius}
                        fill="none"
                        stroke="rgba(56, 189, 248, 0.18)"
                        strokeWidth="1"
                        strokeDasharray="4 5"
                      />
                    ))}
                  </g>
                )}

                {/* Active Extender RF Glows */}
                {wifi.enabled &&
                  floorplan.extenders
                    .filter((ext) => ext.enabled)
                    .map((ext) => {
                      const ex = (ext.x / 100) * SVG_W;
                      const ey = (ext.y / 100) * SVG_H;
                      return (
                        <g key={`glow-${ext.id}`} pointerEvents="none">
                          <circle cx={ex} cy={ey} r="155" fill="url(#extender-glow)" />
                          <line
                            x1={routerSvgX}
                            y1={routerSvgY}
                            x2={ex}
                            y2={ey}
                            stroke="rgba(16, 185, 129, 0.55)"
                            strokeWidth="1.5"
                            strokeDasharray="5 4"
                          />
                        </g>
                      );
                    })}

                {/* Room Zones Colored by Live Signal Tier */}
                {readings.map((r) => {
                  const rx = (r.room.x / 100) * SVG_W;
                  const ry = (r.room.y / 100) * SVG_H;
                  const rw = (r.room.width / 100) * SVG_W;
                  const rh = (r.room.height / 100) * SVG_H;
                  const cx = rx + rw / 2;
                  const routerNearCenter =
                    Math.hypot(routerSvgX - cx, routerSvgY - (ry + rh / 2)) < 44;
                  const cy = routerNearCenter ? ry + rh * 0.72 : ry + rh / 2;
                  const colors = getTierColors(r.tier, true);
                  const isSelected = selectedReading?.room.id === r.room.id;

                  return (
                    <g
                      key={r.room.id}
                      onClick={(ev) => {
                        if (mapMode === 'inspect') {
                          ev.stopPropagation();
                          setSelectedRoomId(r.room.id);
                        }
                      }}
                      className={mapMode === 'inspect' ? 'cursor-pointer' : ''}
                    >
                      <rect
                        x={rx}
                        y={ry}
                        width={rw}
                        height={rh}
                        rx="10"
                        fill={colors.fill}
                        stroke={isSelected ? '#FFFFFF' : colors.stroke}
                        strokeWidth={isSelected ? 2.4 : 1.3}
                      />
                      <text
                        x={cx}
                        y={cy - 10}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="12.5"
                        fontWeight="600"
                      >
                        {r.room.name}
                      </text>
                      <text
                        x={cx}
                        y={cy + 9}
                        textAnchor="middle"
                        direction="ltr"
                        fill="#E2E8F0"
                        fontSize="12"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        fontWeight="700"
                      >
                        {wifi.enabled ? `${r.signalDbm} dBm` : 'OFF'}
                      </text>
                      <text
                        x={cx}
                        y={cy + 25}
                        textAnchor="middle"
                        direction={r.gainDbm > 0 ? 'rtl' : 'ltr'}
                        fill="#94A3B8"
                        fontSize="10"
                      >
                        {r.gainDbm > 0
                          ? `تحسن +${r.gainDbm} dB بالمقوّي`
                          : `${r.qualityPercent}% · ${r.estimatedMbps} Mbps`}
                      </text>
                    </g>
                  );
                })}

                {/* Live Rotating Radar Sweep Cone */}
                {wifi.enabled && liveScanning && (
                  <g
                    transform={`translate(${routerSvgX}, ${routerSvgY}) rotate(${sweepAngle})`}
                    pointerEvents="none"
                  >
                    <path
                      d="M 0 0 L 290 -52 A 295 295 0 0 1 290 52 Z"
                      fill="url(#sweep-beam)"
                      opacity="0.7"
                    />
                    <line
                      x1="0"
                      y1="0"
                      x2="295"
                      y2="0"
                      stroke="#38BDF8"
                      strokeWidth="1.75"
                      opacity="0.85"
                    />
                  </g>
                )}

                {/* Recommended Extender Target Markers */}
                {recommendations
                  .filter((rec) => !rec.isAlreadyPlaced)
                  .map((rec) => {
                    const tx = (rec.x / 100) * SVG_W;
                    const ty = (rec.y / 100) * SVG_H;
                    return (
                      <g
                        key={rec.id}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleApplyRecommendation(rec);
                        }}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={tx}
                          cy={ty}
                          r="15"
                          fill="rgba(245, 158, 11, 0.22)"
                          stroke="#F59E0B"
                          strokeWidth="2"
                          strokeDasharray="3 3"
                        />
                        <circle cx={tx} cy={ty} r="5" fill="#F59E0B" />
                        <rect
                          x={tx - 46}
                          y={ty - 34}
                          width="92"
                          height="18"
                          rx="4"
                          fill="#0F172A"
                          stroke="#F59E0B"
                          strokeWidth="1"
                        />
                        <text
                          x={tx}
                          y={ty - 22}
                          textAnchor="middle"
                          fill="#FDE68A"
                          fontSize="9.5"
                          fontWeight="600"
                        >
                          مقوّي مقترح #{rec.rank}
                        </text>
                      </g>
                    );
                  })}

                {/* Placed Active Extenders */}
                {floorplan.extenders.map((ext) => {
                  const ex = (ext.x / 100) * SVG_W;
                  const ey = (ext.y / 100) * SVG_H;
                  return (
                    <g
                      key={ext.id}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        handleToggleExtender(ext.id);
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={ex}
                        cy={ey}
                        r="13"
                        fill={ext.enabled ? '#059669' : '#475569'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={ex}
                        y={ey + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10"
                        fontWeight="700"
                      >
                        M
                      </text>
                      <rect
                        x={ex - 38}
                        y={ey + 16}
                        width="76"
                        height="16"
                        rx="4"
                        fill="#0F172A"
                        stroke={ext.enabled ? '#10B981' : '#64748B'}
                        strokeWidth="1"
                      />
                      <text
                        x={ex}
                        y={ey + 27}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="9"
                        fontWeight="600"
                      >
                        {ext.label}
                      </text>
                    </g>
                  );
                })}

                {/* Main Router Marker */}
                <g pointerEvents="none">
                  <circle
                    cx={routerSvgX}
                    cy={routerSvgY}
                    r="15"
                    fill="#1D4ED8"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  <text
                    x={routerSvgX}
                    y={routerSvgY + 4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    R
                  </text>
                  <rect
                    x={routerSvgX - 42}
                    y={routerSvgY - 35}
                    width="84"
                    height="17"
                    rx="4"
                    fill="#0F172A"
                    stroke="#60A5FA"
                    strokeWidth="1"
                  />
                  <text
                    x={routerSvgX}
                    y={routerSvgY - 23}
                    textAnchor="middle"
                    fill="#DBEAFE"
                    fontSize="9.5"
                    fontWeight="600"
                  >
                    الراوتر الرئيسي
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* Legend & Reset Map Action */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                <span>ممتازة (≥ -55 dBm)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-500" />
                <span>جيدة (-56 إلى -66)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
                <span>متوسطة (-67 إلى -74)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-red-500" />
                <span>نقطة ميتة (&lt; -74)</span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleResetFloorplan}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap"
            >
              إعادة ضبط المخطط الافتراضي
            </button>
          </div>
        </section>

        {/* Right Advisor Panel: Optimal Repeater Placement + Selected Room Telemetry (4 cols) */}
        <section className="lg:col-span-4 flex flex-col justify-between space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-5">
            {/* Optimal Wi-Fi Extender Placement Advisor */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  أفضل أماكن تثبيت مقوّي الواي فاي
                </h2>
                <span className="font-mono text-xs text-slate-500 ltr-inline dark:text-slate-400">
                  {band}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                يُفضَّل تثبيت المقوّي في نقطة وسطية تستقبل إشارة قوية من الراوتر الرئيسي، وليس داخل الغرفة الميتة نفسها.
              </p>

              <div className="mt-4 space-y-3">
                {recommendations.length === 0 ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-100">
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <span>التغطية الحالية ممتازة في جميع الغرف</span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-emerald-900/80 dark:text-emerald-200/80">
                      لا توجد نقاط ميتة على نطاق {band} حالياً. يمكنك نقل الراوتر أو إضافة غرف بعيدة لاختبار الحاجة لمقوّي.
                    </p>
                  </div>
                ) : (
                  recommendations.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                          <MapPin className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>
                            الموقع المقترح #{rec.rank}: {rec.locationTitle}
                          </span>
                        </div>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {rec.rationale}
                      </p>

                      <dl className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-2.5 text-xs dark:border-slate-800">
                        <div className="flex items-center justify-between">
                          <dt className="text-slate-500 dark:text-slate-400">قوة الربط بالراوتر</dt>
                          <dd className="font-mono font-semibold tabular-nums text-emerald-700 ltr-inline dark:text-emerald-400">
                            {rec.backhaulDbm} dBm
                          </dd>
                        </div>
                        <div className="flex items-center justify-between">
                          <dt className="text-slate-500 dark:text-slate-400">التحسن المتوقع بالتغطية</dt>
                          <dd className="font-mono font-semibold tabular-nums text-blue-700 ltr-inline dark:text-blue-400">
                            {rec.coverageBeforePercent}% ← {rec.coverageAfterPercent}%
                          </dd>
                        </div>
                        <div className="flex items-center justify-between">
                          <dt className="text-slate-500 dark:text-slate-400">متوسط زيادة الإشارة</dt>
                          <dd className="font-mono font-semibold tabular-nums text-slate-900 ltr-inline dark:text-slate-100">
                            +{rec.avgGainDbm} dB
                          </dd>
                        </div>
                      </dl>

                      <button
                        type="button"
                        disabled={rec.isAlreadyPlaced}
                        onClick={() => handleApplyRecommendation(rec)}
                        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:bg-emerald-700 disabled:opacity-90 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        {rec.isAlreadyPlaced ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>تم تثبيت المقوّي في هذا الموقع</span>
                          </>
                        ) : (
                          <>
                            <Wifi className="h-3.5 w-3.5" />
                            <span>تجربة تثبيت المقوّي هنا</span>
                          </>
                        )}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Active Placed Extenders Management */}
            {floorplan.extenders.length > 0 && (
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  المقوّيات النشطة على المخطط ({floorplan.extenders.length})
                </h3>
                <div className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
                  {floorplan.extenders.map((ext) => (
                    <div
                      key={ext.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleExtender(ext.id)}
                        className="flex items-center gap-2 text-right font-medium text-slate-800 hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                      >
                        <Router className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{ext.label}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          · {ext.enabled ? 'يعمل' : 'متوقف'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveExtender(ext.id)}
                        aria-label={`إزالة ${ext.label}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Selected Room Instant Telemetry */}
            {selectedReading && (
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    قراءة الغرفة المحددة
                  </h3>
                  <span
                    className={`text-xs font-semibold ${
                      getTierColors(selectedReading.tier, isDark).textClass
                    }`}
                  >
                    {selectedReading.tierLabel}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {selectedReading.room.name}
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">الإشارة اللحظية</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 ltr-inline text-right dark:text-slate-100">
                      {selectedReading.signalDbm} dBm
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">السرعة المتوقعة</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 ltr-inline text-right dark:text-slate-100">
                      {selectedReading.estimatedMbps} Mbps
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">المصدر الأفضل</dt>
                    <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                      {selectedReading.sourceLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">زمن الاستجابة</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 ltr-inline text-right dark:text-slate-100">
                      {selectedReading.latencyMs} ms
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          <p className="border-t border-slate-100 pt-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
            ملاحظة: يعتمد الرادار على نموذج توهين الإشارة الفيزيائي حسب نوع الجدران ونطاق التردد، لأن متصفحات الويب لا تكشف قراءة هوائي الواي فاي المباشرة من نظام التشغيل.
          </p>
        </section>
      </div>

      {/* Full-Width Room-by-Room Live Breakdown Table + Add Room */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              تفاصيل جودة الإشارة في كل غرفة بالمنزل
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              يمكنك تعديل نوع الجدران لكل غرفة أو إضافة غرف إضافية ليعيد الرادار حساب أفضل موقع للمقوّي تلقائياً.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddRoom((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة غرفة جديدة</span>
          </button>
        </div>

        {showAddRoom && (
          <form
            onSubmit={handleAddCustomRoom}
            className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-12 sm:items-end dark:border-slate-800 dark:bg-slate-950/50"
          >
            <div className="sm:col-span-4">
              <label
                htmlFor="radar-new-room-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                اسم الغرفة
              </label>
              <input
                id="radar-new-room-name"
                type="text"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder="مثال: غرفة الأطفال أو السطح"
                required
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="radar-new-room-wall"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                نوع الجدران العازلة
              </label>
              <select
                id="radar-new-room-wall"
                value={newRoomWall}
                onChange={(e) => setNewRoomWall(e.target.value as WallMaterial)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {(Object.keys(WALL_MATERIAL_LABELS) as WallMaterial[]).map((key) => (
                  <option key={key} value={key}>
                    {WALL_MATERIAL_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="radar-new-room-count"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                عدد الجدران
              </label>
              <input
                id="radar-new-room-count"
                type="number"
                min={0}
                max={4}
                value={newRoomWallsCount}
                onChange={(e) => setNewRoomWallsCount(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                إضافة وفحص
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-2 font-medium">الغرفة</th>
                <th className="py-2.5 px-3 font-medium">نوع الجدران</th>
                <th className="py-2.5 px-3 font-medium">قوة الإشارة</th>
                <th className="py-2.5 px-3 font-medium">الجودة والحالة</th>
                <th className="py-2.5 px-3 font-medium">السرعة المتوقعة</th>
                <th className="py-2.5 pl-2 font-medium">مصدر التغطية</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {readings.map((r) => {
                const colors = getTierColors(r.tier, isDark);
                const isSelected = selectedReading?.room.id === r.room.id;

                return (
                  <tr
                    key={r.room.id}
                    onClick={() => setSelectedRoomId(r.room.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/50 dark:bg-blue-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 pr-2 font-semibold text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-2">
                        <Signal className={`h-3.5 w-3.5 shrink-0 ${colors.textClass}`} />
                        <span>{r.room.name}</span>
                      </div>
                      <span className="mt-0.5 block font-mono text-[11px] font-normal text-slate-500 ltr-inline text-right dark:text-slate-400">
                        {r.distanceMeters} m · {r.room.wallCount} جدران
                      </span>
                    </td>

                    <td
                      className="py-3 px-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={`نوع الجدران في ${r.room.name}`}
                        value={r.room.wallMaterial}
                        onChange={(e) =>
                          handleChangeRoomWall(r.room.id, e.target.value as WallMaterial)
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {(Object.keys(WALL_MATERIAL_LABELS) as WallMaterial[]).map((key) => (
                          <option key={key} value={key}>
                            {WALL_MATERIAL_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-3 font-mono font-semibold tabular-nums ltr-inline text-right text-slate-900 dark:text-slate-100">
                      {r.signalDbm} dBm
                      {r.gainDbm > 0 && (
                        <span className="mr-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                          (+{r.gainDbm})
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${colors.barClass}`}
                            style={{ width: `${Math.max(4, r.qualityPercent)}%` }}
                          />
                        </div>
                        <span className={`font-medium ${colors.textClass}`}>
                          {r.tierLabel}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3 font-mono tabular-nums ltr-inline text-right text-slate-800 dark:text-slate-200">
                      {r.estimatedMbps} Mbps
                    </td>

                    <td className="py-3 pl-2 text-slate-600 dark:text-slate-300">
                      <div className="flex items-center justify-between gap-2">
                        <span>{r.sourceLabel}</span>
                        {r.room.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteRoom(r.room.id);
                            }}
                            aria-label={`حذف غرفة ${r.room.name}`}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
