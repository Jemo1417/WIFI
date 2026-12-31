import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, FileText, Menu, Moon, Power, Sun, Volume2, VolumeX } from 'lucide-react';
import {
  ActiveView,
  BandKey,
  DayOfWeekKey,
  DeviceAction,
  EmergencyAlertConfig,
  NetworkState,
  SecurityConfig,
  SpeedTestResult,
  WifiConfig,
  WifiScheduleRule,
} from './types/network';
import { DISCOVERABLE_DEVICES_POOL, INCOMING_ATTEMPT_POOL } from './data/seedNetwork';
import {
  applyDeviceAction,
  computeNetworkSummary,
  handleIncomingDeviceAttempt,
  remapDeviceIpToGateway,
  resolvePendingDevice,
} from './utils/networkLogic';
import {
  dateToDayKey,
  DeviceRuntimeStatus,
  evaluateActiveSchedule,
  evaluateDeviceRuntimeStatus,
  parseTimeToMinutes,
} from './utils/scheduleLogic';
import {
  evaluatePinAttempt,
  getRemainingLockSeconds,
  INITIAL_PIN_LOCK_STATE,
  PinAttemptOutcome,
  PinLockState,
} from './utils/pinLockLogic';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  AppTheme,
  loadNetworkState,
  loadSettingsProtected,
  loadTheme,
  saveNetworkState,
  saveSettingsProtected,
  saveTheme,
} from './utils/storage';
import {
  loadUserSettingsFromCloud,
  saveUserSettingsToCloud,
} from './utils/cloudSettingsService';
import { SidebarNav } from './components/SidebarNav';
import {
  ActiveNotification,
  InstantAlertBanner,
} from './components/InstantAlertBanner';
import { OverviewView } from './components/OverviewView';
import { WifiSettingsView } from './components/WifiSettingsView';
import { ScheduleView } from './components/ScheduleView';
import { DevicesView } from './components/DevicesView';
import { DataUsageView } from './components/DataUsageView';
import { SpeedTestView } from './components/SpeedTestView';
import { SecurityView } from './components/SecurityView';
import { SmartSearchView } from './components/SmartSearchView';
import { SignalRadarView } from './components/SignalRadarView';
import { WanOutageAlertBar } from './components/WanOutageAlertBar';
import { AuditReportModal } from './components/AuditReportModal';
import { RouterRestartModal } from './components/RouterRestartModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { playSecurityAlertSound } from './utils/alertSound';
import { CyberSimulationReport } from './utils/cyberDefense';
import { buildEmergencyAlertDispatch } from './utils/emergencyAlerts';
import { MacSpoofingTestReport } from './utils/macSpoofingLab';
import { LATEST_FIRMWARE_VERSION } from './utils/networkBackup';
import {
  formatRestartTimestamp,
  getStagesForPowerAction,
  RouterPowerAction,
  RouterRestartPhase,
} from './utils/routerRestart';
import {
  GATEWAY_PING_INTERVAL_SEC,
  GatewayPingSample,
  MAX_PING_HISTORY,
  runGatewayWanProbe,
} from './utils/gatewayMonitor';

const VIEW_TITLES: Record<ActiveView, string> = {
  overview: 'نظرة عامة',
  wifi: 'إعدادات الواي فاي',
  radar: 'رادار الإشارة',
  schedule: 'جدولة الواي فاي',
  devices: 'الأجهزة المتصلة',
  usage: 'استهلاك البيانات',
  speed: 'اختبار السرعة',
  security: 'الحماية والأمان',
  'smart-search': 'البحث الذكي',
};

export default function App() {
  const [state, setState] = useState<NetworkState>(() => loadNetworkState());
  const [theme, setTheme] = useState<AppTheme>(() => loadTheme());
  const [settingsProtected, setSettingsProtected] = useState<boolean>(() =>
    loadSettingsProtected()
  );
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(() =>
    formatRestartTimestamp(new Date())
  );
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notification, setNotification] = useState<ActiveNotification | null>(null);
  const [restarting, setRestarting] = useState(false);
  const [restartModalOpen, setRestartModalOpen] = useState(false);
  const [powerAction, setPowerAction] = useState<RouterPowerAction>('restart');
  const [restartPhase, setRestartPhase] = useState<RouterRestartPhase>('confirm');
  const [restartStepIndex, setRestartStepIndex] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [pinLockState, setPinLockState] = useState<PinLockState>(INITIAL_PIN_LOCK_STATE);
  const [lockNowMs, setLockNowMs] = useState<number>(() => Date.now());
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [simulatedDay, setSimulatedDay] = useState<DayOfWeekKey>(() =>
    dateToDayKey(new Date())
  );
  const [simulatedTime, setSimulatedTime] = useState<string | null>(null);
  const [pingSamples, setPingSamples] = useState<GatewayPingSample[]>([]);
  const [autoPingEnabled, setAutoPingEnabled] = useState(true);
  const [secondsUntilNextPing, setSecondsUntilNextPing] = useState(GATEWAY_PING_INTERVAL_SEC);
  const [pingChecking, setPingChecking] = useState(false);
  const [simulatedWanOutage, setSimulatedWanOutage] = useState(false);
  const incomingIndexRef = useRef(0);
  const restartTimersRef = useRef<number[]>([]);
  const cloudDocExistsRef = useRef(false);
  const cloudHydratedUidRef = useRef<string | null>(null);
  const lastSyncedSigRef = useRef<string>('');
  const prevWanStatusRef = useRef<'online' | 'degraded' | 'offline'>('online');
  const simulatedOutageRef = useRef(simulatedWanOutage);
  const latestStateRef = useRef(state);
  const latestThemeRef = useRef(theme);
  const latestProtectedRef = useRef(settingsProtected);

  latestStateRef.current = state;
  latestThemeRef.current = theme;
  latestProtectedRef.current = settingsProtected;
  simulatedOutageRef.current = simulatedWanOutage;

  useEffect(() => {
    return () => {
      restartTimersRef.current.forEach((t) => window.clearTimeout(t));
      restartTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        cloudDocExistsRef.current = false;
        cloudHydratedUidRef.current = null;
        lastSyncedSigRef.current = '';
      }
    });
    return unsubscribe;
  }, []);

  // Load saved cloud settings once per signed-in user session
  useEffect(() => {
    if (!authReady || !authUser) return;
    if (cloudHydratedUidRef.current === authUser.uid) return;
    let cancelled = false;

    const hydrateCloud = async () => {
      setCloudSyncing(true);
      try {
        const record = await loadUserSettingsFromCloud(authUser.uid);
        if (cancelled) return;
        if (record) {
          cloudDocExistsRef.current = true;
          const sig = JSON.stringify({
            state: record.state,
            theme: record.theme,
            settingsProtected: record.settingsProtected,
          });
          lastSyncedSigRef.current = sig;
          cloudHydratedUidRef.current = authUser.uid;
          setState(record.state);
          setTheme(record.theme);
          setSettingsProtected(record.settingsProtected);
          saveNetworkState(record.state);
          saveTheme(record.theme);
          saveSettingsProtected(record.settingsProtected);
          setLastSavedAt(formatRestartTimestamp(new Date()));
          pushNotice({
            id: `cloud-loaded-${Date.now()}`,
            title: 'تم استرجاع إعداداتك المحفوظة من السحابة',
            detail: `تمت مزامنة إعدادات الشبكة ${record.state.wifi.ssid} بأمان وحمايتها من المسح.`,
            severity: 'info',
          });
        } else {
          // First sign-in: persist current local settings to Firestore permanently
          const curState = latestStateRef.current;
          const curTheme = latestThemeRef.current;
          const curProtected = latestProtectedRef.current;
          await saveUserSettingsToCloud(authUser.uid, curState, curTheme, curProtected, false);
          if (cancelled) return;
          cloudDocExistsRef.current = true;
          cloudHydratedUidRef.current = authUser.uid;
          lastSyncedSigRef.current = JSON.stringify({
            state: curState,
            theme: curTheme,
            settingsProtected: curProtected,
          });
          setLastSavedAt(formatRestartTimestamp(new Date()));
          pushNotice({
            id: `cloud-created-${Date.now()}`,
            title: 'تم حفظ إعداداتك في السحابة بنجاح',
            detail: 'أصبحت إعدادات الشبكة والأجهزة محمية من المسح ومتاحة في أي وقت.',
            severity: 'info',
          });
        }
      } catch {
        if (!cancelled) {
          cloudHydratedUidRef.current = authUser.uid;
        }
      } finally {
        if (!cancelled) setCloudSyncing(false);
      }
    };

    void hydrateCloud();
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser]);

  useEffect(() => {
    saveNetworkState(state);
    setLastSavedAt(formatRestartTimestamp(new Date()));
  }, [state]);

  useEffect(() => {
    saveTheme(theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    saveSettingsProtected(settingsProtected);
  }, [settingsProtected]);

  // Quota-efficient debounced cloud sync whenever settings change while signed in
  useEffect(() => {
    if (!authReady || !authUser) return;
    if (cloudHydratedUidRef.current !== authUser.uid) return;

    const currentSig = JSON.stringify({ state, theme, settingsProtected });
    if (currentSig === lastSyncedSigRef.current) return;

    const timer = window.setTimeout(() => {
      setCloudSyncing(true);
      void saveUserSettingsToCloud(
        authUser.uid,
        state,
        theme,
        settingsProtected,
        cloudDocExistsRef.current
      )
        .then(() => {
          cloudDocExistsRef.current = true;
          lastSyncedSigRef.current = currentSig;
          setLastSavedAt(formatRestartTimestamp(new Date()));
        })
        .catch(() => {
          // Structured error already logged by handleFirestoreError; local backup stays intact
        })
        .finally(() => {
          setCloudSyncing(false);
        });
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [authReady, authUser, state, theme, settingsProtected]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowDate(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const executeGatewayProbe = async (overrideSimulateOutage?: boolean) => {
    const curState = latestStateRef.current;
    const useSimOutage =
      overrideSimulateOutage !== undefined
        ? overrideSimulateOutage
        : simulatedOutageRef.current;
    setPingChecking(true);
    try {
      const sample = await runGatewayWanProbe({
        gatewayIp: curState.gatewayIp,
        wifiEnabled: curState.wifi.enabled,
        simulateOutage: useSimOutage,
      });
      setPingSamples((prev) => [...prev, sample].slice(-MAX_PING_HISTORY));
      setSecondsUntilNextPing(GATEWAY_PING_INTERVAL_SEC);

      const prevStatus = prevWanStatusRef.current;
      prevWanStatusRef.current = sample.status;

      if (sample.status === 'offline' && prevStatus !== 'offline') {
        if (curState.security.alertSoundEnabled !== false) {
          playSecurityAlertSound('critical');
        }
        setState((prev) => ({
          ...prev,
          securityEvents: [
            {
              id: `evt-wan-down-${Date.now()}`,
              timestamp: sample.timestamp,
              severity: 'critical' as const,
              title: 'انقطاع اتصال الواصل الخارجي (WAN)',
              detail: sample.reason,
            },
            ...prev.securityEvents,
          ].slice(0, 30),
        }));
      } else if (sample.status !== 'offline' && prevStatus === 'offline') {
        pushNotice({
          id: `wan-recovered-${Date.now()}`,
          title: 'تمت استعادة اتصال الواصل الخارجي (WAN)',
          detail: `استجابة البوابة ${sample.gatewayMs ?? 2} ms · زمن استجابة WAN ${sample.wanRttMs ?? 12} ms.`,
          severity: 'info',
        });
        setState((prev) => ({
          ...prev,
          securityEvents: [
            {
              id: `evt-wan-up-${Date.now()}`,
              timestamp: sample.timestamp,
              severity: 'info' as const,
              title: 'استعادة اتصال الواصل الخارجي (WAN) بنجاح',
              detail: `عادت استجابة البوابة (${prev.gatewayIp}) والإنترنت الخارجي بشكل مستقر.`,
            },
            ...prev.securityEvents,
          ].slice(0, 30),
        }));
      }
    } finally {
      setPingChecking(false);
    }
  };

  // Run initial Gateway Ping check on mount and respond immediately to real browser offline/online events
  useEffect(() => {
    void executeGatewayProbe();
    const onOffline = () => void executeGatewayProbe();
    const onOnline = () => void executeGatewayProbe();
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  // Re-probe immediately if router Wi-Fi power state changes after initial mount
  const didMountWifiPingRef = useRef(false);
  useEffect(() => {
    if (!didMountWifiPingRef.current) {
      didMountWifiPingRef.current = true;
      return;
    }
    void executeGatewayProbe();
  }, [state.wifi.enabled]);

  // Automated 60-second Gateway Ping schedule + live 1-second countdown
  useEffect(() => {
    if (!autoPingEnabled) return;
    const countdownTimer = window.setInterval(() => {
      setSecondsUntilNextPing((prev) => {
        if (prev <= 1) {
          void executeGatewayProbe();
          return GATEWAY_PING_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(countdownTimer);
  }, [autoPingEnabled]);

  const handleToggleSimulateWanOutage = () => {
    const nextSim = !simulatedWanOutage;
    setSimulatedWanOutage(nextSim);
    simulatedOutageRef.current = nextSim;
    void executeGatewayProbe(nextSim);
  };

  const handleRestoreSimulatedWan = () => {
    setSimulatedWanOutage(false);
    simulatedOutageRef.current = false;
    void executeGatewayProbe(false);
  };

  const remainingLockSeconds = getRemainingLockSeconds(pinLockState, lockNowMs);

  useEffect(() => {
    if (!pinLockState.lockedUntilMs) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setLockNowMs(now);
      if (pinLockState.lockedUntilMs && now >= pinLockState.lockedUntilMs) {
        setPinLockState((prev) => ({
          ...prev,
          failedAttempts: 0,
          lockedUntilMs: null,
        }));
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [pinLockState.lockedUntilMs]);

  const currentDayKey = simulatedTime ? simulatedDay : dateToDayKey(nowDate);
  const currentMinutesOfDay =
    simulatedTime !== null
      ? parseTimeToMinutes(simulatedTime) ?? nowDate.getHours() * 60 + nowDate.getMinutes()
      : nowDate.getHours() * 60 + nowDate.getMinutes();

  const scheduleEval = evaluateActiveSchedule(
    state.schedules,
    currentDayKey,
    currentMinutesOfDay,
    state.scheduleManualOverride
  );

  const deviceRuntimeMap = useMemo(() => {
    const map: Record<string, DeviceRuntimeStatus> = {};
    for (const d of state.devices) {
      map[d.id] = evaluateDeviceRuntimeStatus(
        d,
        state.wifi.enabled,
        scheduleEval,
        currentDayKey,
        currentMinutesOfDay
      );
    }
    return map;
  }, [state.devices, state.wifi.enabled, scheduleEval, currentDayKey, currentMinutesOfDay]);

  const activeRuntimeDevices = useMemo(
    () =>
      state.devices.filter((d) => {
        const runtime = deviceRuntimeMap[d.id];
        return runtime === 'connected' || runtime === 'connected_exempt';
      }),
    [state.devices, deviceRuntimeMap]
  );

  const exemptOnlineCount = useMemo(
    () =>
      state.devices.filter((d) => deviceRuntimeMap[d.id] === 'connected_exempt').length,
    [state.devices, deviceRuntimeMap]
  );

  const effectiveWifiOn =
    state.wifi.enabled &&
    (!(
      scheduleEval.isPausedBySchedule &&
      (scheduleEval.pausedScope === 'all' || scheduleEval.pausedScope === 'main')
    ) ||
      exemptOnlineCount > 0);

  const summary = useMemo(() => {
    const base = computeNetworkSummary(activeRuntimeDevices, {
      ...state.wifi,
      enabled: state.wifi.enabled,
    });
    return {
      ...base,
      totalDevices: state.devices.length,
      blockedCount: state.devices.filter((d) => d.status === 'blocked').length,
    };
  }, [activeRuntimeDevices, state.devices, state.wifi]);

  const isSettingsLocked = state.security.antiTamperLockEnabled && !pinLockState.unlocked;

  const pushNotice = (notice: ActiveNotification) => {
    setNotification(notice);
  };

  const handleUnlockWithPin = (pin: string): PinAttemptOutcome => {
    const now = Date.now();
    setLockNowMs(now);
    const outcome = evaluatePinAttempt(
      pinLockState,
      pin,
      state.security.adminPin,
      now
    );
    setPinLockState(outcome.nextState);

    if (outcome.success) {
      pushNotice({
        id: `unlocked-${now}`,
        title: 'تم فتح قفل الحماية بنجاح',
        detail: 'يمكنك الآن تعديل إعدادات الشبكة وإدارة وحظر الأجهزة المتصلة.',
        severity: 'info',
      });
    } else if (outcome.justLockedOut) {
      const emergencyDispatch = buildEmergencyAlertDispatch(
        state.security.emergencyAlerts,
        'pin_bruteforce',
        {
          ssid: state.wifi.ssid,
          gatewayIp: state.gatewayIp,
          detail:
            'تم رصد 3 محاولات خاطئة متتالية لرمز PIN وتجميد لوحة التحكم لمدة 60 ثانية.',
        },
        'الآن'
      );

      setState((prev) => ({
        ...prev,
        emergencyDispatchLog: emergencyDispatch
          ? [emergencyDispatch, ...(prev.emergencyDispatchLog ?? [])].slice(0, 20)
          : prev.emergencyDispatchLog ?? [],
        securityEvents: [
          ...(emergencyDispatch
            ? [
                {
                  id: `evt-emg-pin-${now}`,
                  timestamp: 'الآن',
                  severity: 'critical' as const,
                  title: 'إرسال تنبيه طوارئ فوري (تخمين PIN)',
                  detail: `تم توجيه تنبيه طوارئ عبر (${emergencyDispatch.channels
                    .map((c) => (c === 'email' ? 'البريد الإلكتروني' : 'SMS'))
                    .join(' + ')}) إلى ${emergencyDispatch.recipients.join(' ، ')}.`,
                },
              ]
            : []),
          {
            id: `evt-pinlock-${now}`,
            timestamp: 'الآن',
            severity: 'critical' as const,
            title: 'قفل مؤقت بعد 3 محاولات خاطئة لرمز PIN',
            detail:
              'تم إيقاف محاولات إدخال الرمز السري لمدة 60 ثانية حمايةً للشبكة من العبث أو التخمين.',
          },
          ...prev.securityEvents,
        ].slice(0, 30),
      }));
      pushNotice({
        id: `pin-lockout-${now}`,
        title: emergencyDispatch
          ? 'قفل مؤقت + إرسال تنبيه طوارئ فوري!'
          : 'تم القفل المؤقت بعد 3 محاولات خاطئة',
        detail: emergencyDispatch
          ? `تم تجميد القفل 60 ثانية وتوجيه إنذار طوارئ إلى ${emergencyDispatch.recipients.join(' ، ')}.`
          : 'تم تجميد فتح قفل الحماية لمدة 60 ثانية وتسجيل المحاولة في سجل الأمان.',
        severity: 'critical',
      });
      if (state.security.alertSoundEnabled !== false) {
        playSecurityAlertSound('critical');
      }
    }

    return outcome;
  };

  const handleLockNow = () => {
    setPinLockState((prev) => ({ ...prev, unlocked: false }));
    pushNotice({
      id: `relocked-${Date.now()}`,
      title: 'تم إعادة تفعيل قفل PIN',
      detail: 'إعدادات الشبكة والتحكم بالأجهزة محمية الآن بالرمز السري.',
      severity: 'info',
    });
  };

  const notifyPinLocked = (actionLabel: string) => {
    pushNotice({
      id: `lock-guard-${Date.now()}`,
      title: 'الإجراء محمي بقفل رمز PIN',
      detail: `أدخل الرمز السري لفتح القفل قبل ${actionLabel}.`,
      severity: 'warning',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleWifiPower = () => {
    if (isSettingsLocked) {
      setActiveView('wifi');
      notifyPinLocked('تشغيل أو إيقاف البث اللاسلكي');
      return;
    }
    setState((prev) => ({
      ...prev,
      wifi: { ...prev.wifi, enabled: !prev.wifi.enabled },
    }));
  };

  const handleToggleHideNetwork = () => {
    if (isSettingsLocked) {
      setActiveView('wifi');
      notifyPinLocked('إخفاء أو إظهار اسم الشبكة');
      return;
    }
    setState((prev) => {
      const nextHidden = !prev.wifi.hidden;
      pushNotice({
        id: `hide-${Date.now()}`,
        title: nextHidden ? 'تم إخفاء الشبكة بنجاح' : 'أصبحت الشبكة ظاهرة في البحث',
        detail: nextHidden
          ? `الشبكة ${prev.wifi.ssid} لم تعد تظهر في قوائم الواي فاي المجاورة.`
          : `الشبكة ${prev.wifi.ssid} ظاهرة الآن للأجهزة القريبة.`,
        severity: 'info',
      });
      return {
        ...prev,
        wifi: { ...prev.wifi, hidden: nextHidden },
      };
    });
  };

  const handleSaveWifi = (nextConfig: WifiConfig, nextGatewayIp?: string) => {
    if (isSettingsLocked) {
      notifyPinLocked('حفظ إعدادات الشبكة وعنوان الـ IP');
      return;
    }
    const cleanGateway = nextGatewayIp?.trim() || state.gatewayIp;
    const gatewayChanged = cleanGateway !== state.gatewayIp;

    setState((prev) => ({
      ...prev,
      gatewayIp: cleanGateway,
      wifi: nextConfig,
      devices: gatewayChanged
        ? prev.devices.map((d) => ({
            ...d,
            ip: remapDeviceIpToGateway(d.ip, cleanGateway),
          }))
        : prev.devices,
      securityEvents: [
        {
          id: `evt-wifi-${Date.now()}`,
          timestamp: 'الآن',
          severity: 'info' as const,
          title: gatewayChanged
            ? 'تحديث إعدادات الواي فاي وتغيير عنوان البوابة (IP)'
            : 'تحديث إعدادات شبكة الواي فاي',
          detail: `الاسم: ${nextConfig.ssid} · البوابة: ${cleanGateway} · الحالة: ${
            nextConfig.hidden ? 'مخفية' : 'ظاهرة'
          } · التشفير: ${nextConfig.security}`,
        },
        ...prev.securityEvents,
      ].slice(0, 30),
    }));
    pushNotice({
      id: `wifi-saved-${Date.now()}`,
      title: gatewayChanged
        ? 'تم تحديث الشبكة وتغيير عنوان البوابة (IP)'
        : 'تم تطبيق إعدادات الشبكة',
      detail: `الشبكة: ${nextConfig.ssid} · البوابة: ${cleanGateway} (${
        nextConfig.hidden ? 'مخفية' : 'ظاهرة'
      })`,
      severity: 'info',
    });
  };

  const handleApplyWirelessChannel = (band: BandKey, channel: string) => {
    if (isSettingsLocked) {
      notifyPinLocked('تغيير القناة اللاسلكية للراوتر');
      return;
    }

    setState((prev) => {
      const nextWifi: WifiConfig =
        band === '2.4GHz'
          ? {
              ...prev.wifi,
              channel24: channel as WifiConfig['channel24'],
            }
          : {
              ...prev.wifi,
              channel5: channel as WifiConfig['channel5'],
            };

      return {
        ...prev,
        wifi: nextWifi,
        securityEvents: [
          {
            id: `evt-ch-${Date.now()}`,
            timestamp: 'الآن',
            severity: 'info' as const,
            title: `تحديث القناة اللاسلكية (${band}) إلى القناة ${channel}`,
            detail: `تم تطبيق التوصية المثلى لتقليل الازدحام وتحسين ثبات وسرعة اتصال ${prev.wifi.ssid}.`,
          },
          ...prev.securityEvents,
        ].slice(0, 30),
      };
    });

    pushNotice({
      id: `channel-applied-${Date.now()}`,
      title: `تم تحويل نطاق ${band} إلى القناة ${channel} بنجاح`,
      detail: 'تم حفظ إعداد القناة مباشرة في الراوتر لتقليل التداخل ورفع سرعة وثبات الاتصال.',
      severity: 'info',
    });
  };

  const handleAddSchedule = (rule: WifiScheduleRule) => {
    if (isSettingsLocked) {
      notifyPinLocked('إضافة جدول إيقاف جديد');
      return;
    }
    setState((prev) => ({
      ...prev,
      schedules: [rule, ...prev.schedules],
    }));
    pushNotice({
      id: `sch-add-${Date.now()}`,
      title: `تمت إضافة الجدول: ${rule.name}`,
      detail: `إيقاف تلقائي من ${rule.startTime} إلى ${rule.endTime}${
        rule.exemptTrustedAndCameras !== false ? ' (مع استثناء الموثوقة والكاميرات)' : ''
      }`,
      severity: 'info',
    });
  };

  const handleToggleSchedule = (id: string) => {
    if (isSettingsLocked) {
      notifyPinLocked('تعديل الجداول الزمنية');
      return;
    }
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) =>
        s.id === id ? { ...s, enabled: !s.enabled } : s
      ),
    }));
  };

  const handleToggleScheduleExemption = (id: string) => {
    if (isSettingsLocked) {
      notifyPinLocked('تعديل استثناء الأجهزة الموثوقة');
      return;
    }
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) =>
        s.id === id
          ? { ...s, exemptTrustedAndCameras: s.exemptTrustedAndCameras === false }
          : s
      ),
    }));
  };

  const handleDeleteSchedule = (id: string) => {
    if (isSettingsLocked) {
      notifyPinLocked('حذف الجدول الزمني');
      return;
    }
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== id),
    }));
  };

  const handleToggleScheduleOverride = () => {
    if (isSettingsLocked) {
      notifyPinLocked('تجاوز الإيقاف المجدول');
      return;
    }
    setState((prev) => ({
      ...prev,
      scheduleManualOverride: !prev.scheduleManualOverride,
    }));
  };

  const handleDeviceAction = (action: DeviceAction) => {
    if (isSettingsLocked) {
      notifyPinLocked('حظر أو تعديل الأجهزة المتصلة');
      return;
    }
    setState((prev) => ({
      ...prev,
      devices: applyDeviceAction(prev.devices, action),
    }));
  };

  const handleScanNetwork = () => {
    setScanning(true);
    window.setTimeout(() => {
      setState((prev) => {
        const nextCandidate = DISCOVERABLE_DEVICES_POOL.find(
          (cand) => !prev.devices.some((d) => d.mac === cand.mac)
        );
        if (!nextCandidate) {
          pushNotice({
            id: `scan-done-${Date.now()}`,
            title: 'اكتمل فحص الشبكة',
            detail: 'جميع الأجهزة النشطة على الشبكة المحلية معروضة بالفعل في القائمة.',
            severity: 'info',
          });
          return prev;
        }
        const added = {
          ...nextCandidate,
          id: `dev-scan-${Date.now()}`,
        };
        pushNotice({
          id: `scan-found-${Date.now()}`,
          title: `تم اكتشاف جهاز جديد: ${added.name}`,
          detail: `العنوان ${added.ip} · نطاق ${added.band}`,
          severity: 'info',
        });
        return {
          ...prev,
          devices: applyDeviceAction(prev.devices, { type: 'add', device: added }),
        };
      });
      setScanning(false);
    }, 500);
  };

  const handleSimulateIncomingDevice = () => {
    const candidate =
      INCOMING_ATTEMPT_POOL[incomingIndexRef.current % INCOMING_ATTEMPT_POOL.length];
    incomingIndexRef.current += 1;

    setState((prev) => {
      const outcome = handleIncomingDeviceAttempt(prev, candidate, 'الآن');
      const emergencyDispatch =
        outcome.notification.severity === 'critical' ||
        outcome.notification.severity === 'warning'
          ? buildEmergencyAlertDispatch(
              prev.security.emergencyAlerts,
              'network_intrusion',
              {
                ssid: prev.wifi.ssid,
                gatewayIp: prev.gatewayIp,
                mac: candidate.mac,
                detail: `${outcome.notification.title} — ${outcome.notification.detail}`,
              },
              'الآن'
            )
          : null;

      if (prev.security.instantNotifications) {
        pushNotice({
          ...outcome.notification,
          detail: emergencyDispatch
            ? `${outcome.notification.detail} · تم إرسال إنذار طوارئ إلى ${emergencyDispatch.recipients.join(' ، ')}`
            : outcome.notification.detail,
        });
      }
      if (prev.security.alertSoundEnabled !== false) {
        playSecurityAlertSound(outcome.notification.severity);
      }

      if (!emergencyDispatch) {
        return outcome.state;
      }

      return {
        ...outcome.state,
        emergencyDispatchLog: [
          emergencyDispatch,
          ...(outcome.state.emergencyDispatchLog ?? []),
        ].slice(0, 20),
      };
    });
  };

  const handleResolvePending = (requestId: string, decision: 'allow' | 'block') => {
    if (isSettingsLocked) {
      notifyPinLocked('السماح أو حظر الأجهزة الجديدة');
      return;
    }
    setState((prev) => {
      const req = prev.pendingRequests.find((r) => r.id === requestId);
      const next = resolvePendingDevice(prev, requestId, decision, 'الآن');
      if (req) {
        pushNotice({
          id: `resolved-${Date.now()}`,
          title:
            decision === 'allow'
              ? `تم السماح لجهاز ${req.name} بالاتصال`
              : `تم حظر جهاز ${req.name} نهائياً`,
          detail: `عنوان MAC: ${req.mac}`,
          severity: decision === 'allow' ? 'info' : 'critical',
        });
      }
      return next;
    });
  };

  const handleUpdateSecurity = (patch: Partial<SecurityConfig>) => {
    const onlySoundToggle =
      Object.keys(patch).length === 1 && 'alertSoundEnabled' in patch;
    if (isSettingsLocked && patch.antiTamperLockEnabled !== true && !onlySoundToggle) {
      notifyPinLocked('تعديل إعدادات الحماية أو تعطيل القفل');
      return;
    }
    setState((prev) => {
      const nextSec = { ...prev.security, ...patch };
      if (patch.antiTamperLockEnabled === true) {
        setPinLockState(INITIAL_PIN_LOCK_STATE);
      }
      return {
        ...prev,
        security: nextSec,
      };
    });
  };

  const handleApplyMaxHardening = () => {
    if (isSettingsLocked) {
      notifyPinLocked('تعديل إعدادات التحصين');
      return;
    }
    setState((prev) => {
      const hardenedGateway =
        prev.gatewayIp === '192.168.1.1' ? '192.168.88.1' : prev.gatewayIp;
      const gatewayChanged = hardenedGateway !== prev.gatewayIp;

      return {
        ...prev,
        gatewayIp: hardenedGateway,
        devices: gatewayChanged
          ? prev.devices.map((d) => ({
              ...d,
              ip: remapDeviceIpToGateway(d.ip, hardenedGateway),
            }))
          : prev.devices,
        wifi: {
          ...prev.wifi,
          security: 'WPA3-Personal',
          hidden: true,
        },
        security: {
          ...prev.security,
          wpsDisabled: true,
          remoteAdminDisabled: true,
          upnpDisabled: true,
          dnsProtectionEnabled: true,
          clientIsolationEnabled: true,
          pmfRequired: true,
          accessPolicy: 'strict_block',
          macWhitelistEnabled: true,
          instantNotifications: true,
          antiTamperLockEnabled: true,
        },
        securityEvents: [
          {
            id: `evt-harden-${Date.now()}`,
            timestamp: 'الآن',
            severity: 'info' as const,
            title: 'تفعيل الحصن السيبراني الأقصى (10/10)',
            detail: `تم تفعيل WPA3 و802.11w PMF وعزل الأجهزة وDNS المشفر، إخفاء الشبكة، تعطيل WPS/UPnP/WAN Admin، تغيير البوابة إلى ${hardenedGateway}، وقفل لوحة التحكم برمز PIN (3 محاولات).`,
          },
          ...prev.securityEvents,
        ].slice(0, 30),
      };
    });
    setPinLockState(INITIAL_PIN_LOCK_STATE);
    if (state.security.alertSoundEnabled !== false) {
      playSecurityAlertSound('info');
    }
    pushNotice({
      id: `hardened-${Date.now()}`,
      title: 'تم تفعيل الحصن السيبراني الأقصى (10/10)',
      detail:
        'أُغلقت جميع ثغرات الاختراق (WPA3 + PMF + عزل الأجهزة + DoH + تعطيل UPnP/WPS/WAN + قفل PIN وتغيير الـ IP الافتراضي).',
      severity: 'info',
    });
  };

  const handleLogCyberSimulation = (report: CyberSimulationReport) => {
    setState((prev) => ({
      ...prev,
      securityEvents: [
        {
          id: `evt-cybersim-${Date.now()}`,
          timestamp: 'الآن',
          severity: report.verdict === 'impenetrable' ? ('info' as const) : ('warning' as const),
          title: `نتيجة اختبار صد الهجمات السيبرانية: ${report.blockedCount}/${report.totalCount} (${report.immunityPercent}%)`,
          detail: report.verdictTitle,
        },
        ...prev.securityEvents,
      ].slice(0, 30),
    }));
  };

  const handleLogMacSpoofingTest = (report: MacSpoofingTestReport) => {
    const emergencyDispatch = buildEmergencyAlertDispatch(
      state.security.emergencyAlerts,
      'mac_spoofing',
      {
        ssid: state.wifi.ssid,
        gatewayIp: state.gatewayIp,
        mac: report.targetMac,
        detail: `${report.verdictTitle} (${report.techniqueTitle}) — نسبة الصمود ${report.resiliencePercent}%.`,
      },
      'الآن'
    );

    const severity =
      report.verdict === 'blocked'
        ? ('info' as const)
        : report.verdict === 'detected_partial'
        ? ('warning' as const)
        : ('critical' as const);

    setState((prev) => ({
      ...prev,
      emergencyDispatchLog: emergencyDispatch
        ? [emergencyDispatch, ...(prev.emergencyDispatchLog ?? [])].slice(0, 20)
        : prev.emergencyDispatchLog ?? [],
      securityEvents: [
        {
          id: `evt-macspoof-${Date.now()}`,
          timestamp: 'الآن',
          severity,
          title: `اختبار MAC Spoofing (${report.resiliencePercent}% صمود): ${report.targetMac}`,
          detail: `${report.verdictTitle}${
            emergencyDispatch
              ? ` · تم توجيه تنبيه طوارئ إلى ${emergencyDispatch.recipients.join(' ، ')}.`
              : ''
          }`,
          mac: report.targetMac,
        },
        ...prev.securityEvents,
      ].slice(0, 30),
    }));

    if (state.security.alertSoundEnabled !== false) {
      playSecurityAlertSound(severity);
    }

    pushNotice({
      id: `mac-spoof-notice-${Date.now()}`,
      title: report.verdictTitle,
      detail: emergencyDispatch
        ? `نسبة الصمود ${report.resiliencePercent}% · تم إرسال تنبيه طوارئ إلى ${emergencyDispatch.recipients.join(' ، ')}.`
        : report.verdictDetail,
      severity,
    });
  };

  const handleSendTestEmergencyAlert = (testConfig: EmergencyAlertConfig) => {
    const dispatch = buildEmergencyAlertDispatch(
      testConfig,
      'test',
      {
        ssid: state.wifi.ssid,
        gatewayIp: state.gatewayIp,
        detail: 'هذا تنبيه طوارئ تجريبي للتحقق من جاهزية البريد الإلكتروني والرسائل النصية في مدار.',
      },
      'الآن'
    );
    if (!dispatch) return;

    setState((prev) => ({
      ...prev,
      emergencyDispatchLog: [dispatch, ...(prev.emergencyDispatchLog ?? [])].slice(0, 20),
      securityEvents: [
        {
          id: `evt-emg-test-${Date.now()}`,
          timestamp: 'الآن',
          severity: 'info' as const,
          title: 'إرسال تنبيه طوارئ تجريبي بنجاح',
          detail: `تم توجيه التنبيه إلى: ${dispatch.recipients.join(' ، ')}`,
        },
        ...prev.securityEvents,
      ].slice(0, 30),
    }));

    if (state.security.alertSoundEnabled !== false) {
      playSecurityAlertSound('warning');
    }

    pushNotice({
      id: `emg-test-${Date.now()}`,
      title: 'تم إرسال تنبيه الطوارئ التجريبي بنجاح',
      detail: `القنوات: ${dispatch.channels
        .map((c) => (c === 'email' ? 'البريد الإلكتروني' : 'SMS'))
        .join(' + ')} ← ${dispatch.recipients.join(' ، ')}`,
      severity: 'info',
    });
  };

  const handleClearEmergencyLog = () => {
    if (isSettingsLocked) {
      notifyPinLocked('مسح سجل تنبيهات الطوارئ');
      return;
    }
    setState((prev) => ({
      ...prev,
      emergencyDispatchLog: [],
    }));
  };

  const handleInstallFirmwareUpdate = () => {
    if (isSettingsLocked) {
      notifyPinLocked('تثبيت التحديث الأمني لنظام الراوتر');
      return;
    }
    setState((prev) => ({
      ...prev,
      firmwareVersion: LATEST_FIRMWARE_VERSION,
      firmwareUpToDate: true,
      security: {
        ...prev.security,
        firewallIdsEnabled: true,
        tlsManagementOnly: true,
      },
      securityEvents: [
        {
          id: `evt-fw-${Date.now()}`,
          timestamp: 'الآن',
          severity: 'info' as const,
          title: `تثبيت التحديث الأمني للنظام (${LATEST_FIRMWARE_VERSION})`,
          detail:
            'تم سد الثغرات البرمجية وتحديث نواة جدار الحماية (IDS) وبروتوكول تشفير TLS 1.3.',
        },
        ...prev.securityEvents,
      ].slice(0, 30),
    }));
    pushNotice({
      id: `fw-updated-${Date.now()}`,
      title: `تم تحديث نظام الراوتر إلى ${LATEST_FIRMWARE_VERSION}`,
      detail: 'تم تثبيت أحدث تصحيحات الأمان وتفعيل جدار الحماية وتشفير TLS.',
      severity: 'info',
    });
  };

  const handleBackupExported = () => {
    const label = new Date().toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setState((prev) => ({
      ...prev,
      lastBackupAt: `اليوم · ${label}`,
      securityEvents: [
        {
          id: `evt-backup-${Date.now()}`,
          timestamp: 'الآن',
          severity: 'info' as const,
          title: 'إنشاء نسخة احتياطية كاملة لإعدادات الشبكة',
          detail:
            'تم تصدير ملف النسخة الاحتياطية (.json) مرفقاً ببصمة التحقق من السلامة (Integrity Hash).',
        },
        ...prev.securityEvents,
      ].slice(0, 30),
    }));
  };

  const handleRestoreBackup = (restoredState: NetworkState) => {
    if (isSettingsLocked) {
      notifyPinLocked('استعادة نسخة احتياطية لإعدادات الشبكة');
      return;
    }
    setState({
      ...restoredState,
      securityEvents: [
        {
          id: `evt-restore-${Date.now()}`,
          timestamp: 'الآن',
          severity: 'info' as const,
          title: 'استعادة إعدادات الشبكة من نسخة احتياطية موثقة',
          detail: `تم استرجاع الشبكة (${restoredState.wifi.ssid}) والأجهزة والسياسات الأمنية بنجاح بعد فحص السلامة.`,
        },
        ...restoredState.securityEvents,
      ].slice(0, 30),
    });
    pushNotice({
      id: `backup-restored-${Date.now()}`,
      title: 'تمت استعادة النسخة الاحتياطية بنجاح',
      detail: `تم استرجاع إعدادات الشبكة ${restoredState.wifi.ssid} بالكامل.`,
      severity: 'info',
    });
  };

  const handleRecordSpeed = (result: SpeedTestResult) => {
    setState((prev) => ({
      ...prev,
      speedHistory: [result, ...prev.speedHistory].slice(0, 15),
    }));
  };

  const handleClearSpeedHistory = () => {
    setState((prev) => ({
      ...prev,
      speedHistory: [],
    }));
  };

  const clearRestartTimers = () => {
    restartTimersRef.current.forEach((t) => window.clearTimeout(t));
    restartTimersRef.current = [];
  };

  const handleOpenPowerModal = (action: RouterPowerAction) => {
    if (restarting) {
      setRestartModalOpen(true);
      return;
    }
    if (isSettingsLocked) {
      setActiveView('security');
      notifyPinLocked(
        action === 'shutdown'
          ? 'إيقاف تشغيل جهاز الواي فاي بالكامل'
          : action === 'power_on'
          ? 'تشغيل جهاز الواي فاي بالكامل'
          : 'إعادة تشغيل الشبكة والراوتر'
      );
      return;
    }
    setPowerAction(action);
    setRestartPhase('confirm');
    setRestartStepIndex(0);
    setRestartModalOpen(true);
  };

  const handleRestartRouter = () => handleOpenPowerModal('restart');
  const handleShutdownRouter = () => handleOpenPowerModal('shutdown');
  const handlePowerOnRouter = () => handleOpenPowerModal('power_on');

  const handleConfirmPowerAction = (action: RouterPowerAction) => {
    if (isSettingsLocked) {
      setRestartModalOpen(false);
      setActiveView('security');
      notifyPinLocked(
        action === 'shutdown'
          ? 'إيقاف تشغيل جهاز الواي فاي بالكامل'
          : action === 'power_on'
          ? 'تشغيل جهاز الواي فاي بالكامل'
          : 'إعادة تشغيل الشبكة والراوتر'
      );
      return;
    }
    const stages = getStagesForPowerAction(action);
    clearRestartTimers();
    setPowerAction(action);
    setRestarting(true);
    setRestartPhase('running');
    setRestartStepIndex(0);

    let elapsed = 0;
    stages.forEach((stage, idx) => {
      elapsed += stage.durationMs;
      const isLast = idx === stages.length - 1;
      const timerId = window.setTimeout(() => {
        if (!isLast) {
          setRestartStepIndex(idx + 1);
        } else {
          const actionAt = formatRestartTimestamp(new Date());
          setRestartStepIndex(stages.length);
          setRestartPhase('done');
          setRestarting(false);

          if (action === 'shutdown') {
            setState((prev) => ({
              ...prev,
              wifi: { ...prev.wifi, enabled: false },
              uptimeHours: 0,
              lastRestartAt: actionAt,
              securityEvents: [
                {
                  id: `evt-shutdown-${Date.now()}`,
                  timestamp: actionAt,
                  severity: 'warning' as const,
                  title: 'تم إيقاف تشغيل جهاز الواي فاي بالكامل',
                  detail: `تم فصل جميع الأجهزة وإيقاف هوائيات البث للشبكة ${prev.wifi.ssid} مع حفظ الإعدادات وقواعد الحماية بأمان.`,
                },
                ...prev.securityEvents,
              ].slice(0, 30),
            }));
            pushNotice({
              id: `shutdown-${Date.now()}`,
              title: 'تم إيقاف جهاز الواي فاي بالكامل',
              detail: `جميع الأجهزة مفصولة والإعدادات محفوظة. يمكنك تشغيل الجهاز من زر الطاقة في أي وقت.`,
              severity: 'warning',
            });
          } else if (action === 'power_on') {
            setState((prev) => ({
              ...prev,
              wifi: { ...prev.wifi, enabled: true },
              uptimeHours: 0,
              lastRestartAt: actionAt,
              securityEvents: [
                {
                  id: `evt-poweron-${Date.now()}`,
                  timestamp: actionAt,
                  severity: 'info' as const,
                  title: 'تم تشغيل جهاز الواي فاي بالكامل بنجاح',
                  detail: `تم إقلاع النظام وتشغيل بث الشبكة ${prev.wifi.ssid} وتفعيل جدار الحماية وإعادة ربط الأجهزة الموثوقة.`,
                },
                ...prev.securityEvents,
              ].slice(0, 30),
            }));
            pushNotice({
              id: `poweron-${Date.now()}`,
              title: 'تم تشغيل جهاز الواي فاي بنجاح',
              detail: `الشبكة ${state.wifi.ssid} متاحة الآن وتم استعادة الاتصال للأجهزة الموثوقة.`,
              severity: 'info',
            });
          } else {
            setState((prev) => ({
              ...prev,
              wifi: { ...prev.wifi, enabled: true },
              uptimeHours: 0,
              lastRestartAt: actionAt,
              securityEvents: [
                {
                  id: `evt-restart-${Date.now()}`,
                  timestamp: actionAt,
                  severity: 'info' as const,
                  title: 'تمت إعادة تشغيل الشبكة والراوتر بنجاح',
                  detail: `تم تفريغ ذاكرة DNS/ARP وتجديد DHCP واستعادة بث الشبكة ${prev.wifi.ssid} مع الإبقاء على قواعد الحماية والحظر.`,
                },
                ...prev.securityEvents,
              ].slice(0, 30),
            }));
            pushNotice({
              id: `restart-${Date.now()}`,
              title: 'تمت إعادة تشغيل الشبكة بنجاح',
              detail: `تم استئناف بث الشبكة ${state.wifi.ssid} وإعادة اتصال الأجهزة الموثوقة وتصفير عداد التشغيل.`,
              severity: 'info',
            });
          }
        }
      }, elapsed);
      restartTimersRef.current.push(timerId);
    });
  };

  const handleCloseRestartModal = () => {
    if (restartPhase === 'running') return;
    setRestartModalOpen(false);
  };

  const handleSaveSettingsNow = async () => {
    saveNetworkState(state);
    saveTheme(theme);
    saveSettingsProtected(true);
    setSettingsProtected(true);
    const savedTime = formatRestartTimestamp(new Date());
    setLastSavedAt(savedTime);

    if (authUser) {
      setCloudSyncing(true);
      try {
        await saveUserSettingsToCloud(
          authUser.uid,
          state,
          theme,
          true,
          cloudDocExistsRef.current
        );
        cloudDocExistsRef.current = true;
        lastSyncedSigRef.current = JSON.stringify({
          state,
          theme,
          settingsProtected: true,
        });
        pushNotice({
          id: `manual-save-cloud-${Date.now()}`,
          title: 'تم حفظ الإعدادات محلياً وفي السحابة بنجاح',
          detail: `إعدادات الشبكة ${state.wifi.ssid} محمية من المسح وتمت مزامنتها الساعة ${savedTime}.`,
          severity: 'info',
        });
      } catch {
        pushNotice({
          id: `manual-save-local-fallback-${Date.now()}`,
          title: 'تم حفظ الإعدادات محلياً وحمايتها من المسح',
          detail: 'تم تثبيت نسختين محليتين بنجاح، وتعذر الاتصال السحابي مؤقتاً.',
          severity: 'warning',
        });
      } finally {
        setCloudSyncing(false);
      }
      return;
    }

    pushNotice({
      id: `manual-save-local-${Date.now()}`,
      title: 'تم حفظ جميع الإعدادات وحمايتها من المسح',
      detail: `تم تثبيت نسخة احتياطية محلية تلقائية الساعة ${savedTime}. يمكنك ربط Google للمزامنة السحابية بين الأجهزة.`,
      severity: 'info',
    });
  };

  const handleSignInCloud = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      if (code === 'auth/popup-closed-by-user') return;
      pushNotice({
        id: `cloud-auth-err-${Date.now()}`,
        title: 'تعذر إتمام تسجيل الدخول السحابي',
        detail: 'إعداداتك ما زالت محفوظة ومحمية محلياً. حاول مرة أخرى مع السماح بالنوافذ المنبثقة.',
        severity: 'warning',
      });
    }
  };

  const handleSignOutCloud = async () => {
    try {
      await signOut(auth);
      pushNotice({
        id: `cloud-signout-${Date.now()}`,
        title: 'تم إيقاف المزامنة السحابية مؤقتاً',
        detail: 'تبقى جميع إعداداتك محفوظة ومحمية من المسح على هذا الجهاز وفي السحابة.',
        severity: 'info',
      });
    } catch {
      // Ignore sign-out errors
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <div className={auditModalOpen ? 'no-print' : ''}>
        <SidebarNav
          activeView={activeView}
          onSelectView={setActiveView}
          wifi={state.wifi}
          isPausedBySchedule={scheduleEval.isPausedBySchedule}
          exemptOnlineCount={exemptOnlineCount}
          activeSchedulesCount={scheduleEval.activeRulesCount}
          connectedCount={summary.connectedCount}
          pendingCount={state.pendingRequests.length}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          cloudUserEmail={authUser?.email ?? null}
          cloudSyncing={cloudSyncing}
          lastSavedAt={lastSavedAt}
          onSaveSettingsNow={() => void handleSaveSettingsNow()}
          onSignInCloud={() => void handleSignInCloud()}
          onSignOutCloud={() => void handleSignOutCloud()}
        />

        <div className="lg:pr-64">
          {/* Clean Contextual Top Bar */}
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-xs sm:gap-4 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex items-center gap-2 min-w-0 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="فتح القائمة الجانبية"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  مدار
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {VIEW_TITLES[activeView]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
              <button
                type="button"
                onClick={() =>
                  handleOpenPowerModal(state.wifi.enabled ? 'shutdown' : 'power_on')
                }
                aria-label="طاقة الجهاز — إيقاف أو إعادة تشغيل النظام"
                title={
                  state.wifi.enabled
                    ? 'إيقاف أو إعادة تشغيل جهاز الواي فاي بالكامل'
                    : 'تشغيل جهاز الواي فاي بالكامل'
                }
                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  state.wifi.enabled
                    ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span className="hidden md:inline">
                  {state.wifi.enabled ? 'طاقة الجهاز' : 'تشغيل الجهاز'}
                </span>
              </button>

              <PWAInstallButton />

              <button
                type="button"
                onClick={() => {
                  const nextSound = state.security.alertSoundEnabled === false;
                  handleUpdateSecurity({ alertSoundEnabled: nextSound });
                  if (nextSound) playSecurityAlertSound('info');
                }}
                aria-label={
                  state.security.alertSoundEnabled === false
                    ? 'تفعيل صوت تنبيهات الأجهزة الجديدة'
                    : 'كتم صوت تنبيهات الأجهزة الجديدة'
                }
                title={
                  state.security.alertSoundEnabled === false
                    ? 'صوت التنبيهات مكتوم'
                    : 'صوت التنبيهات مفعل'
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {state.security.alertSoundEnabled === false ? (
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label={
                  theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                    <span className="hidden lg:inline">الوضع الفاتح</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-slate-600" />
                    <span className="hidden lg:inline">الوضع الداكن</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAuditModalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <FileText className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                <span>التقرير الشامل</span>
              </button>

              <button
                type="button"
                onClick={handleSimulateIncomingDevice}
                aria-label="اختبار تنبيه جهاز جديد"
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 sm:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <BellRing className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                <span className="hidden sm:inline">اختبار تنبيه جهاز جديد</span>
              </button>
            </div>
          </header>

          <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            <WanOutageAlertBar
              latestSample={pingSamples[pingSamples.length - 1] ?? null}
              gatewayIp={state.gatewayIp}
              wanIp={state.wanIp}
              checking={pingChecking}
              simulatedOutage={simulatedWanOutage}
              onRetryNow={() => void executeGatewayProbe()}
              onRestoreSimulatedWan={handleRestoreSimulatedWan}
              onRestartRouter={handleRestartRouter}
            />

            <InstantAlertBanner
              notification={notification}
              onDismiss={() => setNotification(null)}
              onApproveRequest={(id) => handleResolvePending(id, 'allow')}
              onBlockRequest={(id) => handleResolvePending(id, 'block')}
            />

            {activeView === 'overview' && (
              <OverviewView
                state={state}
                summary={summary}
                scheduleEval={scheduleEval}
                exemptOnlineCount={exemptOnlineCount}
                isSettingsLocked={isSettingsLocked}
                onNavigate={setActiveView}
                onToggleWifiPower={handleToggleWifiPower}
                onToggleHideNetwork={handleToggleHideNetwork}
                onRestartRouter={handleRestartRouter}
                onShutdownRouter={handleShutdownRouter}
                onPowerOnRouter={handlePowerOnRouter}
                onSimulateIncomingDevice={handleSimulateIncomingDevice}
                onResolvePending={handleResolvePending}
                restarting={restarting}
                pingSamples={pingSamples}
                autoPingEnabled={autoPingEnabled}
                secondsUntilNextPing={secondsUntilNextPing}
                pingChecking={pingChecking}
                simulatedWanOutage={simulatedWanOutage}
                onToggleAutoPing={() => setAutoPingEnabled((prev) => !prev)}
                onCheckGatewayNow={() => void executeGatewayProbe()}
                onToggleSimulateWanOutage={handleToggleSimulateWanOutage}
              />
            )}

            {activeView === 'wifi' && (
              <WifiSettingsView
                wifi={state.wifi}
                gatewayIp={state.gatewayIp}
                isLocked={isSettingsLocked}
                failedAttempts={pinLockState.failedAttempts}
                remainingLockSeconds={remainingLockSeconds}
                antiTamperEnabled={state.security.antiTamperLockEnabled}
                onUnlockWithPin={handleUnlockWithPin}
                onLockNow={handleLockNow}
                onSaveWifi={handleSaveWifi}
              />
            )}

            {activeView === 'radar' && (
              <SignalRadarView
                wifi={state.wifi}
                routerModel={state.routerModel}
                theme={theme}
              />
            )}

            {activeView === 'schedule' && (
              <ScheduleView
                schedules={state.schedules}
                devices={state.devices}
                deviceRuntimeMap={deviceRuntimeMap}
                isLocked={isSettingsLocked}
                failedAttempts={pinLockState.failedAttempts}
                remainingLockSeconds={remainingLockSeconds}
                onUnlockWithPin={handleUnlockWithPin}
                manualOverride={state.scheduleManualOverride}
                simulatedDay={simulatedDay}
                simulatedTime={simulatedTime}
                currentDayKey={currentDayKey}
                currentMinutesOfDay={currentMinutesOfDay}
                onAddSchedule={handleAddSchedule}
                onToggleSchedule={handleToggleSchedule}
                onToggleScheduleExemption={handleToggleScheduleExemption}
                onDeleteSchedule={handleDeleteSchedule}
                onToggleManualOverride={handleToggleScheduleOverride}
                onToggleDeviceExempt={(id) =>
                  handleDeviceAction({ type: 'toggleSleepExempt', id })
                }
                onChangeSimulatedClock={(day, time) => {
                  setSimulatedDay(day);
                  setSimulatedTime(time);
                }}
                onNavigateDevices={() => setActiveView('devices')}
              />
            )}

            {activeView === 'devices' && (
              <DevicesView
                devices={state.devices}
                deviceRuntimeMap={deviceRuntimeMap}
                wifiEnabled={effectiveWifiOn}
                isLocked={isSettingsLocked}
                failedAttempts={pinLockState.failedAttempts}
                remainingLockSeconds={remainingLockSeconds}
                onUnlockWithPin={handleUnlockWithPin}
                onDeviceAction={handleDeviceAction}
                onScanNetwork={handleScanNetwork}
                scanning={scanning}
              />
            )}

            {activeView === 'usage' && (
              <DataUsageView
                devices={state.devices}
                wifi={state.wifi}
                theme={theme}
                isLocked={isSettingsLocked}
                onDeviceAction={handleDeviceAction}
                onApplyChannel={handleApplyWirelessChannel}
                onOpenAuditReport={() => setAuditModalOpen(true)}
              />
            )}

            {activeView === 'speed' && (
              <SpeedTestView
                wifi={{ ...state.wifi, enabled: effectiveWifiOn }}
                activeLoadMbps={summary.activeDownloadMbps}
                history={state.speedHistory}
                onRecordResult={handleRecordSpeed}
                onClearHistory={handleClearSpeedHistory}
              />
            )}

            {activeView === 'security' && (
              <SecurityView
                state={state}
                isLocked={isSettingsLocked}
                failedAttempts={pinLockState.failedAttempts}
                remainingLockSeconds={remainingLockSeconds}
                onUnlockWithPin={handleUnlockWithPin}
                onLockNow={handleLockNow}
                onUpdateSecurity={handleUpdateSecurity}
                onResolvePending={handleResolvePending}
                onSimulateIncomingDevice={handleSimulateIncomingDevice}
                onApplyMaxHardening={handleApplyMaxHardening}
                onLogCyberSimulation={handleLogCyberSimulation}
                onLogMacSpoofingTest={handleLogMacSpoofingTest}
                onSendTestEmergencyAlert={handleSendTestEmergencyAlert}
                onClearEmergencyLog={handleClearEmergencyLog}
                onInstallFirmwareUpdate={handleInstallFirmwareUpdate}
                onBackupExported={handleBackupExported}
                onRestoreBackup={handleRestoreBackup}
                onOpenAuditReport={() => setAuditModalOpen(true)}
              />
            )}

            {activeView === 'smart-search' && (
              <SmartSearchView state={state} onNavigate={setActiveView} />
            )}
          </main>
        </div>
      </div>

      <AuditReportModal
        open={auditModalOpen}
        state={state}
        onClose={() => setAuditModalOpen(false)}
      />
      <RouterRestartModal
        open={restartModalOpen}
        action={powerAction}
        phase={restartPhase}
        activeStepIndex={restartStepIndex}
        lastRestartAt={state.lastRestartAt}
        connectedCount={summary.connectedCount}
        state={state}
        onChangeAction={setPowerAction}
        onConfirm={handleConfirmPowerAction}
        onClose={handleCloseRestartModal}
      />
      <OfflineIndicator />
    </div>
  );
}
