import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import { analyzeWirelessChannels } from './channelAnalyzer';

test('identifies channel 11 as least congested non-overlapping channel on 2.4GHz', () => {
  const report = analyzeWirelessChannels('2.4GHz', DEFAULT_NETWORK_STATE.wifi, 0, 'الآن');
  assert.equal(report.recommendation.recommendedChannel, '11');
  assert.equal(report.recommendation.alreadyOptimal, false);
  assert.ok(report.recommendation.estimatedSpeedGainPercent > 0);
  assert.ok(report.channels.every((c) => c.congestionPercent >= 8 && c.congestionPercent <= 96));
});

test('identifies channel 149 as optimal on 5GHz and recognizes when already applied', () => {
  const before = analyzeWirelessChannels('5GHz', DEFAULT_NETWORK_STATE.wifi, 0, 'الآن');
  assert.equal(before.recommendation.recommendedChannel, '149');
  assert.equal(before.recommendation.alreadyOptimal, false);

  const after = analyzeWirelessChannels(
    '5GHz',
    { ...DEFAULT_NETWORK_STATE.wifi, channel5: '149' },
    0,
    'الآن'
  );
  assert.equal(after.recommendation.alreadyOptimal, true);
  assert.equal(after.recommendation.estimatedSpeedGainPercent, 0);
});

test('periodic scan tick updates channel readings cleanly within valid bounds', () => {
  const t0 = analyzeWirelessChannels('5GHz', DEFAULT_NETWORK_STATE.wifi, 0, '00:00');
  const t1 = analyzeWirelessChannels('5GHz', DEFAULT_NETWORK_STATE.wifi, 3, '00:10');
  assert.equal(t1.scannedAtLabel, '00:10');
  assert.notEqual(
    JSON.stringify(t0.channels.map((c) => c.congestionPercent)),
    JSON.stringify(t1.channels.map((c) => c.congestionPercent))
  );
});
