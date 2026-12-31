import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import {
  computeHomeCoveragePercent,
  computeLinkDbm,
  DEFAULT_RADAR_FLOORPLAN,
  evaluateRoomSignals,
  recommendRepeaterPlacements,
} from './signalRadar';

test('computes realistic RF attenuation with higher loss on 5GHz and concrete walls', () => {
  const near24 = computeLinkDbm({ x: 20, y: 20 }, { x: 25, y: 25 }, '2.4GHz', 'light', 0);
  const far24 = computeLinkDbm({ x: 20, y: 20 }, { x: 85, y: 85 }, '2.4GHz', 'concrete', 2);
  const far5 = computeLinkDbm({ x: 20, y: 20 }, { x: 85, y: 85 }, '5GHz', 'concrete', 2);

  assert.ok(near24 > far24, 'Far room through concrete must have weaker signal than near room');
  assert.ok(far24 > far5, '5GHz must attenuate more than 2.4GHz through concrete walls');
  assert.ok(near24 >= -48);
  assert.ok(far5 <= -72);
});

test('recommends optimal Wi-Fi repeater placement that measurably improves weak rooms and coverage', () => {
  const wifi = DEFAULT_NETWORK_STATE.wifi;
  const baseline = evaluateRoomSignals(DEFAULT_RADAR_FLOORPLAN, wifi, '5GHz', 0);
  const baseCoverage = computeHomeCoveragePercent(baseline);

  const recs = recommendRepeaterPlacements(DEFAULT_RADAR_FLOORPLAN, wifi, '5GHz');
  assert.ok(recs.length >= 1, 'Should recommend at least one repeater for concrete back rooms on 5GHz');

  const top = recs[0];
  assert.equal(top.rank, 1);
  assert.ok(top.targetRooms.length >= 1);
  assert.ok(top.coverageAfterPercent > baseCoverage, 'Repeater must increase overall home coverage');
  assert.ok(top.backhaulDbm >= -70, 'Recommended repeater location must maintain healthy router backhaul');

  // Verify placing the recommended extender boosts weak room readings
  const withExt = evaluateRoomSignals(
    {
      ...DEFAULT_RADAR_FLOORPLAN,
      extenders: [{ id: 'ext-1', label: 'مقوّي #1', x: top.x, y: top.y, enabled: true }],
    },
    wifi,
    '5GHz',
    0
  );
  const boostedCoverage = computeHomeCoveragePercent(withExt);
  assert.ok(boostedCoverage > baseCoverage);
  assert.ok(withExt.some((r) => r.gainDbm >= 6));
});

test('reports offline zero-coverage readings when Wi-Fi power is turned off', () => {
  const offWifi = { ...DEFAULT_NETWORK_STATE.wifi, enabled: false };
  const readings = evaluateRoomSignals(DEFAULT_RADAR_FLOORPLAN, offWifi, '5GHz', 0);

  assert.equal(computeHomeCoveragePercent(readings), 0);
  assert.ok(readings.every((r) => r.signalDbm === -95 && r.estimatedMbps === 0));
  assert.equal(recommendRepeaterPlacements(DEFAULT_RADAR_FLOORPLAN, offWifi, '5GHz').length, 0);
});
