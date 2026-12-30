import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmergencyAlertDispatch,
  shouldTriggerEmergencyAlert,
  validateEmailAddress,
  validateEmergencyAlertConfig,
  validatePhoneNumber,
} from './emergencyAlerts';
import { EmergencyAlertConfig } from '../types/network';

const BASE_CONFIG: EmergencyAlertConfig = {
  enabled: true,
  emailEnabled: true,
  emailAddress: 'owner@example.com',
  smsEnabled: true,
  phoneNumber: '+966501234567',
  triggerOnPinBruteforce: true,
  triggerOnNetworkIntrusion: true,
  triggerOnMacSpoofing: true,
};

test('validates email addresses accurately', () => {
  assert.equal(validateEmailAddress('owner@example.com').valid, true);
  assert.equal(validateEmailAddress('bad-email').valid, false);
  assert.equal(validateEmailAddress('').valid, false);
});

test('validates phone numbers accurately', () => {
  assert.equal(validatePhoneNumber('+966501234567').valid, true);
  assert.equal(validatePhoneNumber('0501234567').valid, true);
  assert.equal(validatePhoneNumber('123').valid, false);
  assert.equal(validatePhoneNumber('abc1234567').valid, false);
});

test('rejects enabled config with no active channel or invalid recipients', () => {
  const noChannels = validateEmergencyAlertConfig({
    ...BASE_CONFIG,
    emailEnabled: false,
    smsEnabled: false,
  });
  assert.equal(noChannels.valid, false);
  assert.ok(noChannels.errors.channels);

  const badEmail = validateEmergencyAlertConfig({
    ...BASE_CONFIG,
    emailAddress: 'invalid',
  });
  assert.equal(badEmail.valid, false);
  assert.ok(badEmail.errors.emailAddress);
});

test('respects trigger toggles and builds mailto/sms URIs on PIN brute-force', () => {
  assert.equal(shouldTriggerEmergencyAlert(BASE_CONFIG, 'pin_bruteforce'), true);
  assert.equal(
    shouldTriggerEmergencyAlert({ ...BASE_CONFIG, triggerOnPinBruteforce: false }, 'pin_bruteforce'),
    false
  );

  const dispatch = buildEmergencyAlertDispatch(
    BASE_CONFIG,
    'pin_bruteforce',
    {
      ssid: 'Madar-Home-5G',
      gatewayIp: '192.168.88.1',
      detail: 'تم رصد 3 محاولات خاطئة متتالية لرمز PIN.',
    },
    'الآن'
  );

  assert.ok(dispatch);
  assert.deepEqual(dispatch.channels, ['email', 'sms']);
  assert.equal(dispatch.recipients.length, 2);
  assert.ok(dispatch.mailtoHref?.startsWith('mailto:owner%40example.com?'));
  assert.ok(dispatch.smsHref?.startsWith('sms:%2B966501234567?'));
});

test('returns null dispatch when emergency alerts are disabled', () => {
  const dispatch = buildEmergencyAlertDispatch(
    { ...BASE_CONFIG, enabled: false },
    'network_intrusion',
    {
      ssid: 'Madar-Home-5G',
      gatewayIp: '192.168.1.1',
      detail: 'محاولة تسلل',
    }
  );
  assert.equal(dispatch, null);
});
