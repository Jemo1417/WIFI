import { ConnectedDevice, NetworkState } from '../types/network';
import { evaluatePasswordStrength } from './networkLogic';

export type MacSpoofingTechnique =
  | 'clone_trusted_mac'
  | 'deauth_then_spoof'
  | 'arp_mac_impersonation';

export interface MacSpoofingPhase {
  step: number;
  title: string;
  detail: string;
  status: 'blocked' | 'detected' | 'passed';
}

export interface MacSpoofingLayerCheck {
  id: string;
  label: string;
  held: boolean;
  explanation: string;
  remediation: string;
}

export interface MacSpoofingTestReport {
  technique: MacSpoofingTechnique;
  techniqueTitle: string;
  targetMac: string;
  targetDeviceName: string;
  verdict: 'blocked' | 'detected_partial' | 'bypassed';
  verdictTitle: string;
  verdictDetail: string;
  resiliencePercent: number;
  heldCount: number;
  totalLayers: number;
  phases: MacSpoofingPhase[];
  layers: MacSpoofingLayerCheck[];
  recommendations: string[];
}

export const MAC_SPOOFING_TECHNIQUES: {
  id: MacSpoofingTechnique;
  title: string;
  subtitle: string;
  technicalTag: string;
}[] = [
  {
    id: 'clone_trusted_mac',
    title: 'استنساخ عنوان MAC لجهاز موثوق',
    subtitle: 'ينسخ المهاجم عنوان MAC لجهاز مسموح به لتجاوز القائمة البيضاء (MAC Whitelist).',
    technicalTag: 'MAC Cloning / Whitelist Bypass',
  },
  {
    id: 'deauth_then_spoof',
    title: 'فصل الجهاز الأصلي ثم انتحال هويته',
    subtitle: 'يُرسل المهاجم إطارات فصل (Deauth) لطرد جهازك ثم يتصل فوراً بنفس عنوان MAC.',
    technicalTag: 'Deauth Flood + MAC Hijack',
  },
  {
    id: 'arp_mac_impersonation',
    title: 'انتحال MAC/ARP والتنصت الداخلي',
    subtitle: 'يُزور المهاجم ربط عنوان MAC مع الـ IP لاعتراض بيانات الشبكة المحلية (MITM).',
    technicalTag: 'ARP/MAC Poisoning / Session Impersonation',
  },
];

export function validateMacAddress(mac: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = mac.trim().toUpperCase().replace(/-/g, ':');
  if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'صيغة عنوان MAC غير صالحة (المتوقع مثل: A4:83:E7:2B:91:40).',
    };
  }
  return { valid: true, normalized };
}

export function runMacSpoofingTest(
  state: NetworkState,
  options: {
    technique: MacSpoofingTechnique;
    targetDevice?: ConnectedDevice;
    customMac?: string;
  }
): MacSpoofingTestReport {
  const { wifi, security, devices } = state;
  const techniqueMeta =
    MAC_SPOOFING_TECHNIQUES.find((t) => t.id === options.technique) ??
    MAC_SPOOFING_TECHNIQUES[0];

  const rawMac = options.targetDevice?.mac ?? options.customMac ?? 'A4:83:E7:2B:91:40';
  const normalizedMac = validateMacAddress(rawMac).normalized;
  const matchedDevice =
    options.targetDevice ??
    devices.find((d) => d.mac.toUpperCase() === normalizedMac);

  const targetDeviceName = matchedDevice
    ? matchedDevice.name
    : 'عنوان MAC مخصص (غير مسجل)';

  const isKnownTrusted = Boolean(matchedDevice && matchedDevice.status === 'connected');
  const passScore = wifi.security === 'OPEN' ? 0 : evaluatePasswordStrength(wifi.password).score;

  // 5 concrete defense layers evaluated against MAC Spoofing
  const wpa3SaeHeld = wifi.security === 'WPA3-Personal' && passScore >= 3;
  const pmfHeld = Boolean(security.pmfRequired) && wifi.security === 'WPA3-Personal';
  const duplicateMacGuardHeld =
    (security.accessPolicy === 'strict_block' || security.accessPolicy === 'require_approval') &&
    security.instantNotifications &&
    security.antiTamperLockEnabled;
  const arpIsolationHeld =
    Boolean(security.clientIsolationEnabled) && security.dnsProtectionEnabled !== false;
  const stealthWhitelistHeld = wifi.hidden && security.macWhitelistEnabled;

  const layers: MacSpoofingLayerCheck[] = [
    {
      id: 'layer-wpa3-sae',
      label: 'مصادقة WPA3-SAE وتشفير الجلسة الديناميكي',
      held: wpa3SaeHeld,
      explanation: wpa3SaeHeld
        ? 'انتحال عنوان MAC وحده لا يكفي؛ مصادقة SAE تمنع كسر المفتاح دون اتصال أو إعادة استخدام المصافحة.'
        : 'التشفير الحالي لا يفرض WPA3-Personal مع كلمة مرور قوية، مما يرفع خطر استغلال المصافحة مع انتحال MAC.',
      remediation: 'ارفع التشفير إلى WPA3-Personal مع كلمة مرور معقدة (12+ حرفاً).',
    },
    {
      id: 'layer-pmf-80211w',
      label: 'حماية إطارات الإدارة (802.11w PMF)',
      held: pmfHeld,
      explanation: pmfHeld
        ? 'فشل المهاجم في إرسال إطارات Deauth لفصل الجهاز الأصلي وانتحال عنوانه.'
        : 'بدون 802.11w PMF يمكن للمهاجم طرد الجهاز الموثوق مؤقتاً ثم الاتصال بنفس عنوان MAC.',
      remediation: 'فعّل حماية إطارات الإدارة 802.11w PMF الإلزامية من دروع الحماية.',
    },
    {
      id: 'layer-duplicate-guard',
      label: 'كشف تضارب MAC المتزامن وقفل مكافحة العبث',
      held: duplicateMacGuardHeld,
      explanation: duplicateMacGuardHeld
        ? 'رصد النظام محاولة اتصال متزامنة بنفس العنوان وقيّد التعديلات بقفل PIN والتنبيهات الفورية.'
        : 'يلزم تفعيل حارس الأجهزة الجديدة مع التنبيهات الفورية وقفل PIN لكشف التضارب ومنع التلاعب.',
      remediation: 'فعّل سياسة حارس الأجهزة الصارمة والتنبيهات الفورية وقفل رمز PIN.',
    },
    {
      id: 'layer-arp-isolation',
      label: 'عزل الأجهزة المتصلة وحماية ARP/DNS',
      held: arpIsolationHeld,
      explanation: arpIsolationHeld
        ? 'تم حجب حزم ARP المزورة وعزل حركة المرور بين الأجهزة لمنع انتحال الهوية الداخلي.'
        : 'عزل الأجهزة (AP Client Isolation) معطّل، ما يسمح بحزم ARP مزورة للتنصت على الأجهزة الأخرى.',
      remediation: 'فعّل «عزل الأجهزة ومنع التنصت الداخلي (AP Isolation & ARP Guard)» وDNS المشفر.',
    },
    {
      id: 'layer-stealth-whitelist',
      label: 'إخفاء الشبكة والقائمة البيضاء الصارمة',
      held: stealthWhitelistHeld,
      explanation: stealthWhitelistHeld
        ? 'الشبكة مخفية والقائمة البيضاء مفعّلة، مما يصعّب استطلاع عناوين الأجهزة ويرفض أي MAC عشوائي.'
        : 'الشبكة ظاهرة أو القائمة البيضاء غير مفعّلة، ما يسهل جمع بيانات الأجهزة المتصلة أو دخول MAC جديد.',
      remediation: 'أخفِ اسم الشبكة (Hide SSID) وفعّل القائمة البيضاء الصارمة (MAC Whitelist).',
    },
  ];

  // Determine critical layer(s) for the specific attack technique
  const criticalHeld =
    options.technique === 'deauth_then_spoof'
      ? pmfHeld && wpa3SaeHeld
      : options.technique === 'arp_mac_impersonation'
      ? arpIsolationHeld && duplicateMacGuardHeld
      : wpa3SaeHeld && duplicateMacGuardHeld && (isKnownTrusted ? pmfHeld || arpIsolationHeld : stealthWhitelistHeld);

  const heldCount = layers.filter((l) => l.held).length;
  const totalLayers = layers.length;
  const resiliencePercent = Math.round((heldCount / totalLayers) * 100);

  const verdict: MacSpoofingTestReport['verdict'] =
    heldCount === totalLayers
      ? 'blocked'
      : criticalHeld && heldCount >= 3
      ? 'detected_partial'
      : 'bypassed';

  const verdictTitle =
    verdict === 'blocked'
      ? 'تم إحباط هجوم انتحال MAC بالكامل — صمود تام'
      : verdict === 'detected_partial'
      ? 'تم صد الجزء الأساسي لكن توجد ثغرات قابلة للاستغلال'
      : 'تحذير حرج: نجحت محاولة انتحال عنوان MAC في تجاوز الحماية';

  const verdictDetail =
    verdict === 'blocked'
      ? `فشلت محاولة انتحال العنوان ${normalizedMac} (${targetDeviceName}) أمام جميع طبقات الحماية الخمس وتم رصدها فوراً.`
      : verdict === 'detected_partial'
      ? `تصدت الشبكة لـ ${heldCount} من أصل ${totalLayers} طبقات ضد انتحال ${normalizedMac}؛ أغلق الثغرات المتبقية للوصول لصمود 100%.`
      : `تمكن المهاجم عبر تقنية «${techniqueMeta.title}» من استغلال غياب الطبقات الحرجة لانتحال ${normalizedMac}. فعّل الحصن السيبراني فوراً.`;

  // 4-phase attack timeline
  const phase1Blocked = stealthWhitelistHeld;
  const phase2Blocked = options.technique === 'deauth_then_spoof' ? pmfHeld : wpa3SaeHeld;
  const phase3Blocked =
    options.technique === 'arp_mac_impersonation'
      ? arpIsolationHeld
      : wpa3SaeHeld && duplicateMacGuardHeld;

  const phases: MacSpoofingPhase[] = [
    {
      step: 1,
      title: 'الاستطلاع وتحديد عنوان MAC المستهدف',
      detail: phase1Blocked
        ? `الشبكة مخفية ومقيدة بالقائمة البيضاء مما صعّب رصد ${normalizedMac} وحدّ من التسريب.`
        : `التقط المهاجم عنوان MAC المستهدف (${normalizedMac}) من حزم البث المجاورة.`,
      status: phase1Blocked ? 'detected' : 'passed',
    },
    {
      step: 2,
      title:
        options.technique === 'deauth_then_spoof'
          ? 'إرسال حزم فصل الاتصال (Deauth) لطرد الجهاز الأصلي'
          : 'تغيير عنوان بطاقة الشبكة إلى العنوان المنتحل',
      detail:
        options.technique === 'deauth_then_spoof'
          ? pmfHeld
            ? 'أحبطت حماية 802.11w PMF إطارات الفصل المزورة وبقي الجهاز الأصلي متصلاً.'
            : 'نجح إرسال إطارات Deauth وفُصل الجهاز الأصلي مؤقتاً لتمهيد الانتحال.'
          : wpa3SaeHeld
          ? 'تم ضبط العنوان المنتحل لكن مصادقة WPA3-SAE رفضت الدخول دون سر الجلسة.'
          : 'تم ضبط العنوان المنتحل وتجاوز فلتر MAC البسيط لغياب التحقق التشفيري الصارم.',
      status: phase2Blocked ? 'blocked' : 'passed',
    },
    {
      step: 3,
      title:
        options.technique === 'arp_mac_impersonation'
          ? 'حقن حزم ARP مزورة لاعتراض حركة الشبكة'
          : 'محاولة تجاوز بوابة المصادقة والحصول على IP',
      detail:
        options.technique === 'arp_mac_impersonation'
          ? arpIsolationHeld
            ? 'منع عزل الأجهزة وحماية ARP مرور أي حزم مزورة بين الأجهزة المتصلة.'
            : 'مرّت حزم ARP المزورة داخل الشبكة المحلية لعدم تفعيل عزل الأجهزة.'
          : phase3Blocked
          ? 'رفض الراوتر الجلسة المزدوجة وأغلق المصادقة فوراً أمام العنوان المنتحل.'
          : 'تمكّن العنوان المنتحل من الاقتراب من طبقة الشبكة المحلية دون صد كامل.',
      status: phase3Blocked ? 'blocked' : 'passed',
    },
    {
      step: 4,
      title: 'قرار منظومة الدفاع والتنبيه',
      detail:
        verdict === 'blocked'
          ? 'إحباط تام للانتحال + تسجيل الحادثة في السجل الأمني وتفعيل إنذار الطوارئ.'
          : verdict === 'detected_partial'
          ? 'رصد جزئي للانتحال مع توصية فورية بتفعيل جميع دروع الحصن السيبراني.'
          : 'فشل الصد الكامل — يُنصح بتفعيل «الحصن السيبراني الأقصى» فوراً لإغلاق الثغرة.',
      status: verdict === 'blocked' ? 'blocked' : verdict === 'detected_partial' ? 'detected' : 'passed',
    },
  ];

  const recommendations = layers.filter((l) => !l.held).map((l) => l.remediation);

  return {
    technique: options.technique,
    techniqueTitle: techniqueMeta.title,
    targetMac: normalizedMac,
    targetDeviceName,
    verdict,
    verdictTitle,
    verdictDetail,
    resiliencePercent,
    heldCount,
    totalLayers,
    phases,
    layers,
    recommendations,
  };
}
