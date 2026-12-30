import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import {
  computeIntegrityHash,
  createBackupJson,
  parseAndValidateBackupJson,
} from './networkBackup';

test('creates verifiable backup JSON and restores network state cleanly', () => {
  const customState = {
    ...DEFAULT_NETWORK_STATE,
    gatewayIp: '192.168.88.1',
    wifi: {
      ...DEFAULT_NETWORK_STATE.wifi,
      ssid: 'Madar-Vault-5G',
      hidden: true,
    },
  };

  const json = createBackupJson(customState, '2026-12-30T14:00:00.000Z');
  const restored = parseAndValidateBackupJson(json);

  assert.equal(restored.valid, true);
  assert.equal(restored.state?.gatewayIp, '192.168.88.1');
  assert.equal(restored.state?.wifi.ssid, 'Madar-Vault-5G');
  assert.equal(restored.state?.wifi.hidden, true);
});

test('detects tampered backup file via integrity hash mismatch', () => {
  const json = createBackupJson(DEFAULT_NETWORK_STATE);
  const tampered = json.replace('Madar-Home-5G', 'Attacker-WiFi');
  const result = parseAndValidateBackupJson(tampered);

  assert.equal(result.valid, false);
  assert.ok(result.error?.includes('Integrity Hash'));
});

test('rejects invalid JSON or foreign files gracefully', () => {
  assert.equal(parseAndValidateBackupJson('not-json').valid, false);
  assert.equal(parseAndValidateBackupJson('{"app":"other"}').valid, false);
  assert.equal(computeIntegrityHash('abc').length, 8);
});
