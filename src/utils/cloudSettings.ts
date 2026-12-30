import { DEFAULT_NETWORK_STATE } from '../data/seedNetwork';
import { NetworkState } from '../types/network';
import type { AppTheme } from './storage';

export const BLUEPRINT_LIMITS = {
  ownerIdPattern: /^[a-zA-Z0-9_-]+$/,
  ownerIdMax: 128,
  themeMax: 16,
  routerModelMax: 100,
  firmwareVersionMax: 40,
  gatewayIpMax: 45,
  wanIpMax: 45,
  lastRestartAtMax: 40,
  lastBackupAtMax: 64,
  ssidMax: 64,
  passwordMax: 128,
  securityMax: 32,
  accessPolicyMax: 32,
  adminPinMin: 4,
  adminPinMax: 12,
  emailAddressMax: 160,
  phoneNumberMax: 32,
  maxSchedules: 25,
  maxDevices: 60,
  maxSpeedHistory: 20,
  maxPendingRequests: 20,
  maxSecurityEvents: 40,
  maxEmergencyDispatchLog: 25,
} as const;

const VALID_CHANNEL_24 = new Set(['auto', '1', '6', '11']);
const VALID_CHANNEL_5 = new Set(['auto', '36', '44', '149']);

function clipString(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value : fallback;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

export interface SanitizedCloudSettingsPayload {
  ownerId: string;
  settingsProtected: boolean;
  theme: AppTheme;
  routerModel: string;
  firmwareVersion: string;
  firmwareUpToDate: boolean;
  gatewayIp: string;
  wanIp: string;
  uptimeHours: number;
  lastRestartAt: string;
  lastBackupAt: string;
  scheduleManualOverride: boolean;
  wifi: {
    ssid: string;
    password: string;
    hidden: boolean;
    enabled: boolean;
    security: NetworkState['wifi']['security'];
    band24Enabled: boolean;
    band5Enabled: boolean;
    channel24: NetworkState['wifi']['channel24'];
    channel5: NetworkState['wifi']['channel5'];
    guestEnabled: boolean;
    guestSsid: string;
    guestPassword: string;
    guestSpeedLimitMbps: number;
    maxPlanMbps: number;
  };
  security: {
    accessPolicy: NetworkState['security']['accessPolicy'];
    instantNotifications: boolean;
    alertSoundEnabled: boolean;
    wpsDisabled: boolean;
    remoteAdminDisabled: boolean;
    upnpDisabled: boolean;
    dnsProtectionEnabled: boolean;
    clientIsolationEnabled: boolean;
    pmfRequired: boolean;
    firewallIdsEnabled: boolean;
    tlsManagementOnly: boolean;
    macWhitelistEnabled: boolean;
    antiTamperLockEnabled: boolean;
    adminPin: string;
    emergencyAlerts: {
      enabled: boolean;
      emailEnabled: boolean;
      emailAddress: string;
      smsEnabled: boolean;
      phoneNumber: string;
      triggerOnPinBruteforce: boolean;
      triggerOnNetworkIntrusion: boolean;
      triggerOnMacSpoofing: boolean;
    };
  };
  schedules: NetworkState['schedules'];
  devices: NetworkState['devices'];
  speedHistory: NetworkState['speedHistory'];
  pendingRequests: NetworkState['pendingRequests'];
  securityEvents: NetworkState['securityEvents'];
  emergencyDispatchLog: NonNullable<NetworkState['emergencyDispatchLog']>;
}

/**
 * Produces a strictly validated, blueprint-conformant Firestore payload with
 * zero undefined values, zero ghost keys, and verbatim volumetric caps.
 */
export function buildCloudSettingsPayload(
  ownerId: string,
  state: NetworkState,
  theme: AppTheme,
  settingsProtected: boolean
): SanitizedCloudSettingsPayload {
  const safeOwnerId = clipString(ownerId, BLUEPRINT_LIMITS.ownerIdMax);
  if (!BLUEPRINT_LIMITS.ownerIdPattern.test(safeOwnerId)) {
    throw new Error('Invalid ownerId format for cloud settings payload.');
  }

  const ea = state.security.emergencyAlerts ?? DEFAULT_NETWORK_STATE.security.emergencyAlerts!;
  const rawPin = clipString(state.security.adminPin, BLUEPRINT_LIMITS.adminPinMax, '2468');
  const safePin = rawPin.length >= BLUEPRINT_LIMITS.adminPinMin ? rawPin : '2468';
  const safeSsid =
    clipString(state.wifi.ssid.trim(), BLUEPRINT_LIMITS.ssidMax) ||
    DEFAULT_NETWORK_STATE.wifi.ssid;
  const rawCh24 = String(state.wifi.channel24 ?? 'auto');
  const rawCh5 = String(state.wifi.channel5 ?? 'auto');

  return {
    ownerId: safeOwnerId,
    settingsProtected: Boolean(settingsProtected),
    theme: theme === 'dark' ? 'dark' : 'light',
    routerModel: clipString(
      state.routerModel,
      BLUEPRINT_LIMITS.routerModelMax,
      DEFAULT_NETWORK_STATE.routerModel
    ),
    firmwareVersion: clipString(
      state.firmwareVersion ?? DEFAULT_NETWORK_STATE.firmwareVersion ?? 'v4.2.1-stable',
      BLUEPRINT_LIMITS.firmwareVersionMax
    ),
    firmwareUpToDate: Boolean(state.firmwareUpToDate),
    gatewayIp: clipString(
      state.gatewayIp,
      BLUEPRINT_LIMITS.gatewayIpMax,
      DEFAULT_NETWORK_STATE.gatewayIp
    ),
    wanIp: clipString(state.wanIp, BLUEPRINT_LIMITS.wanIpMax, DEFAULT_NETWORK_STATE.wanIp),
    uptimeHours:
      typeof state.uptimeHours === 'number' && Number.isFinite(state.uptimeHours)
        ? Math.max(0, Math.min(1000000, Math.round(state.uptimeHours)))
        : 0,
    lastRestartAt: clipString(state.lastRestartAt ?? '', BLUEPRINT_LIMITS.lastRestartAtMax),
    lastBackupAt: clipString(state.lastBackupAt ?? '', BLUEPRINT_LIMITS.lastBackupAtMax),
    scheduleManualOverride: Boolean(state.scheduleManualOverride),
    wifi: {
      ssid: safeSsid,
      password: clipString(state.wifi.password, BLUEPRINT_LIMITS.passwordMax),
      hidden: Boolean(state.wifi.hidden),
      enabled: Boolean(state.wifi.enabled),
      security: clipString(
        state.wifi.security,
        BLUEPRINT_LIMITS.securityMax,
        DEFAULT_NETWORK_STATE.wifi.security
      ) as NetworkState['wifi']['security'],
      band24Enabled: Boolean(state.wifi.band24Enabled),
      band5Enabled: Boolean(state.wifi.band5Enabled),
      channel24: (VALID_CHANNEL_24.has(rawCh24)
        ? rawCh24
        : DEFAULT_NETWORK_STATE.wifi.channel24) as NetworkState['wifi']['channel24'],
      channel5: (VALID_CHANNEL_5.has(rawCh5)
        ? rawCh5
        : DEFAULT_NETWORK_STATE.wifi.channel5) as NetworkState['wifi']['channel5'],
      guestEnabled: Boolean(state.wifi.guestEnabled),
      guestSsid: clipString(state.wifi.guestSsid, BLUEPRINT_LIMITS.ssidMax),
      guestPassword: clipString(state.wifi.guestPassword, BLUEPRINT_LIMITS.passwordMax),
      guestSpeedLimitMbps:
        typeof state.wifi.guestSpeedLimitMbps === 'number' &&
        Number.isFinite(state.wifi.guestSpeedLimitMbps)
          ? Math.max(0, Math.min(10000, Math.round(state.wifi.guestSpeedLimitMbps)))
          : DEFAULT_NETWORK_STATE.wifi.guestSpeedLimitMbps,
      maxPlanMbps:
        typeof state.wifi.maxPlanMbps === 'number' && Number.isFinite(state.wifi.maxPlanMbps)
          ? Math.max(1, Math.min(100000, Math.round(state.wifi.maxPlanMbps)))
          : DEFAULT_NETWORK_STATE.wifi.maxPlanMbps,
    },
    security: {
      accessPolicy: clipString(
        state.security.accessPolicy,
        BLUEPRINT_LIMITS.accessPolicyMax,
        DEFAULT_NETWORK_STATE.security.accessPolicy
      ) as NetworkState['security']['accessPolicy'],
      instantNotifications: Boolean(state.security.instantNotifications),
      alertSoundEnabled: state.security.alertSoundEnabled !== false,
      wpsDisabled: Boolean(state.security.wpsDisabled),
      remoteAdminDisabled: state.security.remoteAdminDisabled !== false,
      upnpDisabled: state.security.upnpDisabled !== false,
      dnsProtectionEnabled: state.security.dnsProtectionEnabled !== false,
      clientIsolationEnabled: Boolean(state.security.clientIsolationEnabled),
      pmfRequired: Boolean(state.security.pmfRequired),
      firewallIdsEnabled: state.security.firewallIdsEnabled !== false,
      tlsManagementOnly: state.security.tlsManagementOnly !== false,
      macWhitelistEnabled: Boolean(state.security.macWhitelistEnabled),
      antiTamperLockEnabled: Boolean(state.security.antiTamperLockEnabled),
      adminPin: safePin,
      emergencyAlerts: {
        enabled: Boolean(ea.enabled),
        emailEnabled: Boolean(ea.emailEnabled),
        emailAddress: clipString(ea.emailAddress, BLUEPRINT_LIMITS.emailAddressMax),
        smsEnabled: Boolean(ea.smsEnabled),
        phoneNumber: clipString(ea.phoneNumber, BLUEPRINT_LIMITS.phoneNumberMax),
        triggerOnPinBruteforce: Boolean(ea.triggerOnPinBruteforce),
        triggerOnNetworkIntrusion: Boolean(ea.triggerOnNetworkIntrusion),
        triggerOnMacSpoofing: Boolean(ea.triggerOnMacSpoofing),
      },
    },
    schedules: stripUndefinedDeep(
      (state.schedules ?? []).slice(0, BLUEPRINT_LIMITS.maxSchedules)
    ),
    devices: stripUndefinedDeep(
      (state.devices ?? []).slice(0, BLUEPRINT_LIMITS.maxDevices)
    ),
    speedHistory: stripUndefinedDeep(
      (state.speedHistory ?? []).slice(0, BLUEPRINT_LIMITS.maxSpeedHistory)
    ),
    pendingRequests: stripUndefinedDeep(
      (state.pendingRequests ?? []).slice(0, BLUEPRINT_LIMITS.maxPendingRequests)
    ),
    securityEvents: stripUndefinedDeep(
      (state.securityEvents ?? []).slice(0, BLUEPRINT_LIMITS.maxSecurityEvents)
    ),
    emergencyDispatchLog: stripUndefinedDeep(
      (state.emergencyDispatchLog ?? []).slice(0, BLUEPRINT_LIMITS.maxEmergencyDispatchLog)
    ),
  };
}

export function hydrateFromCloudDocument(raw: Record<string, unknown>): {
  state: NetworkState;
  theme: AppTheme;
  settingsProtected: boolean;
} {
  const wifiRaw = (raw.wifi as Partial<NetworkState['wifi']>) ?? {};
  const secRaw = (raw.security as Partial<NetworkState['security']>) ?? {};

  const state: NetworkState = {
    ...DEFAULT_NETWORK_STATE,
    routerModel:
      typeof raw.routerModel === 'string' && raw.routerModel
        ? raw.routerModel
        : DEFAULT_NETWORK_STATE.routerModel,
    firmwareVersion:
      typeof raw.firmwareVersion === 'string' && raw.firmwareVersion
        ? raw.firmwareVersion
        : DEFAULT_NETWORK_STATE.firmwareVersion,
    firmwareUpToDate: Boolean(raw.firmwareUpToDate),
    gatewayIp:
      typeof raw.gatewayIp === 'string' && raw.gatewayIp
        ? raw.gatewayIp
        : DEFAULT_NETWORK_STATE.gatewayIp,
    wanIp:
      typeof raw.wanIp === 'string' && raw.wanIp
        ? raw.wanIp
        : DEFAULT_NETWORK_STATE.wanIp,
    uptimeHours:
      typeof raw.uptimeHours === 'number' && Number.isFinite(raw.uptimeHours)
        ? raw.uptimeHours
        : DEFAULT_NETWORK_STATE.uptimeHours,
    lastRestartAt:
      typeof raw.lastRestartAt === 'string' && raw.lastRestartAt
        ? raw.lastRestartAt
        : undefined,
    lastBackupAt:
      typeof raw.lastBackupAt === 'string' && raw.lastBackupAt
        ? raw.lastBackupAt
        : null,
    scheduleManualOverride: Boolean(raw.scheduleManualOverride),
    wifi: {
      ...DEFAULT_NETWORK_STATE.wifi,
      ...wifiRaw,
    },
    security: {
      ...DEFAULT_NETWORK_STATE.security,
      ...secRaw,
      emergencyAlerts: {
        ...DEFAULT_NETWORK_STATE.security.emergencyAlerts!,
        ...(secRaw.emergencyAlerts ?? {}),
      },
    },
    schedules: Array.isArray(raw.schedules)
      ? (raw.schedules as NetworkState['schedules'])
      : DEFAULT_NETWORK_STATE.schedules,
    devices: Array.isArray(raw.devices)
      ? (raw.devices as NetworkState['devices'])
      : DEFAULT_NETWORK_STATE.devices,
    speedHistory: Array.isArray(raw.speedHistory)
      ? (raw.speedHistory as NetworkState['speedHistory'])
      : DEFAULT_NETWORK_STATE.speedHistory,
    pendingRequests: Array.isArray(raw.pendingRequests)
      ? (raw.pendingRequests as NetworkState['pendingRequests'])
      : DEFAULT_NETWORK_STATE.pendingRequests,
    securityEvents: Array.isArray(raw.securityEvents)
      ? (raw.securityEvents as NetworkState['securityEvents'])
      : DEFAULT_NETWORK_STATE.securityEvents,
    emergencyDispatchLog: Array.isArray(raw.emergencyDispatchLog)
      ? (raw.emergencyDispatchLog as NonNullable<NetworkState['emergencyDispatchLog']>)
      : [],
  };

  return {
    state,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    settingsProtected: raw.settingsProtected !== false,
  };
}
