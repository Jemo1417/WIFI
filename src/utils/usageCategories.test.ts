import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import { computeDataUsageReport } from './networkLogic';
import {
  computeAppCategoryBreakdown,
  computeDeviceTypeBreakdown,
} from './usageCategories';

test('computes monthly 4-week report roughly 4x weekly consumption', () => {
  const weekly = computeDataUsageReport(DEFAULT_NETWORK_STATE.devices, 'weekly', 'all');
  const monthly = computeDataUsageReport(DEFAULT_NETWORK_STATE.devices, 'monthly', 'all');

  assert.equal(monthly.series.length, 4);
  assert.ok(monthly.totalGb > weekly.totalGb * 3.8);
  assert.ok(monthly.totalGb < weekly.totalGb * 4.2);
});

test('classifies data consumption into streaming, browsing, gaming, and smart home categories', () => {
  const categories = computeAppCategoryBreakdown(DEFAULT_NETWORK_STATE.devices, 'weekly');
  const ids = categories.map((c) => c.id);

  assert.ok(ids.includes('streaming'));
  assert.ok(ids.includes('browsing'));
  assert.ok(ids.includes('gaming'));
  assert.ok(ids.includes('smart_home'));

  const totalShare = categories.reduce((s, c) => s + c.sharePercent, 0);
  assert.ok(totalShare >= 98 && totalShare <= 102);
  // Sorted descending by totalGb
  assert.ok(categories[0].totalGb >= categories[1].totalGb);
});

test('computes device-type breakdown consistently for monthly period', () => {
  const byType = computeDeviceTypeBreakdown(DEFAULT_NETWORK_STATE.devices, 'monthly');
  assert.ok(byType.length >= 4);
  assert.ok(byType[0].totalGb > 0);
  assert.ok(byType[0].topDeviceName.length > 0);
});
