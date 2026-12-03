import { useMemo } from 'react';
import { ClipboardList, Download, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, Card } from './ui';
import type {
  Category,
  InventoryItem,
  OperationExecution,
  StockMovement,
  SupportedCurrency,
  SupportedLanguage,
} from '../types';
import { exportInventoryToCSV, exportMovementsToPDF } from '../utils/exportData';
import { formatCurrency, formatQuantity } from '../utils/format';
import { calculateOperationStats } from '../utils/operationCalculations';

interface AnalyticsOverviewProps {
  items: InventoryItem[];
  categories: Category[];
  movements: StockMovement[];
  executions?: OperationExecution[];
  language: SupportedLanguage;
  currency: SupportedCurrency;
}

const CHART_COLORS = ['#38bdf8', '#34d399', '#a78bfa', '#fbbf24', '#fb7185', '#94a3b8'];

export function AnalyticsOverview({
  items,
  categories,
  movements,
  executions = [],
  language,
  currency,
}: AnalyticsOverviewProps) {
  const { t } = useTranslation();

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const operationRanking = useMemo(() => calculateOperationStats(executions), [executions]);

  const consumptionByCategory = useMemo(() => {
    const totals = new Map<string, number>();
    for (const movement of movements) {
      if (movement.type !== 'out' && movement.type !== 'expired') continue;
      const item = itemById.get(movement.item_id);
      const categoryName = item?.category_id
        ? (categoryById.get(item.category_id)?.name ?? 'Other')
        : 'Other';
      const value = movement.quantity * movement.unit_cost;
      totals.set(categoryName, (totals.get(categoryName) ?? 0) + value);
    }

    const entries = Array.from(totals.entries())
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value);

    const grandTotal = entries.reduce((sum, entry) => sum + entry.value, 0);

    return entries.map((entry, idx) => ({
      ...entry,
      color: CHART_COLORS[idx % CHART_COLORS.length],
      percentage: grandTotal > 0 ? Math.round((entry.value / grandTotal) * 100) : 0,
    }));
  }, [categoryById, itemById, movements]);

  const monthlyFlowData = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      const label = new Intl.DateTimeFormat(
        language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'pt-BR',
        { month: 'short' }
      ).format(date);
      return {
        year: date.getFullYear(),
        month: date.getMonth(),
        label,
        inflows: 0,
        outflows: 0,
      };
    });

    for (const movement of movements) {
      const date = new Date(movement.performed_at);
      const bucket = months.find(
        (m) => m.year === date.getFullYear() && m.month === date.getMonth()
      );
      if (!bucket) continue;
      if (movement.type === 'in') {
        bucket.inflows += movement.quantity;
      } else if (movement.type === 'out' || movement.type === 'expired') {
        bucket.outflows += movement.quantity;
      }
    }

    return months;
  }, [language, movements]);

  const topConsumedItems = useMemo(() => {
    const counts = new Map<string, { name: string; unit: string; qty: number; value: number }>();
    for (const movement of movements) {
      if (movement.type !== 'out' && movement.type !== 'expired') continue;
      const item = itemById.get(movement.item_id);
      if (!item) continue;
      const prev = counts.get(item.id) ?? { name: item.name, unit: item.unit, qty: 0, value: 0 };
      prev.qty += movement.quantity;
      prev.value += movement.quantity * movement.unit_cost;
      counts.set(item.id, prev);
    }
    return Array.from(counts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [itemById, movements]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-100">{t('analytics.title')}</h2>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() => exportInventoryToCSV(items, categories, currency)}
          >
            {t('analytics.exportCsv')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<FileText className="h-4 w-4" />}
            onClick={() => void exportMovementsToPDF(movements, items, language, currency, executions)}
          >
            {t('analytics.exportPdf')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Donut Chart: Consumption by Category */}
        <Card>
          <h3 className="mb-4 text-sm font-semibold text-slate-200">
            {t('analytics.consumptionByCategory')}
          </h3>
          {consumptionByCategory.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">{t('analytics.noData')}</p>
          ) : (
            <div className="space-y-4">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={consumptionByCategory}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                      stroke="#1e293b"
                      strokeWidth={2}
                    >
                      {consumptionByCategory.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const slice = payload[0].payload as {
                          name: string;
                          value: number;
                          color: string;
                          percentage: number;
                        };
                        return (
                          <div className="max-w-56 rounded-xl border border-slate-600 bg-slate-900/95 px-3 py-2 text-xs shadow-2xl">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: slice.color }}
                              />
                              <span className="truncate font-semibold text-slate-100">
                                {slice.name}
                              </span>
                            </div>
                            <div className="mt-1 flex items-baseline justify-between gap-3 tabular-nums">
                              <span className="font-bold text-emerald-300">
                                {formatCurrency(slice.value, language, currency)}
                              </span>
                              <span className="text-slate-400">{slice.percentage}%</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-slate-700/70 pt-3">
                {consumptionByCategory.map((entry) => (
                  <div key={entry.name} className="flex items-center gap-1.5 text-xs">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="max-w-32 truncate text-slate-300">{entry.name}</span>
                    <span className="font-semibold text-slate-100 tabular-nums">
                      {entry.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Bar Chart: Entries vs Exits */}
        <Card>
          <h3 className="mb-4 text-sm font-semibold text-slate-200">
            {t('analytics.entriesVsExits')}
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyFlowData}>
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#475569',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.4)',
                  }}
                  labelStyle={{ color: '#e2e8f0', fontWeight: 600, marginBottom: '4px' }}
                  itemStyle={{ color: '#f8fafc', fontSize: '12px' }}
                />
                <Bar
                  dataKey="inflows"
                  name={t('analytics.inflows')}
                  fill="#34d399"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="outflows"
                  name={t('analytics.outflows')}
                  fill="#fb7185"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Top Consumed Items & Operations Ranking */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 text-sm font-semibold text-slate-200">{t('analytics.topConsumed')}</h3>
          {topConsumedItems.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">{t('analytics.noData')}</p>
          ) : (
            <div className="divide-y divide-slate-700/70">
              {topConsumedItems.map((entry) => (
                <div key={entry.name} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="truncate pr-3 text-slate-200">{entry.name}</span>
                  <div className="flex items-center gap-4 shrink-0 tabular-nums">
                    <span className="font-semibold text-rose-300">
                      {formatQuantity(entry.qty, language)} {entry.unit}
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatCurrency(entry.value, language, currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <ClipboardList className="h-4 w-4 text-purple-400" />
              <span>{t('analytics.topOperations')}</span>
            </h3>
          </div>
          {operationRanking.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              {t('analytics.noOperationsData')}
            </p>
          ) : (
            <div className="divide-y divide-slate-700/70">
              {operationRanking.map((op) => (
                <div
                  key={op.operationId ?? op.operationName}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-100">{op.operationName}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                      {t('analytics.avgCost')}: {formatCurrency(op.averageCost, language, currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <Badge color="purple">
                      {t('analytics.executionsCount', { count: op.executionCount })}
                    </Badge>
                    <span className="font-semibold text-slate-100">
                      {formatCurrency(op.totalCost, language, currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
