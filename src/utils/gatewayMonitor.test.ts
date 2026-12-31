import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGatewayProbe,
  computeGatewayMonitorSummary,
  GATEWAY_PING_INTERVAL_SEC,
  runGatewayWanProbe,
} from './gatewayMonitor';

test('classifies healthy, degraded, WAN-offline, and Wi-Fi-off probes accurately', () => {
  assert.equal(GATEWAY_PING_INTERVAL_SEC, 60);

  const healthy = classifyGatewayProbe({
    wifiEnabled: true,
    wanReachable: true,
    measuredRttMs: 18,
    gatewayIp: '192.168.1.1',
  });
  assert.equal(healthy.status, 'online');
  assert.equal(healthy.packetLossPercent, 0);
  assert.ok(healthy.gatewayMs !== null && healthy.gatewayMs >= 1);
  assert.equal(healthy.wanRttMs, 18);

  const degraded = classifyGatewayProbe({
    wifiEnabled: true,
    wanReachable: true,
    measuredRttMs: 280,
    gatewayIp: '192.168.1.1',
  });
  assert.equal(degraded.status, 'degraded');
  assert.equal(degraded.packetLossPercent, 15);

  const wanDown = classifyGatewayProbe({
    wifiEnabled: true,
    wanReachable: false,
    measuredRttMs: null,
    gatewayIp: '192.168.1.1',
  });
  assert.equal(wanDown.status, 'offline');
  assert.equal(wanDown.packetLossPercent, 100);
  assert.equal(wanDown.wanRttMs, null);
  assert.ok(wanDown.gatewayMs !== null, 'Local gateway stays reachable during WAN outage');

  const wifiOff = classifyGatewayProbe({
    wifiEnabled: false,
    wanReachable: false,
    measuredRttMs: null,
    gatewayIp: '192.168.1.1',
  });
  assert.equal(wifiOff.status, 'offline');
  assert.equal(wifiOff.gatewayMs, null);
});

test('computes uptime percentage, outage count, and average gateway ping from sample history', () => {
  const s1 = classifyGatewayProbe({
    wifiEnabled: true,
    wanReachable: true,
    measuredRttMs: 20,
    gatewayIp: '192.168.1.1',
  });
  const s2 = classifyGatewayProbe({
    wifiEnabled: true,
    wanReachable: false,
    measuredRttMs: null,
    gatewayIp: '192.168.1.1',
  });
  const s3 = classifyGatewayProbe({
    wifiEnabled: true,
    wanReachable: true,
    measuredRttMs: 14,
    gatewayIp: '192.168.1.1',
  });

  const summary = computeGatewayMonitorSummary([s1, s2, s3]);
  assert.equal(summary.status, 'online');
  assert.equal(summary.outageCount, 1);
  assert.equal(summary.uptimePercent, 67);
  assert.ok(summary.avgGatewayMs !== null && summary.avgGatewayMs >= 1);
});

test('runGatewayWanProbe handles live OK fetch, network failure, and simulated WAN outage', async () => {
  const okSample = await runGatewayWanProbe({
    gatewayIp: '192.168.1.1',
    wifiEnabled: true,
    fetchImpl: (async () => ({ ok: true })) as unknown as typeof fetch,
  });
  assert.equal(okSample.status, 'online');

  const failSample = await runGatewayWanProbe({
    gatewayIp: '192.168.1.1',
    wifiEnabled: true,
    fetchImpl: (async () => {
      throw new Error('Network unreachable');
    }) as unknown as typeof fetch,
  });
  assert.equal(failSample.status, 'offline');
  assert.equal(failSample.packetLossPercent, 100);

  const simSample = await runGatewayWanProbe({
    gatewayIp: '192.168.1.1',
    wifiEnabled: true,
    simulateOutage: true,
  });
  assert.equal(simSample.status, 'offline');
  assert.equal(simSample.isSimulatedOutage, true);
});
