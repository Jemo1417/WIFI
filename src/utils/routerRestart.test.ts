import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import {
  computeRestartImpactSummary,
  formatRestartTimestamp,
  getRestartProgressPercent,
  getStagesForPowerAction,
  ROUTER_POWER_ON_STAGES,
  ROUTER_RESTART_STAGES,
  ROUTER_SHUTDOWN_STAGES,
} from './routerRestart';

test('computes restart impact summary accurately from live network state', () => {
  const state = DEFAULT_NETWORK_STATE;
  const summary = computeRestartImpactSummary(state);

  const expectedConnected = state.devices.filter((d) => d.status === 'connected').length;
  const expectedBlocked = state.devices.filter((d) => d.status === 'blocked').length;

  assert.equal(summary.ssid, state.wifi.ssid);
  assert.equal(summary.gatewayIp, state.gatewayIp);
  assert.equal(summary.connectedDevicesCount, expectedConnected);
  assert.equal(summary.blockedDevicesCount, expectedBlocked);
  assert.equal(summary.activeBandsLabel, '2.4GHz / 5GHz');
});

test('computes restart progress percentage safely across phases', () => {
  assert.equal(getRestartProgressPercent('confirm', 0), 0);
  assert.equal(getRestartProgressPercent('running', 1, 4), 25);
  assert.equal(getRestartProgressPercent('running', 3, 4), 75);
  assert.equal(getRestartProgressPercent('running', 9, 4), 100);
  assert.equal(getRestartProgressPercent('done', 0, 4), 100);
  assert.equal(ROUTER_RESTART_STAGES.length, 4);
});

test('returns 4 distinct stages for restart, shutdown, and power_on actions', () => {
  assert.equal(getStagesForPowerAction('restart'), ROUTER_RESTART_STAGES);
  assert.equal(getStagesForPowerAction('shutdown'), ROUTER_SHUTDOWN_STAGES);
  assert.equal(getStagesForPowerAction('power_on'), ROUTER_POWER_ON_STAGES);
  assert.equal(ROUTER_SHUTDOWN_STAGES.length, 4);
  assert.equal(ROUTER_POWER_ON_STAGES.length, 4);
  assert.ok(ROUTER_SHUTDOWN_STAGES.every((s) => s.durationMs > 0));
  assert.ok(ROUTER_POWER_ON_STAGES.every((s) => s.durationMs > 0));
});

test('formats restart timestamp in HH:MM 24-hour format', () => {
  const sample = new Date(2026, 11, 30, 8, 5, 0);
  assert.equal(formatRestartTimestamp(sample), '08:05');
});
