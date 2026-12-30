import { NetworkState } from '../types/network';
import { evaluatePasswordStrength } from './networkLogic';

export interface CyberAttackVectorResult {
  id: string;
  name: string;
  technique: string;
  blocked: boolean;
  defenseSummary: string;
  remediation: string;
}

export interface CyberSimulationReport {
  blockedCount: number;
  totalCount: number;
  immunityPercent: number;
  verdict: 'impenetrable' | 'strong' | 'vulnerable';
  verdictTitle: string;
  results: CyberAttackVectorResult[];
}

export function runCyberAttackSimulation(state: NetworkState): CyberSimulationReport {
  const { wifi, security, gatewayIp } = state;
  const passScore = wifi.security === 'OPEN' ? 0 : evaluatePasswordStrength(wifi.password).score;

  const deauthBlocked = wifi.security === 'WPA3-Personal' && Boolean(security.pmfRequired);
  const wpsCrackBlocked =
    security.wpsDisabled &&
    passScore >= 3 &&
    (wifi.security === 'WPA3-Personal' || wifi.security === 'WPA2/WPA3-Mixed');
  const adminTakeoverBlocked =
    security.remoteAdminDisabled !== false && security.antiTamperLockEnabled;
  const rogueClientBlocked =
    wifi.hidden &&
    (security.accessPolicy === 'strict_block' || security.accessPolicy === 'require_approval');
  const mitmArpBlocked =
    Boolean(security.clientIsolationEnabled) && security.dnsProtectionEnabled !== false;
  const gatewayUpnpBlocked =
    security.upnpDisabled !== false && gatewayIp.trim() !== '192.168.1.1';

  const results: CyberAttackVectorResult[] = [
    {
      id: 'atk-deauth-eviltwin',
      name: 'هجوم قطع الاتصال والتوأم الشرير',
      technique: 'Deauthentication Flood / Evil Twin AP',
      blocked: deauthBlocked,
      defenseSummary: 'مصدود بواسطة WPA3-Personal + حماية إطارات الإدارة 802.11w PMF.',
      remediation: 'فعّل تشفير WPA3-Personal وحماية إطارات الإدارة (802.11w PMF).',
    },
    {
      id: 'atk-wps-handshake',
      name: 'كسر كلمة المرور وهجوم WPS',
      technique: 'WPS Pixie-Dust / Offline Handshake Crack',
      blocked: wpsCrackBlocked,
      defenseSummary: 'مصدود بواسطة تعطيل WPS وكلمة مرور قوية مع تشفير حديث.',
      remediation: 'عطّل ثغرة WPS واستخدم كلمة مرور معقدة وتشفير WPA3.',
    },
    {
      id: 'atk-admin-bruteforce',
      name: 'اختراق لوحة التحكم وتخمين رمز PIN',
      technique: 'WAN Admin Exploit / PIN Brute-Force',
      blocked: adminTakeoverBlocked,
      defenseSummary:
        'مصدود بإغلاق الإدارة عن بُعد (WAN) وقفل رمز PIN ذي التجميد التلقائي بعد 3 محاولات.',
      remediation: 'أغلق التحكم عن بُعد وفعّل قفل رمز PIN (3 محاولات).',
    },
    {
      id: 'atk-rogue-mac',
      name: 'تسلل جهاز غريب ومسح الشبكة',
      technique: 'Stealth SSID Recon / Rogue Client Join',
      blocked: rogueClientBlocked,
      defenseSummary: 'مصدود بإخفاء اسم الشبكة (Hide SSID) وسياسة حارس الأجهزة الصارمة.',
      remediation: 'أخفِ اسم الشبكة وفعّل الحظر الصارم (القائمة البيضاء فقط).',
    },
    {
      id: 'atk-arp-mitm-dns',
      name: 'التجسس الداخلي وتسميم DNS',
      technique: 'ARP Spoofing / MITM / DNS Hijacking',
      blocked: mitmArpBlocked,
      defenseSummary: 'مصدود بواسطة عزل الأجهزة (AP Client Isolation) وDNS المشفر (DoH).',
      remediation: 'فعّل عزل الأجهزة المتصلة وحماية DNS المشفر (DoH/DoT).',
    },
    {
      id: 'atk-upnp-gateway',
      name: 'استغلال البوابة الافتراضية وثغرة UPnP',
      technique: 'Default Gateway Scan / UPnP Port Backdoor',
      blocked: gatewayUpnpBlocked,
      defenseSummary: `مصدود بتعطيل UPnP وتغيير عنوان البوابة الافتراضي إلى ${gatewayIp}.`,
      remediation: 'عطّل منفذ UPnP وغيّر عنوان البوابة من 192.168.1.1 إلى نطاق مخصص.',
    },
  ];

  const blockedCount = results.filter((r) => r.blocked).length;
  const totalCount = results.length;
  const immunityPercent = Math.round((blockedCount / totalCount) * 100);

  const verdict: CyberSimulationReport['verdict'] =
    blockedCount === totalCount
      ? 'impenetrable'
      : blockedCount >= 4
      ? 'strong'
      : 'vulnerable';

  const verdictTitle =
    verdict === 'impenetrable'
      ? 'حصن سيبراني غير قابل للاختراق — فوز كامل بالتحدي'
      : verdict === 'strong'
      ? 'دفاع قوي لكن توجد ثغرات محدودة يمكن إغلاقها'
      : 'الشبكة معرضة للاختراق — فعّل الحصن السيبراني الأقصى فوراً';

  return {
    blockedCount,
    totalCount,
    immunityPercent,
    verdict,
    verdictTitle,
    results,
  };
}
