import { NetworkState } from '../types/network';

export type PacketDirection = 'inbound' | 'outbound';

export type PacketProtocol =
  | 'TLS 1.3'
  | 'HTTPS'
  | 'DNS-DoH'
  | 'QUIC'
  | 'TCP'
  | 'UDP'
  | 'ARP'
  | 'ICMP';

export type PacketAction = 'allowed' | 'inspected' | 'blocked';

export interface LivePacket {
  id: string;
  timestamp: string;
  direction: PacketDirection;
  protocol: PacketProtocol;
  sourceIp: string;
  destIp: string;
  port: number;
  sizeBytes: number;
  deviceName: string;
  action: PacketAction;
  reason: string;
}

export interface PacketFilterOptions {
  direction: 'all' | PacketDirection;
  action: 'all' | PacketAction;
  query: string;
}

export interface PacketStreamStats {
  total: number;
  inboundCount: number;
  outboundCount: number;
  blockedCount: number;
  totalKb: number;
}

const EXTERNAL_ENDPOINTS = [
  { ip: '1.1.1.2', port: 443, proto: 'DNS-DoH' as PacketProtocol, desc: 'استعلام DNS مشفر (Cloudflare Security)' },
  { ip: '142.250.185.78', port: 443, proto: 'QUIC' as PacketProtocol, desc: 'بث فيديو ومحتوى مشفر (HTTP/3)' },
  { ip: '17.253.144.10', port: 443, proto: 'TLS 1.3' as PacketProtocol, desc: 'مزامنة سحابية مشفرة (TLS 1.3)' },
  { ip: '52.94.236.248', port: 443, proto: 'HTTPS' as PacketProtocol, desc: 'تصفح آمن عبر بروتوكول HTTPS' },
  { ip: '9.9.9.9', port: 853, proto: 'DNS-DoH' as PacketProtocol, desc: 'تحقق نطاقات مشفر (Quad9)' },
];

const SUSPICIOUS_PROBES = [
  {
    src: '45.155.205.91',
    port: 23,
    proto: 'TCP' as PacketProtocol,
    kind: 'ids' as const,
    blockedReason: 'صد محاولة مسح منفذ Telnet بواسطة SPI/IDS',
    openReason: 'محاولة مسح منفذ Telnet مشبوهة (IDS معطل!)',
  },
  {
    src: '185.220.101.44',
    port: 8080,
    proto: 'TCP' as PacketProtocol,
    kind: 'wan' as const,
    blockedReason: 'حجب محاولة وصول خارجي للوحة الإدارة (WAN Admin مغلق)',
    openReason: 'محاولة دخول خارجي لمنفذ الإدارة 8080!',
  },
  {
    src: '91.240.118.172',
    port: 1900,
    proto: 'UDP' as PacketProtocol,
    kind: 'upnp' as const,
    blockedReason: 'رفض حزمة UPnP/SSDP تلقائياً (منفذ UPnP معطل)',
    openReason: 'طلب فتح منفذ UPnP خارجي غير موثق!',
  },
  {
    src: '192.168.1.73',
    port: 445,
    proto: 'ARP' as PacketProtocol,
    kind: 'arp' as const,
    blockedReason: 'إحباط فحص جانبي/ARP Spoofing بواسطة عزل الأجهزة',
    openReason: 'حزمة ARP غير معتادة داخل الشبكة المحلية',
  },
];

function formatTimeNow(): string {
  try {
    return new Date().toLocaleTimeString('en-GB', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '00:00:00';
  }
}

export function generateSuspiciousProbePacket(
  state: NetworkState,
  sequenceIndex: number,
  timestampLabel?: string
): LivePacket {
  const probe = SUSPICIOUS_PROBES[Math.abs(sequenceIndex) % SUSPICIOUS_PROBES.length];
  const firewallOn = state.security.firewallIdsEnabled !== false;
  const wanClosed = state.security.remoteAdminDisabled !== false;
  const upnpOff = state.security.upnpDisabled !== false;
  const isolationOn = Boolean(state.security.clientIsolationEnabled);

  const isBlocked =
    (probe.kind === 'ids' && firewallOn) ||
    (probe.kind === 'wan' && (wanClosed || firewallOn)) ||
    (probe.kind === 'upnp' && (upnpOff || firewallOn)) ||
    (probe.kind === 'arp' && (isolationOn || firewallOn));

  const targetIp = probe.kind === 'arp' ? state.devices[0]?.ip ?? state.gatewayIp : state.wanIp;

  return {
    id: `pkt-probe-${Date.now()}-${sequenceIndex}`,
    timestamp: timestampLabel ?? formatTimeNow(),
    direction: 'inbound',
    protocol: probe.proto,
    sourceIp: probe.src,
    destIp: targetIp,
    port: probe.port,
    sizeBytes: 64 + ((sequenceIndex * 37) % 192),
    deviceName: probe.kind === 'arp' ? 'جهاز محلي مشبوه' : 'مصدر خارجي غير موثوق',
    action: isBlocked ? 'blocked' : 'inspected',
    reason: isBlocked ? probe.blockedReason : probe.openReason,
  };
}

export function generateLivePacket(
  state: NetworkState,
  sequenceIndex: number,
  timestampLabel?: string
): LivePacket {
  // Every 6th packet is a security probe so the user sees IDS/Firewall actively working
  if (sequenceIndex > 0 && sequenceIndex % 6 === 0) {
    return generateSuspiciousProbePacket(state, Math.floor(sequenceIndex / 6), timestampLabel);
  }

  const connected = state.devices.filter((d) => d.status === 'connected');
  const pool = connected.length > 0 ? connected : state.devices;
  const device = pool[Math.abs(sequenceIndex) % Math.max(1, pool.length)];
  const endpoint = EXTERNAL_ENDPOINTS[Math.abs(sequenceIndex * 3) % EXTERNAL_ENDPOINTS.length];
  const isOutbound = sequenceIndex % 2 === 0;

  const useDoh = state.security.dnsProtectionEnabled !== false;
  const protocol: PacketProtocol =
    endpoint.proto === 'DNS-DoH' && !useDoh ? 'UDP' : endpoint.proto;
  const port = endpoint.proto === 'DNS-DoH' && !useDoh ? 53 : endpoint.port;

  const sizeBytes =
    protocol === 'QUIC'
      ? 1120 + ((sequenceIndex * 113) % 340)
      : protocol === 'DNS-DoH' || protocol === 'UDP'
      ? 96 + ((sequenceIndex * 29) % 180)
      : 420 + ((sequenceIndex * 73) % 880);

  return {
    id: `pkt-${Date.now()}-${sequenceIndex}`,
    timestamp: timestampLabel ?? formatTimeNow(),
    direction: isOutbound ? 'outbound' : 'inbound',
    protocol,
    sourceIp: isOutbound ? device?.ip ?? state.gatewayIp : endpoint.ip,
    destIp: isOutbound ? endpoint.ip : device?.ip ?? state.gatewayIp,
    port,
    sizeBytes,
    deviceName: device?.name ?? 'بوابة الراوتر',
    action: 'allowed',
    reason:
      endpoint.proto === 'DNS-DoH' && !useDoh
        ? 'استعلام DNS غير مشفر (منفذ 53)'
        : endpoint.desc,
  };
}

export function createInitialPacketBatch(
  state: NetworkState,
  count = 8
): LivePacket[] {
  const packets: LivePacket[] = [];
  for (let i = count; i >= 1; i -= 1) {
    packets.push(generateLivePacket(state, i));
  }
  return packets;
}

export function filterLivePackets(
  packets: LivePacket[],
  filter: PacketFilterOptions
): LivePacket[] {
  const q = filter.query.trim().toLowerCase();
  return packets.filter((pkt) => {
    if (filter.direction !== 'all' && pkt.direction !== filter.direction) return false;
    if (filter.action !== 'all' && pkt.action !== filter.action) return false;
    if (!q) return true;
    return (
      pkt.sourceIp.toLowerCase().includes(q) ||
      pkt.destIp.toLowerCase().includes(q) ||
      pkt.protocol.toLowerCase().includes(q) ||
      pkt.deviceName.toLowerCase().includes(q) ||
      pkt.reason.toLowerCase().includes(q) ||
      String(pkt.port).includes(q)
    );
  });
}

export function computePacketStreamStats(packets: LivePacket[]): PacketStreamStats {
  let inboundCount = 0;
  let outboundCount = 0;
  let blockedCount = 0;
  let totalBytes = 0;

  for (const pkt of packets) {
    if (pkt.direction === 'inbound') inboundCount += 1;
    else outboundCount += 1;
    if (pkt.action === 'blocked') blockedCount += 1;
    totalBytes += pkt.sizeBytes;
  }

  return {
    total: packets.length,
    inboundCount,
    outboundCount,
    blockedCount,
    totalKb: Number((totalBytes / 1024).toFixed(1)),
  };
}
