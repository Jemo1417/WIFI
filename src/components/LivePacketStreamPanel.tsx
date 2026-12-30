import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Pause,
  Play,
  Search,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { NetworkState } from '../types/network';
import {
  computePacketStreamStats,
  createInitialPacketBatch,
  filterLivePackets,
  generateLivePacket,
  generateSuspiciousProbePacket,
  LivePacket,
  PacketAction,
  PacketDirection,
} from '../utils/packetStream';

interface LivePacketStreamPanelProps {
  state: NetworkState;
}

const MAX_PACKETS = 40;

export function LivePacketStreamPanel({ state }: LivePacketStreamPanelProps) {
  const [packets, setPackets] = useState<LivePacket[]>(() =>
    createInitialPacketBatch(state, 8)
  );
  const [isStreaming, setIsStreaming] = useState(true);
  const [directionFilter, setDirectionFilter] = useState<'all' | PacketDirection>('all');
  const [actionFilter, setActionFilter] = useState<'all' | PacketAction>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const seqRef = useRef(9);
  const probeRef = useRef(1);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  useEffect(() => {
    if (!isStreaming) return;
    const timer = window.setInterval(() => {
      seqRef.current += 1;
      const nextPkt = generateLivePacket(latestStateRef.current, seqRef.current);
      setPackets((prev) => [nextPkt, ...prev].slice(0, MAX_PACKETS));
    }, 1700);
    return () => window.clearInterval(timer);
  }, [isStreaming]);

  const handleInjectProbe = () => {
    probeRef.current += 1;
    const probePkt = generateSuspiciousProbePacket(
      latestStateRef.current,
      probeRef.current
    );
    setPackets((prev) => [probePkt, ...prev].slice(0, MAX_PACKETS));
  };

  const filteredPackets = useMemo(
    () =>
      filterLivePackets(packets, {
        direction: directionFilter,
        action: actionFilter,
        query: searchQuery,
      }),
    [packets, directionFilter, actionFilter, searchQuery]
  );

  const stats = useMemo(() => computePacketStreamStats(packets), [packets]);

  return (
    <section
      aria-labelledby="live-packet-stream-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
            <Activity className="h-3.5 w-3.5" />
            <span>مراقبة الحزم لحظياً (Live Packet Stream · IDS)</span>
          </div>
          <h2
            id="live-packet-stream-heading"
            className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            مراقبة حركة البيانات الحية (الحزم الواردة والصادرة)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            فحص فوري لكل حزمة بيانات تعبر بوابة الراوتر مع إظهار قرار جدار الحماية (مسموح / محجوب) لحظة بلحظة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsStreaming((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              isStreaming
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {isStreaming ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>إيقاف مؤقت للبث</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>استئناف البث الحي</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleInjectProbe}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors whitespace-nowrap dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>محاكاة حزمة مشبوهة</span>
          </button>

          <button
            type="button"
            onClick={() => setPackets([])}
            aria-label="مسح سجل الحزم الحية"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-slate-50 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>مسح</span>
          </button>
        </div>
      </div>

      {/* Compact Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">حزم واردة (Inbound)</p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums ltr-inline text-right dark:text-slate-100">
            {stats.inboundCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">حزم صادرة (Outbound)</p>
          <p className="mt-1 font-mono text-base font-bold text-blue-700 tabular-nums ltr-inline text-right dark:text-blue-400">
            {stats.outboundCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">تهديدات محجوبة (Blocked)</p>
          <p className="mt-1 font-mono text-base font-bold text-red-700 tabular-nums ltr-inline text-right dark:text-red-400">
            {stats.blockedCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">حجم الحزم المرصودة</p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums ltr-inline text-right dark:text-slate-100">
            {stats.totalKb.toFixed(1)} KB
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="تصفية اتجاه الحزم"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
          >
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'inbound', label: 'واردة' },
                { id: 'outbound', label: 'صادرة' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={directionFilter === tab.id}
                onClick={() => setDirectionFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  directionFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            role="tablist"
            aria-label="تصفية قرار جدار الحماية"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
          >
            {(
              [
                { id: 'all', label: 'كل القرارات' },
                { id: 'allowed', label: 'مسموح' },
                { id: 'blocked', label: 'محجوب' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={actionFilter === tab.id}
                onClick={() => setActionFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  actionFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <label htmlFor="packet-search-input" className="sr-only">
            بحث في الحزم الحية
          </label>
          <input
            id="packet-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بـ IP أو المنفذ أو البروتوكول..."
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-8 pl-3 text-xs text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Live Packet Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <div className="max-h-80 overflow-y-auto">
          <table className="w-full border-collapse text-right text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/95 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pr-4 pl-2 font-medium">الوقت</th>
                <th className="px-2 py-2.5 font-medium">الاتجاه</th>
                <th className="px-2 py-2.5 font-medium">البروتوكول</th>
                <th className="px-2 py-2.5 font-medium">المصدر ← الوجهة : المنفذ</th>
                <th className="px-2 py-2.5 font-medium">الجهاز / التفاصيل</th>
                <th className="px-2 py-2.5 font-medium">الحجم</th>
                <th className="py-2.5 pr-2 pl-4 text-left font-medium">القرار</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredPackets.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    لا توجد حزم بيانات مطابقة للتصفية الحالية.
                  </td>
                </tr>
              ) : (
                filteredPackets.map((pkt) => (
                  <tr
                    key={pkt.id}
                    className={
                      pkt.action === 'blocked'
                        ? 'bg-red-50/40 dark:bg-red-950/20'
                        : pkt.action === 'inspected'
                        ? 'bg-amber-50/40 dark:bg-amber-950/20'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }
                  >
                    <td className="py-2.5 pr-4 pl-2 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                      <span dir="ltr" className="inline-block">
                        {pkt.timestamp}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 whitespace-nowrap">
                      {pkt.direction === 'inbound' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          <ArrowDownLeft className="h-3 w-3" />
                          <span>واردة</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                          <ArrowUpRight className="h-3 w-3" />
                          <span>صادرة</span>
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 whitespace-nowrap">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 ltr-inline dark:bg-slate-800 dark:text-slate-300">
                        {pkt.protocol}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 font-mono text-[11px] text-slate-800 whitespace-nowrap dark:text-slate-200">
                      <span dir="ltr" className="inline-block">
                        {pkt.sourceIp} → {pkt.destIp}:{pkt.port}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 min-w-[200px]">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {pkt.deviceName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {pkt.reason}
                      </p>
                    </td>
                    <td className="px-2 py-2.5 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-400">
                      <span dir="ltr" className="inline-block">
                        {pkt.sizeBytes} B
                      </span>
                    </td>
                    <td className="py-2.5 pr-2 pl-4 text-left whitespace-nowrap">
                      {pkt.action === 'blocked' ? (
                        <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800 dark:bg-red-900/60 dark:text-red-300">
                          <ShieldBan className="h-3 w-3" />
                          <span>محجوب</span>
                        </span>
                      ) : pkt.action === 'inspected' ? (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
                          <ShieldAlert className="h-3 w-3" />
                          <span>مشبوه</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                          <ShieldCheck className="h-3 w-3" />
                          <span>مسموح</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
