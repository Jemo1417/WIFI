import test from 'node:test';
import assert from 'node:assert/strict';
import { runCyberAttackSimulation } from './cyberDefense';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';

test('runCyberAttackSimulation detects exposed attack vectors on default state', () => {
  const report = runCyberAttackSimulation(DEFAULT_NETWORK_STATE);
  assert.equal(report.totalCount, 6);
  assert.ok(report.blockedCount < report.totalCount);
  assert.notEqual(report.verdict, 'impenetrable');
});

test('runCyberAttackSimulation achieves 6/6 (100%) impenetrable defense when max cyber fortress is enabled', () => {
  const hardenedState = {
    ...DEFAULT_NETWORK_STATE,
    gatewayIp: '192.168.88.1',
    wifi: {
      ...DEFAULT_NETWORK_STATE.wifi,
      security: 'WPA3-Personal' as const,
      hidden: true,
    },
    security: {
      ...DEFAULT_NETWORK_STATE.security,
      wpsDisabled: true,
      remoteAdminDisabled: true,
      upnpDisabled: true,
      dnsProtectionEnabled: true,
      clientIsolationEnabled: true,
      pmfRequired: true,
      accessPolicy: 'strict_block' as const,
      macWhitelistEnabled: true,
      antiTamperLockEnabled: true,
    },
  };

  const report = runCyberAttackSimulation(hardenedState);
  assert.equal(report.blockedCount, 6);
  assert.equal(report.totalCount, 6);
  assert.equal(report.immunityPercent, 100);
  assert.equal(report.verdict, 'impenetrable');
});
