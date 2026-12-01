import { BarChart3, Boxes, CalendarClock, Home, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DashboardTab } from '../types';

interface MobileNavProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  canViewAnalytics?: boolean;
}

const NAV_ITEMS: Array<{ id: DashboardTab; icon: typeof Home; labelKey: string }> = [
  { id: 'home', icon: Home, labelKey: 'nav.home' },
  { id: 'care', icon: CalendarClock, labelKey: 'nav.care' },
  { id: 'inventory', icon: Boxes, labelKey: 'nav.inventory' },
  { id: 'insights', icon: BarChart3, labelKey: 'nav.insights' },
  { id: 'settings', icon: Settings, labelKey: 'nav.settings' },
];

export function MobileNav({
  activeTab,
  onSelectTab,
  canViewAnalytics = true,
}: MobileNavProps) {
  const { t } = useTranslation();
  const visibleItems = NAV_ITEMS.filter((item) => item.id !== 'insights' || canViewAnalytics);

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-700/80 bg-slate-900/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div
        className={`mx-auto grid max-w-md ${visibleItems.length === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}
      >
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{t(item.labelKey)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
