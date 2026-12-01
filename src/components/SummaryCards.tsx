import { Activity, AlertTriangle, ArrowDownRight, CalendarClock, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card } from './ui/Card';
import type { InventorySummary, SemanticColor, SupportedCurrency, SupportedLanguage } from '../types';
import type { CarePeriodSummary } from '../utils/careCalculations';
import { formatCurrency } from '../utils/format';

interface SummaryCardsProps {
  summary: InventorySummary;
  careSummary?: CarePeriodSummary;
  expiryWarningDays: number;
  language: SupportedLanguage;
  currency: SupportedCurrency;
  onSelectLowStock?: () => void;
  onSelectExpiringSoon?: () => void;
  onSelectCareSchedule?: () => void;
}

export function SummaryCards({
  summary,
  careSummary,
  expiryWarningDays,
  language,
  currency,
  onSelectLowStock,
  onSelectExpiringSoon,
  onSelectCareSchedule,
}: SummaryCardsProps) {
  const { t } = useTranslation();

  const heroColor: SemanticColor =
    summary.outOfStockCount > 0 || summary.expiredBatchCount > 0
      ? 'rose'
      : summary.lowStockCount > 0 || summary.expiringSoonCount > 0
        ? 'amber'
        : 'emerald';

  const healthTextColor =
    heroColor === 'rose'
      ? 'text-rose-400'
      : heroColor === 'amber'
        ? 'text-amber-400'
        : 'text-emerald-400';

  return (
    <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
      {/* Hero Card with subtle semantic gradient glow */}
      <Card heroColor={heroColor} className="lg:col-span-5 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-300/90">
              {t('summary.stockHealth')}
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className={`text-3xl sm:text-4xl font-bold tabular-nums ${healthTextColor}`}>
                {summary.healthScore}%
              </span>
              <span className="text-xs text-slate-300">
                {summary.activeAlertsCount > 0
                  ? t('summary.activeAlerts', { count: summary.activeAlertsCount })
                  : t('summary.allHealthy')}
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/50 p-2.5 border border-white/10">
            <Activity className={`h-5 w-5 ${healthTextColor}`} />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
          <span className="text-slate-300">{t('summary.stockValue')}</span>
          <span className="font-semibold text-slate-100 tabular-nums text-sm">
            {formatCurrency(summary.totalStockValue, language, currency)}
          </span>
        </div>
      </Card>

      {/* Secondary Neutral Metric Cards */}
      <div className="grid grid-cols-2 gap-3 lg:col-span-7 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        <Card
          padding="sm"
          onClick={onSelectCareSchedule}
          className={`flex flex-col justify-between ${onSelectCareSchedule ? 'cursor-pointer hover:border-slate-600 transition-colors' : ''}`}
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium truncate">{t('summary.appointmentsPeriod')}</span>
            <CalendarClock className="h-4 w-4 shrink-0 text-sky-400" />
          </div>
          <div className="mt-2.5">
            <p className="text-xl sm:text-2xl font-bold text-slate-100 tabular-nums">
              {careSummary?.total ?? 0}
            </p>
            {careSummary && (
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums truncate">
                {careSummary.inProgress > 0
                  ? t('summary.inProgressNow', { count: careSummary.inProgress })
                  : t('summary.completedOf', {
                      completed: careSummary.completed,
                      total: careSummary.total,
                    })}
              </p>
            )}
          </div>
        </Card>

        <Card
          padding="sm"
          onClick={onSelectLowStock}
          className={`flex flex-col justify-between ${onSelectLowStock ? 'cursor-pointer hover:border-slate-600 transition-colors' : ''}`}
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium truncate">{t('summary.lowStock')}</span>
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          </div>
          <p className="mt-3 text-xl sm:text-2xl font-bold text-rose-400 tabular-nums">
            {summary.lowStockCount + summary.outOfStockCount}
          </p>
        </Card>

        <Card
          padding="sm"
          onClick={onSelectExpiringSoon}
          className={`flex flex-col justify-between ${onSelectExpiringSoon ? 'cursor-pointer hover:border-slate-600 transition-colors' : ''}`}
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium truncate">
              {t('summary.expiringSoon', { days: expiryWarningDays })}
            </span>
            <Clock className="h-4 w-4 shrink-0 text-amber-400" />
          </div>
          <p className="mt-3 text-xl sm:text-2xl font-bold text-amber-400 tabular-nums">
            {summary.expiringSoonCount + summary.expiredBatchCount}
          </p>
        </Card>

        <Card padding="sm" className="flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium truncate">{t('summary.monthlyOutflows')}</span>
            <ArrowDownRight className="h-4 w-4 shrink-0 text-purple-400" />
          </div>
          <p className="mt-3 text-base sm:text-lg font-bold text-slate-100 tabular-nums truncate">
            {formatCurrency(summary.monthlyOutflowValue, language, currency)}
          </p>
        </Card>
      </div>
    </div>
  );
}
