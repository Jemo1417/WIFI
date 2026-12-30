import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import { runMacSpoofingTest, validateMacAddress } from './macSpoofingLab';

test('validates MAC address formats and normalizes separators', () => {
  const good = validateMacAddress('a4-83-e7-2b-91-40');
  assert.equal(good.valid, true);
  assert.equal(good.normalized, 'A4:83:E7:2B:91:40');

  const bad = validateMacAddress('ZZ:11:22');
  assert.equal(bad.valid, false);
});

test('flags default unhardened network as bypassed on Deauth + MAC Spoofing', () => {
  const target = DEFAULT_NETWORK_STATE.devices[0];
  const report = runMacSpoofingTest(DEFAULT_NETWORK_STATE, {
    technique: 'deauth_then_spoof',
    targetDevice: target,
  });

  assert.equal(report.verdict, 'bypassed');
  assert.equal(report.targetMac, target.mac);
  assert.equal(report.phases.length, 4);
  assert.ok(report.recommendations.length > 0);
});

test('achieves 100% blocked verdict against all MAC spoofing techniques when fully hardened', () => {
  const hardened = {
    ...DEFAULT_NETWORK_STATE,
    gatewayIp: '192.168.88.1',
    wifi: {
      ...DEFAULT_NETWORK_STATE.wifi,
      security: 'WPA3-Personal' as const,
      hidden: true,
    },
    security: {
      ...DEFAULT_NETWORK_STATE.security,
      pmfRequired: true,
      clientIsolationEnabled: true,
      dnsProtectionEnabled: true,
      macWhitelistEnabled: true,
      accessPolicy: 'strict_block' as const,
      instantNotifications: true,
      antiTamperLockEnabled: true,
    },
  };

  for (const technique of [
    'clone_trusted_mac',
    'deauth_then_spoof',
    'arp_mac_impersonation',
  ] as const) {
    const report = runMacSpoofingTest(hardened, {
      technique,
      targetDevice: hardened.devices[0],
    });
    assert.equal(report.verdict, 'blocked');
    assert.equal(report.resiliencePercent, 100);
    assert.equal(report.heldCount, report.totalLayers);
    assert.equal(report.recommendations.length, 0);
  }
});
