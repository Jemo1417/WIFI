import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import { NetworkState } from '../types/network';

const STORAGE_KEY = 'madar_wifi_console_state_v2';
const BACKUP_STORAGE_KEY = 'madar_wifi_console_backup_v2';
const THEME_STORAGE_KEY = 'madar_wifi_console_theme_v1';
const PROTECTED_STORAGE_KEY = 'madar_wifi_settings_protected_v1';

function parseStoredState(raw: string | null): NetworkState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<NetworkState>;
    if (!parsed || !parsed.wifi || !Array.isArray(parsed.devices)) {
      return null;
    }
    return {
      ...DEFAULT_NETWORK_STATE,
      ...parsed,
      wifi: {
        ...DEFAULT_NETWORK_STATE.wifi,
        ...parsed.wifi,
      },
      security: {
        ...DEFAULT_NETWORK_STATE.security,
        ...(parsed.security ?? {}),
        emergencyAlerts: {
          ...DEFAULT_NETWORK_STATE.security.emergencyAlerts!,
          ...(parsed.security?.emergencyAlerts ?? {}),
        },
      },
      emergencyDispatchLog: Array.isArray(parsed.emergencyDispatchLog)
        ? parsed.emergencyDispatchLog
        : [],
      schedules: Array.isArray(parsed.schedules)
        ? parsed.schedules
        : DEFAULT_NETWORK_STATE.schedules,
      scheduleManualOverride: Boolean(parsed.scheduleManualOverride),
      pendingRequests: Array.isArray(parsed.pendingRequests)
        ? parsed.pendingRequests
        : DEFAULT_NETWORK_STATE.pendingRequests,
      securityEvents: Array.isArray(parsed.securityEvents)
        ? parsed.securityEvents
        : DEFAULT_NETWORK_STATE.securityEvents,
      speedHistory: Array.isArray(parsed.speedHistory)
        ? parsed.speedHistory
        : DEFAULT_NETWORK_STATE.speedHistory,
    };
  } catch {
    return null;
  }
}

export function loadNetworkState(): NetworkState {
  if (typeof window === 'undefined') return DEFAULT_NETWORK_STATE;
  try {
    const primary = parseStoredState(window.localStorage.getItem(STORAGE_KEY));
    if (primary) return primary;

    // Automatic recovery from secondary local mirror if primary key was cleared
    const mirror = parseStoredState(window.localStorage.getItem(BACKUP_STORAGE_KEY));
    if (mirror) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mirror));
      return mirror;
    }
    return DEFAULT_NETWORK_STATE;
  } catch {
    return DEFAULT_NETWORK_STATE;
  }
}

export type AppTheme = 'light' | 'dark';

export function loadTheme(): AppTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function saveTheme(theme: AppTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadSettingsProtected(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(PROTECTED_STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function saveSettingsProtected(isProtected: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROTECTED_STORAGE_KEY, String(isProtected));
  } catch {
    // Ignore storage errors
  }
}

export function saveNetworkState(state: NetworkState): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    window.localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetNetworkState(): NetworkState {
  if (loadSettingsProtected()) {
    return loadNetworkState();
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(BACKUP_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return DEFAULT_NETWORK_STATE;
}
