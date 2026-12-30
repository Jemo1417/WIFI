import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePinAttempt,
  getRemainingLockSeconds,
  INITIAL_PIN_LOCK_STATE,
  MAX_PIN_ATTEMPTS,
  PIN_LOCKOUT_DURATION_MS,
} from './pinLockLogic';
import {
  evaluateActiveSchedule,
  evaluateDeviceRuntimeStatus,
} from './scheduleLogic';
import {
  remapDeviceIpToGateway,
  validatePrivateGatewayIp,
} from './networkLogic';
import { WifiScheduleRule } from '../types/network';

test('evaluatePinAttempt locks out for 60s after 3 failed PIN attempts and unlocks after cooldown', () => {
  const t0 = 1_000_000;

  const a1 = evaluatePinAttempt(INITIAL_PIN_LOCK_STATE, '0000', '2468', t0);
  assert.equal(a1.success, false);
  assert.equal(a1.lockedOut, false);
  assert.equal(a1.remainingAttempts, MAX_PIN_ATTEMPTS - 1);

  const a2 = evaluatePinAttempt(a1.nextState, '1111', '2468', t0 + 1000);
  assert.equal(a2.success, false);
  assert.equal(a2.lockedOut, false);
  assert.equal(a2.remainingAttempts, 1);

  const a3 = evaluatePinAttempt(a2.nextState, '9999', '2468', t0 + 2000);
  assert.equal(a3.success, false);
  assert.equal(a3.lockedOut, true);
  assert.equal(a3.justLockedOut, true);
  assert.equal(a3.remainingAttempts, 0);
  assert.equal(a3.remainingLockSeconds, 60);

  // Even the correct PIN is rejected while locked out
  const duringLock = evaluatePinAttempt(a3.nextState, '2468', '2468', t0 + 10_000);
  assert.equal(duringLock.success, false);
  assert.equal(duringLock.lockedOut, true);
  assert.ok(getRemainingLockSeconds(duringLock.nextState, t0 + 10_000) > 0);

  // After cooldown expires, correct PIN succeeds and resets attempts
  const afterCooldown = evaluatePinAttempt(
    a3.nextState,
    '2468',
    '2468',
    t0 + 2000 + PIN_LOCKOUT_DURATION_MS + 100
  );
  assert.equal(afterCooldown.success, true);
  assert.equal(afterCooldown.nextState.unlocked, true);
  assert.equal(afterCooldown.nextState.failedAttempts, 0);
  assert.equal(afterCooldown.nextState.lockedUntilMs, null);
});

test('evaluateDeviceRuntimeStatus exempts trusted devices and cameras during global sleep and enforces per-device sleep', () => {
  const sleepRules: WifiScheduleRule[] = [
    {
      id: 's1',
      name: 'ساعات النوم',
      enabled: true,
      startTime: '23:30',
      endTime: '06:30',
      days: ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'],
      applyTo: 'all',
      exemptTrustedAndCameras: true,
    },
  ];

  // 02:00 AM during global sleep
  const globalSleepEval = evaluateActiveSchedule(sleepRules, 'mon', 120, false);
  assert.equal(globalSleepEval.isPausedBySchedule, true);

  // Security camera (iot) stays connected as exempt
  assert.equal(
    evaluateDeviceRuntimeStatus(
      { status: 'connected', type: 'iot', exemptFromSleep: true },
      true,
      globalSleepEval,
      'mon',
      120
    ),
    'connected_exempt'
  );

  // Trusted phone stays connected as exempt
  assert.equal(
    evaluateDeviceRuntimeStatus(
      { status: 'connected', type: 'phone', exemptFromSleep: true },
      true,
      globalSleepEval,
      'mon',
      120
    ),
    'connected_exempt'
  );

  // Regular TV is paused by global sleep
  assert.equal(
    evaluateDeviceRuntimeStatus(
      { status: 'connected', type: 'tv', exemptFromSleep: false },
      true,
      globalSleepEval,
      'mon',
      120
    ),
    'paused_global_sleep'
  );

  // Per-device sleep schedule pauses PlayStation 5 at 22:30 even when global sleep hasn't started yet
  const eveningEval = evaluateActiveSchedule(sleepRules, 'mon', 22 * 60 + 30, false);
  assert.equal(eveningEval.isPausedBySchedule, false);
  assert.equal(
    evaluateDeviceRuntimeStatus(
      {
        status: 'connected',
        type: 'console',
        exemptFromSleep: false,
        sleepSchedule: {
          enabled: true,
          startTime: '22:00',
          endTime: '07:00',
          days: ['sun', 'mon', 'tue', 'wed', 'thu'],
        },
      },
      true,
      eveningEval,
      'mon',
      22 * 60 + 30
    ),
    'paused_device_sleep'
  );
});

test('validatePrivateGatewayIp validates RFC1918 private ranges and remapDeviceIpToGateway remaps subnets', () => {
  assert.equal(validatePrivateGatewayIp('192.168.88.1').valid, true);
  assert.equal(validatePrivateGatewayIp('10.0.10.1').valid, true);
  assert.equal(validatePrivateGatewayIp('172.16.20.1').valid, true);

  assert.equal(validatePrivateGatewayIp('8.8.8.8').valid, false);
  assert.equal(validatePrivateGatewayIp('192.168.1.0').valid, false);
  assert.equal(validatePrivateGatewayIp('192.168.1.255').valid, false);
  assert.equal(validatePrivateGatewayIp('not-an-ip').valid, false);

  assert.equal(remapDeviceIpToGateway('192.168.1.14', '192.168.88.1'), '192.168.88.14');
  assert.equal(remapDeviceIpToGateway('192.168.1.22', '10.0.10.1'), '10.0.10.22');
});
