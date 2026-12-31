export type ActiveView =
  | 'overview'
  | 'wifi'
  | 'radar'
  | 'schedule'
  | 'devices'
  | 'usage'
  | 'speed'
  | 'security'
  | 'smart-search';

export type DayOfWeekKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export interface WifiScheduleRule {
  id: string;
  name: string;
  enabled: boolean;
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  days: DayOfWeekKey[];
  applyTo: 'all' | 'main' | 'guest';
  /** When true, trusted devices & security cameras stay online during this sleep window */
  exemptTrustedAndCameras?: boolean;
}

export interface DeviceSleepSchedule {
  enabled: boolean;
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  days: DayOfWeekKey[];
}

export type WifiSecurityType = 'WPA3-Personal' | 'WPA2/WPA3-Mixed' | 'WPA2-PSK' | 'OPEN';

export type BandKey = '2.4GHz' | '5GHz';

export type DeviceType = 'phone' | 'laptop' | 'tv' | 'console' | 'tablet' | 'iot';

export type DeviceStatus = 'connected' | 'blocked' | 'offline';

export type AccessPolicyMode = 'require_approval' | 'strict_block' | 'allow_notify';

export type UsageReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface UsagePoint {
  label: string;
  downloadGb: number;
  uploadGb: number;
}

export interface WifiConfig {
  enabled: boolean;
  ssid: string;
  password: string;
  hidden: boolean;
  security: WifiSecurityType;
  band24Enabled: boolean;
  band5Enabled: boolean;
  channel24: 'auto' | '1' | '6' | '11';
  channel5: 'auto' | '36' | '44' | '149';
  guestEnabled: boolean;
  guestSsid: string;
  guestPassword: string;
  guestSpeedLimitMbps: number;
  maxPlanMbps: number;
}

export interface ConnectedDevice {
  id: string;
  name: string;
  vendor: string;
  type: DeviceType;
  ip: string;
  mac: string;
  band: BandKey;
  signalDbm: number;
  status: DeviceStatus;
  downloadMbps: number;
  uploadMbps: number;
  speedLimitMbps: number | null; // null = unlimited
  priority: boolean;
  /** Exempt from global sleep pause (trusted devices & security cameras) */
  exemptFromSleep?: boolean;
  /** Optional custom sleep window for this specific device */
  sleepSchedule?: DeviceSleepSchedule;
  connectedSince: string;
  lastSeen: string;
  /** Today's 6 time-window buckets (each 4 hours) in GB */
  dailyUsage: UsagePoint[];
  /** Last 7 days breakdown in GB */
  weeklyUsage: UsagePoint[];
}

export interface PendingDeviceRequest {
  id: string;
  name: string;
  vendor: string;
  type: DeviceType;
  mac: string;
  ip: string;
  band: BandKey;
  signalDbm: number;
  requestedAt: string;
  note: string;
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
  mac?: string;
}

export type EmergencyAlertChannel = 'email' | 'sms';

export type EmergencyAlertTrigger =
  | 'pin_bruteforce'
  | 'network_intrusion'
  | 'mac_spoofing'
  | 'test';

export interface EmergencyAlertConfig {
  enabled: boolean;
  emailEnabled: boolean;
  emailAddress: string;
  smsEnabled: boolean;
  phoneNumber: string;
  triggerOnPinBruteforce: boolean;
  triggerOnNetworkIntrusion: boolean;
  triggerOnMacSpoofing: boolean;
}

export interface EmergencyAlertDispatch {
  id: string;
  timestamp: string;
  trigger: EmergencyAlertTrigger;
  channels: EmergencyAlertChannel[];
  recipients: string[];
  subject: string;
  message: string;
  mailtoHref?: string;
  smsHref?: string;
}

export interface SecurityConfig {
  accessPolicy: AccessPolicyMode;
  instantNotifications: boolean;
  alertSoundEnabled?: boolean;
  wpsDisabled: boolean;
  remoteAdminDisabled: boolean;
  upnpDisabled?: boolean;
  dnsProtectionEnabled?: boolean;
  clientIsolationEnabled?: boolean;
  pmfRequired?: boolean;
  firewallIdsEnabled?: boolean;
  tlsManagementOnly?: boolean;
  macWhitelistEnabled: boolean;
  antiTamperLockEnabled: boolean;
  adminPin: string; // Local 4-6 digit PIN protecting Wi-Fi & device modifications
  emergencyAlerts?: EmergencyAlertConfig;
}

export interface SpeedTestResult {
  id: string;
  timestamp: string;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  serverName: string;
  connectionType: string;
}

export interface NetworkState {
  wifi: WifiConfig;
  schedules: WifiScheduleRule[];
  scheduleManualOverride: boolean;
  devices: ConnectedDevice[];
  speedHistory: SpeedTestResult[];
  security: SecurityConfig;
  pendingRequests: PendingDeviceRequest[];
  securityEvents: SecurityEvent[];
  emergencyDispatchLog?: EmergencyAlertDispatch[];
  routerModel: string;
  firmwareVersion?: string;
  firmwareUpToDate?: boolean;
  lastBackupAt?: string | null;
  gatewayIp: string;
  wanIp: string;
  uptimeHours: number;
  lastRestartAt?: string;
}

export type DeviceFilterMode = 'all' | 'connected' | 'blocked' | 'priority';

export type DeviceAction =
  | { type: 'block'; id: string }
  | { type: 'unblock'; id: string }
  | { type: 'setLimit'; id: string; limitMbps: number | null }
  | { type: 'togglePriority'; id: string }
  | { type: 'toggleSleepExempt'; id: string }
  | { type: 'setDeviceSchedule'; id: string; schedule: DeviceSleepSchedule | undefined }
  | { type: 'rename'; id: string; name: string; deviceType?: DeviceType }
  | { type: 'remove'; id: string }
  | { type: 'add'; device: ConnectedDevice };
