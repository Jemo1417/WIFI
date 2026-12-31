import React from 'react';
import {
  Activity,
  BarChart3,
  Check,
  Clock,
  Cloud,
  Gauge,
  Laptop,
  Lock,
  LogOut,
  Radar,
  Save,
  ShieldCheck,
  Sparkles,
  Wifi,
  X,
} from 'lucide-react';
import { ActiveView, WifiConfig } from '../types/network';

interface SidebarNavProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  wifi: WifiConfig;
  isPausedBySchedule: boolean;
  exemptOnlineCount: number;
  activeSchedulesCount: number;
  connectedCount: number;
  pendingCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  cloudUserEmail: string | null;
  cloudSyncing: boolean;
  lastSavedAt: string | null;
  onSaveSettingsNow: () => void;
  onSignInCloud: () => void;
  onSignOutCloud: () => void;
}

const NAV_ITEMS: {
  id: ActiveView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'نظرة عامة', icon: Activity },
  { id: 'wifi', label: 'إعدادات الواي فاي', icon: Wifi },
  { id: 'radar', label: 'رادار الإشارة', icon: Radar },
  { id: 'schedule', label: 'جدولة الواي فاي', icon: Clock },
  { id: 'devices', label: 'الأجهزة المتصلة', icon: Laptop },
  { id: 'usage', label: 'استهلاك البيانات', icon: BarChart3 },
  { id: 'speed', label: 'اختبار السرعة', icon: Gauge },
  { id: 'security', label: 'الحماية والأمان', icon: ShieldCheck },
  { id: 'smart-search', label: 'البحث الذكي', icon: Sparkles },
];

export function SidebarNav({
  activeView,
  onSelectView,
  wifi,
  isPausedBySchedule,
  exemptOnlineCount,
  activeSchedulesCount,
  connectedCount,
  pendingCount,
  mobileOpen,
  onCloseMobile,
  cloudUserEmail,
  cloudSyncing,
  lastSavedAt,
  onSaveSettingsNow,
  onSignInCloud,
  onSignOutCloud,
}: SidebarNavProps) {
  const handleNavClick = (view: ActiveView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="text-right text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded"
        >
          مدار
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="إغلاق القائمة الجانبية"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="القائمة الرئيسية" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          const count =
            item.id === 'devices'
              ? connectedCount
              : item.id === 'security' && pendingCount > 0
              ? pendingCount
              : item.id === 'schedule' && activeSchedulesCount > 0
              ? activeSchedulesCount
              : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                isActive
                  ? 'bg-blue-700 text-white dark:bg-blue-600'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {count !== null && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive
                      ? 'text-blue-100'
                      : item.id === 'security'
                      ? 'font-semibold text-amber-700 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">الشبكة النشطة</span>
          <span
            className={`font-medium ${
              !wifi.enabled
                ? 'text-red-700 dark:text-red-400'
                : isPausedBySchedule
                ? 'text-amber-700 dark:text-amber-400'
                : wifi.hidden
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {!wifi.enabled
              ? 'متوقفة'
              : isPausedBySchedule
              ? exemptOnlineCount > 0
                ? 'وضع النوم (موثوقة فقط)'
                : 'إيقاف مجدول'
              : wifi.hidden
              ? 'مخفية'
              : 'ظاهرة'}
          </span>
        </div>
        <p
          className="mt-1 truncate font-mono text-sm font-medium text-slate-900 dark:text-slate-100 ltr-inline text-right"
          title={wifi.ssid}
        >
          {wifi.ssid}
        </p>
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>محمية من المسح</span>
            </span>
            {lastSavedAt && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500 ltr-inline dark:text-slate-400">
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {lastSavedAt}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onSaveSettingsNow}
            disabled={cloudSyncing}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{cloudSyncing ? 'جارٍ الحفظ السحابي...' : 'حفظ الإعدادات الآن'}</span>
          </button>

          {cloudUserEmail ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                  <Cloud className="h-3.5 w-3.5 shrink-0" />
                  <span>مزامنة سحابية نشطة</span>
                </span>
                <button
                  type="button"
                  onClick={onSignOutCloud}
                  aria-label="تسجيل الخروج من المزامنة السحابية"
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <LogOut className="h-3 w-3" />
                  <span>خروج</span>
                </button>
              </div>
              <p
                className="mt-0.5 truncate font-mono text-[10px] text-slate-500 ltr-inline text-right dark:text-slate-400"
                title={cloudUserEmail}
              >
                {cloudUserEmail}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignInCloud}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Cloud className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
              <span>حفظ سحابي دائم عبر Google</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:right-0 lg:z-30 lg:block lg:w-64 lg:border-l lg:border-slate-200 dark:lg:border-slate-800">
        {navContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="قائمة التنقل"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[82vw] border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
