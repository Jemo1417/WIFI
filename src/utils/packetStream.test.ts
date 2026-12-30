import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import {
  computePacketStreamStats,
  createInitialPacketBatch,
  filterLivePackets,
  generateLivePacket,
  generateSuspiciousProbePacket,
} from './packetStream';

test('generates inbound and outbound packets using real network devices', () => {
  const outbound = generateLivePacket(DEFAULT_NETWORK_STATE, 2, '12:00:01');
  const inbound = generateLivePacket(DEFAULT_NETWORK_STATE, 3, '12:00:02');

  assert.equal(outbound.direction, 'outbound');
  assert.equal(inbound.direction, 'inbound');
  assert.equal(outbound.action, 'allowed');
  assert.ok(outbound.sizeBytes > 0);
});

test('blocks suspicious probe packets when SPI Firewall/IDS is enabled and warns when disabled', () => {
  const blocked = generateSuspiciousProbePacket(DEFAULT_NETWORK_STATE, 0, '12:01:00');
  assert.equal(blocked.action, 'blocked');

  const unguardedState = {
    ...DEFAULT_NETWORK_STATE,
    security: {
      ...DEFAULT_NETWORK_STATE.security,
      firewallIdsEnabled: false,
      remoteAdminDisabled: false,
      upnpDisabled: false,
      clientIsolationEnabled: false,
    },
  };
  const unblocked = generateSuspiciousProbePacket(unguardedState, 0, '12:01:05');
  assert.equal(unblocked.action, 'inspected');
});

test('filters packets by direction, action, and search query and computes accurate stats', () => {
  const batch = createInitialPacketBatch(DEFAULT_NETWORK_STATE, 12);
  const stats = computePacketStreamStats(batch);

  assert.equal(stats.total, 12);
  assert.equal(stats.inboundCount + stats.outboundCount, 12);
  assert.ok(stats.blockedCount >= 2);
  assert.ok(stats.totalKb > 0);

  const onlyBlocked = filterLivePackets(batch, {
    direction: 'all',
    action: 'blocked',
    query: '',
  });
  assert.equal(onlyBlocked.length, stats.blockedCount);
  assert.ok(onlyBlocked.every((p) => p.action === 'blocked'));
});
