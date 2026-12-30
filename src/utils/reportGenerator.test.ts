import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAuditSummaryCsv,
  generateSecurityAndUsageTextReport,
} from './reportGenerator';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';

test('generateSecurityAndUsageTextReport includes Wi-Fi identity, security posture, schedules, and all devices', () => {
  const report = generateSecurityAndUsageTextReport(
    DEFAULT_NETWORK_STATE,
    new Date('2026-12-30T14:00:00Z')
  );
  assert.ok(report.includes(DEFAULT_NETWORK_STATE.wifi.ssid));
  assert.ok(report.includes('التقييم الأمني وحالة الحماية'));
  assert.ok(report.includes('ساعات النوم الليلية'));
  assert.ok(report.includes('تلفاز الصالة الذكي'));
  assert.ok(report.includes('هاتف زائر غير معروف'));
  assert.ok(report.includes('أحدث الأحداث والتنبيهات الأمنية'));
});

test('generateAuditSummaryCsv outputs header plus one row per device with security & weekly data columns', () => {
  const csv = generateAuditSummaryCsv(DEFAULT_NETWORK_STATE);
  const lines = csv.split('\n');
  assert.equal(lines.length, DEFAULT_NETWORK_STATE.devices.length + 1);
  assert.ok(lines[0].includes('الحالة الأمنية'));
  assert.ok(lines[0].includes('إجمالي الأسبوع (GB)'));
  assert.ok(csv.includes('محظور'));
});
