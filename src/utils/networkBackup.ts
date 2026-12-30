import { NetworkState } from '../types/network';
import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';

export const LATEST_FIRMWARE_VERSION = 'v4.3.0-sec';

export interface MadarBackupEnvelope {
  app: 'madar-router-console';
  schemaVersion: 1;
  exportedAt: string;
  integrityHash: string;
  payload: NetworkState;
}

/** Deterministic lightweight FNV-1a hex checksum to detect accidental file corruption or tampering */
export function computeIntegrityHash(serializedPayload: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < serializedPayload.length; i++) {
    hash ^= serializedPayload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

export function createBackupJson(state: NetworkState, exportedAtIso?: string): string {
  const exportedAt = exportedAtIso ?? new Date().toISOString();
  const payloadStr = JSON.stringify(state);
  const envelope: MadarBackupEnvelope = {
    app: 'madar-router-console',
    schemaVersion: 1,
    exportedAt,
    integrityHash: computeIntegrityHash(payloadStr),
    payload: state,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseAndValidateBackupJson(rawText: string): {
  valid: boolean;
  state?: NetworkState;
  exportedAt?: string;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<MadarBackupEnvelope>;
    if (!parsed || parsed.app !== 'madar-router-console' || parsed.schemaVersion !== 1) {
      return {
        valid: false,
        error: 'هذا الملف ليس نسخة احتياطية صالحة من تطبيق مدار.',
      };
    }
    if (!parsed.payload || !parsed.payload.wifi || !Array.isArray(parsed.payload.devices)) {
      return {
        valid: false,
        error: 'ملف النسخة الاحتياطية غير مكتمل أو يفتقد إعدادات الشبكة والأجهزة.',
      };
    }

    const expectedHash = computeIntegrityHash(JSON.stringify(parsed.payload));
    if (parsed.integrityHash && parsed.integrityHash !== expectedHash) {
      return {
        valid: false,
        error: 'فشل التحقق من سلامة الملف (Integrity Hash Mismatch) — يُشتبه بتعديل الملف يدوياً.',
      };
    }

    const hydrated: NetworkState = {
      ...DEFAULT_NETWORK_STATE,
      ...parsed.payload,
      wifi: {
        ...DEFAULT_NETWORK_STATE.wifi,
        ...parsed.payload.wifi,
      },
      security: {
        ...DEFAULT_NETWORK_STATE.security,
        ...(parsed.payload.security ?? {}),
        emergencyAlerts: {
          ...DEFAULT_NETWORK_STATE.security.emergencyAlerts!,
          ...(parsed.payload.security?.emergencyAlerts ?? {}),
        },
      },
      schedules: Array.isArray(parsed.payload.schedules)
        ? parsed.payload.schedules
        : DEFAULT_NETWORK_STATE.schedules,
      pendingRequests: Array.isArray(parsed.payload.pendingRequests)
        ? parsed.payload.pendingRequests
        : [],
      securityEvents: Array.isArray(parsed.payload.securityEvents)
        ? parsed.payload.securityEvents
        : [],
      emergencyDispatchLog: Array.isArray(parsed.payload.emergencyDispatchLog)
        ? parsed.payload.emergencyDispatchLog
        : [],
    };

    return {
      valid: true,
      state: hydrated,
      exportedAt: parsed.exportedAt,
    };
  } catch {
    return {
      valid: false,
      error: 'تعذر قراءة ملف JSON — تأكد من اختيار ملف نسخة احتياطية سليم.',
    };
  }
}
