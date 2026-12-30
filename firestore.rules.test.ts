import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFAULT_NETWORK_STATE } from './src/data/seedNetwork';
import {
  BLUEPRINT_LIMITS,
  buildCloudSettingsPayload,
  hydrateFromCloudDocument,
} from './src/utils/cloudSettings';

const rulesSource = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules enforces default-deny, strict ownership, verified email, and permanent delete ban', () => {
  assert.match(rulesSource, /rules_version = '2';/);
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, /allow list:\s*if false;/);
  assert.match(rulesSource, /allow delete:\s*if false;/);
  assert.match(rulesSource, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesSource, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);
});

test('Dirty Dozen #5/#7: rejects invalid ownerId characters and builds valid payload for verified owner', () => {
  assert.throws(() =>
    buildCloudSettingsPayload('invalid$uid!bad', DEFAULT_NETWORK_STATE, 'light', true)
  );

  const payload = buildCloudSettingsPayload('user_123-ABC', DEFAULT_NETWORK_STATE, 'dark', true);
  assert.equal(payload.ownerId, 'user_123-ABC');
  assert.equal(payload.theme, 'dark');
  assert.equal(payload.settingsProtected, true);
  assert.equal(payload.wifi.ssid, DEFAULT_NETWORK_STATE.wifi.ssid);
});

test('Dirty Dozen #6/#10/#11: enforces blueprint string maxLength, array caps, and strips ghost/undefined fields', () => {
  const oversizedState = {
    ...DEFAULT_NETWORK_STATE,
    routerModel: 'X'.repeat(500),
    devices: Array.from({ length: 90 }, (_, idx) => ({
      ...DEFAULT_NETWORK_STATE.devices[0],
      id: `dev-${idx}`,
      sleepSchedule: undefined,
    })),
    wifi: {
      ...DEFAULT_NETWORK_STATE.wifi,
      ssid: 'S'.repeat(120),
    },
  };

  const payload = buildCloudSettingsPayload('uid_owner_1', oversizedState, 'light', true);
  assert.equal(payload.routerModel.length, BLUEPRINT_LIMITS.routerModelMax);
  assert.equal(payload.wifi.ssid.length, BLUEPRINT_LIMITS.ssidMax);
  assert.equal(payload.devices.length, BLUEPRINT_LIMITS.maxDevices);
  assert.equal('sleepSchedule' in payload.devices[0], false);

  const hydrated = hydrateFromCloudDocument(payload as unknown as Record<string, unknown>);
  assert.equal(hydrated.settingsProtected, true);
  assert.equal(hydrated.state.wifi.ssid.length, BLUEPRINT_LIMITS.ssidMax);
});
