import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHourlyPauseMap,
  evaluateActiveSchedule,
  formatScheduleDuration,
  isOvernightRule,
  isTimeWithinRule,
  validateScheduleRule,
} from './scheduleLogic';
import { cosineSimilarity, rankBySimilarity } from './vectorMath';
import { WifiScheduleRule } from '../types/network';

const SLEEP_RULE: WifiScheduleRule = {
  id: 'sch-sleep',
  name: 'ساعات النوم الليلية',
  enabled: true,
  startTime: '23:30',
  endTime: '06:30',
  days: ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'],
  applyTo: 'all',
};

const STUDY_RULE: WifiScheduleRule = {
  id: 'sch-study',
  name: 'وقت المذاكرة',
  enabled: true,
  startTime: '16:00',
  endTime: '18:30',
  days: ['sun', 'mon', 'tue', 'wed', 'thu'],
  applyTo: 'guest',
};

test('validateScheduleRule rejects empty name, identical times, or empty days', () => {
  assert.equal(validateScheduleRule(SLEEP_RULE).valid, true);
  assert.equal(validateScheduleRule({ ...SLEEP_RULE, name: '  ' }).valid, false);
  assert.equal(
    validateScheduleRule({ ...SLEEP_RULE, startTime: '22:00', endTime: '22:00' }).valid,
    false
  );
  assert.equal(validateScheduleRule({ ...SLEEP_RULE, days: [] }).valid, false);
});

test('isTimeWithinRule handles overnight sleep windows across midnight accurately', () => {
  assert.equal(isOvernightRule('23:30', '06:30'), true);
  assert.equal(isOvernightRule('16:00', '18:30'), false);

  // 23:45 on Sunday -> paused
  assert.equal(isTimeWithinRule(SLEEP_RULE, 'sun', 23 * 60 + 45, 'sat'), true);
  // 02:15 on Monday (wrapped from Sunday night) -> paused
  assert.equal(isTimeWithinRule(SLEEP_RULE, 'mon', 2 * 60 + 15, 'sun'), true);
  // 06:30 exact end time -> resumed
  assert.equal(isTimeWithinRule(SLEEP_RULE, 'mon', 6 * 60 + 30, 'sun'), false);
  // 14:00 daytime -> active
  assert.equal(isTimeWithinRule(SLEEP_RULE, 'mon', 14 * 60, 'sun'), false);
});

test('isTimeWithinRule respects weekdays on same-day rules', () => {
  // Sunday 17:00 -> paused
  assert.equal(isTimeWithinRule(STUDY_RULE, 'sun', 17 * 60, 'sat'), true);
  // Friday 17:00 (not in days) -> not paused
  assert.equal(isTimeWithinRule(STUDY_RULE, 'fri', 17 * 60, 'thu'), false);
});

test('evaluateActiveSchedule supports manual override and formats durations', () => {
  const paused = evaluateActiveSchedule([SLEEP_RULE], 'mon', 2 * 60, false);
  assert.equal(paused.isPausedBySchedule, true);
  assert.equal(paused.activeRule?.id, 'sch-sleep');

  const overridden = evaluateActiveSchedule([SLEEP_RULE], 'mon', 2 * 60, true);
  assert.equal(overridden.isPausedBySchedule, false);
  assert.equal(overridden.overridden, true);

  assert.equal(formatScheduleDuration('23:30', '06:30'), '7 ساعات');
  assert.equal(formatScheduleDuration('16:00', '18:30'), '2 س 30 د');

  const hours = computeHourlyPauseMap([SLEEP_RULE], 'mon');
  assert.equal(hours.length, 24);
  assert.equal(hours[2], true);
  assert.equal(hours[14], false);
});

test('cosineSimilarity and rankBySimilarity rank closest vectors first', () => {
  assert.equal(Number(cosineSimilarity([1, 0], [1, 0]).toFixed(4)), 1);
  assert.equal(Number(cosineSimilarity([1, 0], [0, 1]).toFixed(4)), 0);

  const ranked = rankBySimilarity(
    [0.9, 0.1, 0],
    [
      { item: 'unrelated', embedding: [0, 0, 1] },
      { item: 'closest', embedding: [0.95, 0.05, 0] },
      { item: 'medium', embedding: [0.5, 0.5, 0] },
    ]
  );
  assert.equal(ranked[0].item, 'closest');
  assert.equal(ranked[1].item, 'medium');
  assert.equal(ranked[2].item, 'unrelated');
});
