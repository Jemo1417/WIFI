import {
  EmergencyAlertChannel,
  EmergencyAlertConfig,
  EmergencyAlertDispatch,
  EmergencyAlertTrigger,
} from '../types/network';

export const DEFAULT_EMERGENCY_ALERT_CONFIG: EmergencyAlertConfig = {
  enabled: true,
  emailEnabled: true,
  emailAddress: 'admin@madar-home.sa',
  smsEnabled: false,
  phoneNumber: '+966501234567',
  triggerOnPinBruteforce: true,
  triggerOnNetworkIntrusion: true,
  triggerOnMacSpoofing: true,
};

export interface EmergencyAlertValidationErrors {
  channels?: string;
  emailAddress?: string;
  phoneNumber?: string;
}

export function normalizeEmergencyAlertConfig(
  config?: Partial<EmergencyAlertConfig>
): EmergencyAlertConfig {
  return {
    ...DEFAULT_EMERGENCY_ALERT_CONFIG,
    ...(config ?? {}),
  };
}

export function validateEmailAddress(email: string): { valid: boolean; error?: string } {
  const trimmed = email.trim();
  if (!trimmed) {
    return { valid: false, error: 'يرجى إدخال عنوان بريد إلكتروني لتنبيهات الطوارئ.' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(trimmed)) {
    return { valid: false, error: 'صيغة البريد الإلكتروني غير صالحة (مثال: name@domain.com).' };
  }
  return { valid: true };
}

export function validatePhoneNumber(phone: string): { valid: boolean; error?: string } {
  const cleaned = phone.trim().replace(/[\s()-]/g, '');
  if (!cleaned) {
    return { valid: false, error: 'يرجى إدخال رقم الجوال لاستلام الرسائل النصية (SMS).' };
  }
  if (!/^\+?\d{9,15}$/.test(cleaned)) {
    return {
      valid: false,
      error: 'رقم الجوال يجب أن يحتوي على 9 إلى 15 رقماً (مثال: +966501234567 أو 0501234567).',
    };
  }
  return { valid: true };
}

export function validateEmergencyAlertConfig(config: EmergencyAlertConfig): {
  valid: boolean;
  errors: EmergencyAlertValidationErrors;
} {
  const errors: EmergencyAlertValidationErrors = {};
  if (!config.enabled) {
    return { valid: true, errors };
  }

  if (!config.emailEnabled && !config.smsEnabled) {
    errors.channels = 'يجب تفعيل قناة واحدة على الأقل (البريد الإلكتروني أو الرسائل النصية SMS).';
  }

  if (config.emailEnabled) {
    const emailRes = validateEmailAddress(config.emailAddress);
    if (!emailRes.valid) {
      errors.emailAddress = emailRes.error;
    }
  }

  if (config.smsEnabled) {
    const phoneRes = validatePhoneNumber(config.phoneNumber);
    if (!phoneRes.valid) {
      errors.phoneNumber = phoneRes.error;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function shouldTriggerEmergencyAlert(
  config: EmergencyAlertConfig | undefined,
  trigger: EmergencyAlertTrigger
): boolean {
  const normalized = normalizeEmergencyAlertConfig(config);
  if (!normalized.enabled) return false;

  const hasValidEmail =
    normalized.emailEnabled && validateEmailAddress(normalized.emailAddress).valid;
  const hasValidSms =
    normalized.smsEnabled && validatePhoneNumber(normalized.phoneNumber).valid;

  if (!hasValidEmail && !hasValidSms) return false;

  if (trigger === 'test') return true;
  if (trigger === 'pin_bruteforce') return normalized.triggerOnPinBruteforce;
  if (trigger === 'network_intrusion') return normalized.triggerOnNetworkIntrusion;
  if (trigger === 'mac_spoofing') return normalized.triggerOnMacSpoofing;
  return false;
}

const TRIGGER_SUBJECT_LABELS: Record<EmergencyAlertTrigger, string> = {
  pin_bruteforce: 'تنبيه طوارئ حرج: محاولات تخمين متكررة لرمز PIN',
  network_intrusion: 'تنبيه طوارئ أمني: رصد محاولة تسلل أو اختراق للشبكة',
  mac_spoofing: 'تنبيه طوارئ سيبراني: رصد محاولة انتحال عنوان MAC Spoofing',
  test: 'تنبيه طوارئ تجريبي من مركز حماية مدار',
};

export interface EmergencyAlertContext {
  ssid: string;
  gatewayIp: string;
  detail: string;
  mac?: string;
}

export function buildEmergencyAlertDispatch(
  config: EmergencyAlertConfig | undefined,
  trigger: EmergencyAlertTrigger,
  context: EmergencyAlertContext,
  timestampLabel = 'الآن'
): EmergencyAlertDispatch | null {
  if (!shouldTriggerEmergencyAlert(config, trigger)) {
    return null;
  }

  const normalized = normalizeEmergencyAlertConfig(config);
  const channels: EmergencyAlertChannel[] = [];
  const recipients: string[] = [];

  const cleanEmail = normalized.emailAddress.trim();
  const cleanPhone = normalized.phoneNumber.trim().replace(/[\s()-]/g, '');

  if (normalized.emailEnabled && validateEmailAddress(cleanEmail).valid) {
    channels.push('email');
    recipients.push(cleanEmail);
  }
  if (normalized.smsEnabled && validatePhoneNumber(cleanPhone).valid) {
    channels.push('sms');
    recipients.push(cleanPhone);
  }

  const subject = `[مدار] ${TRIGGER_SUBJECT_LABELS[trigger]} — ${context.ssid}`;
  const lines = [
    TRIGGER_SUBJECT_LABELS[trigger],
    `الشبكة: ${context.ssid} (البوابة: ${context.gatewayIp})`,
    context.mac ? `عنوان MAC المرصود: ${context.mac}` : null,
    `التفاصيل: ${context.detail}`,
    `التوقيت: ${timestampLabel}`,
    'الإجراء الموصى به: راجع لوحة حماية مدار وتحقق من الأجهزة المتصلة فوراً.',
  ].filter(Boolean);

  const message = lines.join('\n');

  const mailtoHref = channels.includes('email')
    ? `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(message)}`
    : undefined;

  const smsHref = channels.includes('sms')
    ? `sms:${encodeURIComponent(cleanPhone)}?body=${encodeURIComponent(
        `${subject}\n${context.detail}`
      )}`
    : undefined;

  return {
    id: `emg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: timestampLabel,
    trigger,
    channels,
    recipients,
    subject,
    message,
    mailtoHref,
    smsHref,
  };
}
