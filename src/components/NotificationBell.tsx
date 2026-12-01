import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { InventoryAlert, SupportedLanguage } from '../types';
import { formatShortDate } from '../utils/format';

interface NotificationBellProps {
  alerts: InventoryAlert[];
  language: SupportedLanguage;
  onSelectAlert?: (itemId: string) => void;
}

export function NotificationBell({
  alerts,
  language,
  onSelectAlert,
}: NotificationBellProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const criticalCount = alerts.filter((a) => a.severity === 'critical').length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={t('notifications.title')}
        aria-expanded={isOpen}
        className="relative rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 transition-colors hover:bg-slate-700 hover:text-slate-100 cursor-pointer"
      >
        <Bell className="h-5 w-5" />
        {alerts.length > 0 && (
          <span
            className={`absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-slate-950 tabular-nums ${
              criticalCount > 0 ? 'bg-rose-400' : 'bg-amber-400'
            }`}
          >
            {alerts.length > 99 ? '99+' : alerts.length}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-40 mt-2 w-80 sm:w-96 overflow-hidden rounded-2xl border border-slate-700 bg-slate-800 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-700/80 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-100">{t('notifications.title')}</h3>
            <span className="text-xs text-slate-400 tabular-nums">{alerts.length}</span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-700/60">
            {alerts.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-400">
                {t('notifications.empty')}
              </p>
            ) : (
              alerts.map((alert) => {
                const isCritical = alert.severity === 'critical';
                let description = '';
                if (alert.kind === 'out_of_stock') {
                  description = t('notifications.outOfStock');
                } else if (alert.kind === 'low_stock') {
                  description = t('notifications.lowStock', {
                    current: alert.currentStock ?? 0,
                    min: alert.minStock ?? 0,
                    unit: alert.unit ?? '',
                  });
                } else if (alert.kind === 'expired_batch') {
                  description = t('notifications.expiredBatch', {
                    lot: alert.lotNumber ?? '',
                    date: alert.expirationDate
                      ? formatShortDate(alert.expirationDate, language)
                      : '',
                  });
                } else {
                  description = t('notifications.expiringBatch', {
                    lot: alert.lotNumber ?? '',
                    days: alert.daysUntilExpiration ?? 0,
                    date: alert.expirationDate
                      ? formatShortDate(alert.expirationDate, language)
                      : '',
                  });
                }

                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => {
                      onSelectAlert?.(alert.itemId);
                      setIsOpen(false);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-700/50 cursor-pointer"
                  >
                    <div
                      className={`mt-0.5 rounded-lg p-1.5 ${
                        isCritical
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {alert.kind === 'expired_batch' || alert.kind === 'expiring_batch' ? (
                        <Clock className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-100">
                        {alert.itemName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">{description}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
