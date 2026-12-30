import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDeviceAction,
  buildWifiQrPayload,
  classifySpeedQuality,
  computeDataUsageReport,
  computeNetworkSummary,
  computeSecurityPosture,
  evaluatePasswordStrength,
  exportUsageCsv,
  filterDevices,
  handleIncomingDeviceAttempt,
  resolvePendingDevice,
  validateWifiConfig,
} from './networkLogic';
import { DEFAULT_NETWORK_STATE, INCOMING_ATTEMPT_POOL } from '../data/seedNetwork';

test('validateWifiConfig accepts valid configuration and rejects empty or oversized UTF-8 SSID', () => {
  const valid = validateWifiConfig(DEFAULT_NETWORK_STATE.wifi);
  assert.equal(valid.valid, true);

  const emptySsid = validateWifiConfig({ ...DEFAULT_NETWORK_STATE.wifi, ssid: '   ' });
  assert.equal(emptySsid.valid, false);
  assert.ok(emptySsid.errors.ssid);

  const longArabicSsid = validateWifiConfig({
    ...DEFAULT_NETWORK_STATE.wifi,
    ssid: 'شبكةالمنزلالرئيسيةالكبيرةجداً',
  });
  assert.equal(longArabicSsid.valid, false);
  assert.ok(longArabicSsid.errors.ssid);
});

test('validateWifiConfig enforces password rules and band availability', () => {
  const shortPass = validateWifiConfig({
    ...DEFAULT_NETWORK_STATE.wifi,
    password: '12345',
  });
  assert.equal(shortPass.valid, false);
  assert.ok(shortPass.errors.password);

  const noBands = validateWifiConfig({
    ...DEFAULT_NETWORK_STATE.wifi,
    enabled: true,
    band24Enabled: false,
    band5Enabled: false,
  });
  assert.equal(noBands.valid, false);
  assert.ok(noBands.errors.bands);

  const openNetwork = validateWifiConfig({
    ...DEFAULT_NETWORK_STATE.wifi,
    security: 'OPEN',
    password: '',
  });
  assert.equal(openNetwork.valid, true);
});

test('buildWifiQrPayload escapes special characters and encodes hidden network flag', () => {
  const visiblePayload = buildWifiQrPayload('Home;Net:1', 'Pass\\Word,2', 'WPA3-Personal', false);
  assert.equal(visiblePayload, 'WIFI:T:WPA;S:Home\\;Net\\:1;P:Pass\\\\Word\\,2;H:false;;');

  const hiddenPayload = buildWifiQrPayload('Private-WiFi', 'Secret1234', 'WPA2-PSK', true);
  assert.equal(hiddenPayload, 'WIFI:T:WPA;S:Private-WiFi;P:Secret1234;H:true;;');

  const openPayload = buildWifiQrPayload('CafeFree', '', 'OPEN', false);
  assert.equal(openPayload, 'WIFI:T:nopass;S:CafeFree;P:;H:false;;');
});

test('evaluatePasswordStrength scores weak, medium, and strong passwords accurately', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('12345').score, 1);
  assert.equal(evaluatePasswordStrength('abcdefgh').score, 2);
  assert.equal(evaluatePasswordStrength('Madar@2026#Secure').score, 4);
});

test('filterDevices filters by mode and Arabic/IP/MAC search query', () => {
  const devices = DEFAULT_NETWORK_STATE.devices;
  const blocked = filterDevices(devices, { query: '', mode: 'blocked' });
  assert.equal(blocked.length, 1);
  assert.equal(blocked[0].id, 'dev-7');

  const byIp = filterDevices(devices, { query: '192.168.1.22', mode: 'all' });
  assert.equal(byIp.length, 1);
  assert.equal(byIp[0].id, 'dev-2');

  const byArabicName = filterDevices(devices, { query: 'تلفاز', mode: 'connected' });
  assert.equal(byArabicName.length, 1);
  assert.equal(byArabicName[0].id, 'dev-3');
});

test('applyDeviceAction blocks, unblocks, sets speed limit, and renames devices cleanly', () => {
  const initial = DEFAULT_NETWORK_STATE.devices;
  const afterBlock = applyDeviceAction(initial, { type: 'block', id: 'dev-1' });
  const dev1Blocked = afterBlock.find((d) => d.id === 'dev-1')!;
  assert.equal(dev1Blocked.status, 'blocked');
  assert.equal(dev1Blocked.downloadMbps, 0);
  assert.equal(dev1Blocked.priority, false);

  const afterLimit = applyDeviceAction(afterBlock, {
    type: 'setLimit',
    id: 'dev-2',
    limitMbps: 20,
  });
  assert.equal(afterLimit.find((d) => d.id === 'dev-2')?.speedLimitMbps, 20);

  const afterRename = applyDeviceAction(afterLimit, {
    type: 'rename',
    id: 'dev-2',
    name: 'حاسوب المكتب',
  });
  assert.equal(afterRename.find((d) => d.id === 'dev-2')?.name, 'حاسوب المكتب');

  const afterUnblock = applyDeviceAction(afterRename, { type: 'unblock', id: 'dev-1' });
  assert.equal(afterUnblock.find((d) => d.id === 'dev-1')?.status, 'connected');
});

test('computeNetworkSummary accounts for Wi-Fi power state and device speed limits', () => {
  const onSummary = computeNetworkSummary(
    DEFAULT_NETWORK_STATE.devices,
    DEFAULT_NETWORK_STATE.wifi
  );
  assert.equal(onSummary.connectedCount, 6);
  assert.equal(onSummary.blockedCount, 1);
  assert.ok(onSummary.activeDownloadMbps > 100);

  const offSummary = computeNetworkSummary(DEFAULT_NETWORK_STATE.devices, {
    ...DEFAULT_NETWORK_STATE.wifi,
    enabled: false,
  });
  assert.equal(offSummary.connectedCount, 0);
  assert.equal(offSummary.activeDownloadMbps, 0);
});

test('computeDataUsageReport computes daily and weekly totals, sorting, and CSV export', () => {
  const daily = computeDataUsageReport(DEFAULT_NETWORK_STATE.devices, 'daily', 'all');
  const weekly = computeDataUsageReport(DEFAULT_NETWORK_STATE.devices, 'weekly', 'all');

  assert.equal(daily.series.length, 6);
  assert.equal(weekly.series.length, 7);
  assert.ok(weekly.totalGb > daily.totalGb);
  assert.ok(daily.deviceBreakdown[0].totalGb >= daily.deviceBreakdown[1].totalGb);

  const singleDevice = computeDataUsageReport(DEFAULT_NETWORK_STATE.devices, 'daily', 'dev-2');
  assert.ok(singleDevice.totalGb < daily.totalGb);

  const csv = exportUsageCsv(DEFAULT_NETWORK_STATE.devices, 'weekly');
  assert.ok(csv.includes('تلفاز الصالة الذكي'));
  assert.ok(csv.split('\n').length === DEFAULT_NETWORK_STATE.devices.length + 1);
});

test('handleIncomingDeviceAttempt respects require_approval, strict_block, and allow_notify policies', () => {
  const attempt = INCOMING_ATTEMPT_POOL[0];

  // require_approval queues pending request
  const approvalOutcome = handleIncomingDeviceAttempt(
    { ...DEFAULT_NETWORK_STATE, security: { ...DEFAULT_NETWORK_STATE.security, accessPolicy: 'require_approval' } },
    attempt
  );
  assert.ok(approvalOutcome.state.pendingRequests.some((r) => r.mac === attempt.mac));
  assert.ok(approvalOutcome.notification.requestId);

  // resolve pending request as allow
  const approvedState = resolvePendingDevice(
    approvalOutcome.state,
    approvalOutcome.notification.requestId!,
    'allow'
  );
  assert.equal(approvedState.pendingRequests.some((r) => r.mac === attempt.mac), false);
  assert.equal(
    approvedState.devices.find((d) => d.mac === attempt.mac)?.status,
    'connected'
  );

  // strict_block auto-blocks without queueing
  const strictOutcome = handleIncomingDeviceAttempt(
    { ...DEFAULT_NETWORK_STATE, security: { ...DEFAULT_NETWORK_STATE.security, accessPolicy: 'strict_block' } },
    attempt
  );
  assert.equal(
    strictOutcome.state.devices.find((d) => d.mac === attempt.mac)?.status,
    'blocked'
  );
});

test('computeSecurityPosture reflects full hardening when all protections are active', () => {
  const hardened = computeSecurityPosture(
    { ...DEFAULT_NETWORK_STATE.wifi, hidden: true, security: 'WPA3-Personal' },
    {
      ...DEFAULT_NETWORK_STATE.security,
      wpsDisabled: true,
      remoteAdminDisabled: true,
      upnpDisabled: true,
      dnsProtectionEnabled: true,
      clientIsolationEnabled: true,
      pmfRequired: true,
      antiTamperLockEnabled: true,
      accessPolicy: 'strict_block',
    }
  );
  assert.equal(hardened.totalCount, 10);
  assert.equal(hardened.passedCount, hardened.totalCount);
  assert.equal(hardened.levelLabel, 'حصن مغلق (تحصين أقصى)');
});

test('classifySpeedQuality categorizes fiber vs slow connections properly', () => {
  assert.equal(classifySpeedQuality(240, 12).tier, 'excellent');
  assert.equal(classifySpeedQuality(55, 35).tier, 'good');
  assert.equal(classifySpeedQuality(22, 65).tier, 'fair');
  assert.equal(classifySpeedQuality(8, 95).tier, 'slow');
});
