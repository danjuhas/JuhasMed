import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Clock,
  Filter,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Input, Modal, Select } from './ui';
import type {
  Category,
  InventoryBatch,
  InventoryFilters,
  InventoryItem,
  ItemUnit,
  MovementType,
  NewItemInput,
  SemanticColor,
  StockStatus,
  SupportedCurrency,
  SupportedLanguage,
} from '../types';
import {
  getDaysUntilExpiration,
  getItemStockStatus,
  sortBatchesFEFO,
} from '../utils/stockCalculations';
import { formatCurrency, formatQuantity, formatShortDate } from '../utils/format';

interface InventoryOverviewProps {
  items: InventoryItem[];
  batches: InventoryBatch[];
  categories: Category[];
  search: string;
  filters: InventoryFilters;
  activeFilterCount: number;
  expiryWarningDays: number;
  language: SupportedLanguage;
  currency: SupportedCurrency;
  canManageItems?: boolean;
  canRegisterStockIn?: boolean;
  highlightedItemId?: string | null;
  onClearHighlight?: () => void;
  onClearFilter: (key: 'status' | 'categoryId' | 'movementType') => void;
  onResetFilters: () => void;
  onSearchChange: (value: string) => void;
  onOpenFilters: () => void;
  onQuickMovement: (type: MovementType, itemId: string) => void;
  onAddItem: (input: NewItemInput) => Promise<InventoryItem>;
}

const STATUS_BADGE_COLOR: Record<StockStatus, SemanticColor> = {
  ok: 'emerald',
  low_stock: 'amber',
  out_of_stock: 'rose',
  expiring_soon: 'amber',
  expired: 'rose',
};

const UNITS: ItemUnit[] = ['un', 'cx', 'ml', 'frasco', 'pct'];

export function InventoryOverview({
  items,
  batches,
  categories,
  search,
  filters,
  activeFilterCount,
  expiryWarningDays,
  language,
  currency,
  canManageItems = true,
  canRegisterStockIn = true,
  highlightedItemId,
  onClearHighlight,
  onClearFilter,
  onResetFilters,
  onSearchChange,
  onOpenFilters,
  onQuickMovement,
  onAddItem,
}: InventoryOverviewProps) {
  const { t } = useTranslation();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(highlightedItemId ?? null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Add item form state
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id ?? '');
  const [unit, setUnit] = useState<ItemUnit>('un');
  const [currentStock, setCurrentStock] = useState('0');
  const [minStock, setMinStock] = useState('5');
  const [unitCost, setUnitCost] = useState('0');
  const [storageLocation, setStorageLocation] = useState('');
  const [supplier, setSupplier] = useState('');
  const [initialLot, setInitialLot] = useState('');
  const [initialExpiry, setInitialExpiry] = useState('');
  const [savingItem, setSavingItem] = useState(false);

  const effectiveSelectedId = highlightedItemId ?? selectedItemId;

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const batchesByItem = useMemo(() => {
    const map = new Map<string, InventoryBatch[]>();
    for (const batch of batches) {
      const list = map.get(batch.item_id) ?? [];
      list.push(batch);
      map.set(batch.item_id, list);
    }
    return map;
  }, [batches]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === effectiveSelectedId) ?? null,
    [effectiveSelectedId, items]
  );

  const selectedItemBatches = useMemo(() => {
    if (!selectedItem) return [];
    return sortBatchesFEFO(
      (batchesByItem.get(selectedItem.id) ?? []).filter((b) => b.quantity > 0)
    );
  }, [batchesByItem, selectedItem]);

  const closeDetailModal = () => {
    setSelectedItemId(null);
    onClearHighlight?.();
  };

  const handleCreateItem = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !sku.trim()) return;
    setSavingItem(true);
    try {
      await onAddItem({
        name,
        sku,
        category_id: categoryId || null,
        unit,
        current_stock: Number(currentStock) || 0,
        min_stock: Number(minStock) || 0,
        unit_cost: Number(unitCost) || 0,
        storage_location: storageLocation,
        supplier,
        initial_lot_number: initialLot || undefined,
        initial_expiration_date: initialExpiry || undefined,
      });
      setName('');
      setSku('');
      setCurrentStock('0');
      setMinStock('5');
      setUnitCost('0');
      setStorageLocation('');
      setSupplier('');
      setInitialLot('');
      setInitialExpiry('');
      setIsAddModalOpen(false);
    } finally {
      setSavingItem(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('inventory.searchPlaceholder')}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            leftIcon={<Filter className="h-4 w-4" />}
            onClick={onOpenFilters}
          >
            {t('common.filter')}
            {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </Button>
          {canManageItems && (
            <Button
              variant="emerald"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setIsAddModalOpen(true)}
            >
              {t('inventory.addItem')}
            </Button>
          )}
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {filters.status !== 'all' && (
            <Badge
              color={
                filters.status === 'low_or_out' ||
                filters.status === 'out_of_stock' ||
                filters.status === 'expired'
                  ? 'rose'
                  : 'amber'
              }
            >
              <span>{t(`inventory.status.${filters.status}`)}</span>
              <button
                type="button"
                onClick={() => onClearFilter('status')}
                aria-label={`${t('filters.reset')} ${t('filters.status')}`}
                className="ml-1 rounded-full p-0.5 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.categoryId !== 'all' && (
            <Badge color={categoryById.get(filters.categoryId)?.color ?? 'sky'}>
              <span>
                {categoryById.get(filters.categoryId)?.name ?? filters.categoryId}
              </span>
              <button
                type="button"
                onClick={() => onClearFilter('categoryId')}
                aria-label={`${t('filters.reset')} ${t('filters.category')}`}
                className="ml-1 rounded-full p-0.5 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.movementType !== 'all' && (
            <Badge
              color={
                filters.movementType === 'in'
                  ? 'emerald'
                  : filters.movementType === 'out' || filters.movementType === 'expired'
                    ? 'rose'
                    : 'sky'
              }
            >
              <span>{t(`movements.types.${filters.movementType}`)}</span>
              <button
                type="button"
                onClick={() => onClearFilter('movementType')}
                aria-label={`${t('filters.reset')} ${t('filters.movementType')}`}
                className="ml-1 rounded-full p-0.5 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {activeFilterCount > 1 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs font-medium text-slate-400 transition-colors hover:text-slate-200 cursor-pointer"
            >
              {t('filters.reset')}
            </button>
          )}
        </div>
      )}

      {/* Item List */}
      {items.length === 0 ? (
        <Card className="py-12 text-center">
          <Boxes className="mx-auto h-10 w-10 text-slate-600" />
          <h3 className="mt-3 text-sm font-semibold text-slate-200">{t('inventory.emptyTitle')}</h3>
          <p className="mt-1 text-xs text-slate-400">{t('inventory.emptyDescription')}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {items.map((item) => {
            const itemBatches = sortBatchesFEFO(
              (batchesByItem.get(item.id) ?? []).filter((b) => b.quantity > 0)
            );
            const status = getItemStockStatus(item, itemBatches, expiryWarningDays);
            const category = item.category_id ? categoryById.get(item.category_id) : null;
            const nextBatch = itemBatches[0];

            return (
              <Card
                key={item.id}
                padding="sm"
                onClick={() => setSelectedItemId(item.id)}
                className="cursor-pointer transition-colors hover:border-slate-600"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-400">{item.sku}</span>
                      {category && <Badge color={category.color}>{category.name}</Badge>}
                    </div>
                    <h3 className="mt-1 truncate text-sm font-semibold text-slate-100">
                      {item.name}
                    </h3>
                  </div>
                  <Badge color={STATUS_BADGE_COLOR[status]}>
                    {t(`inventory.status.${status}`)}
                  </Badge>
                </div>

                <div className="mt-3 flex items-end justify-between gap-2 border-t border-slate-700/70 pt-3">
                  <div>
                    <p className="text-lg font-bold text-slate-100 tabular-nums">
                      {formatQuantity(item.current_stock, language)}{' '}
                      <span className="text-xs font-normal text-slate-400">{item.unit}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      Min: {formatQuantity(item.min_stock, language)} {item.unit} •{' '}
                      {formatCurrency(item.unit_cost, language, currency)}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1 text-[11px] text-slate-400">
                    {nextBatch && (
                      <span className="inline-flex items-center gap-1 text-sky-300 tabular-nums">
                        <Clock className="h-3 w-3" />
                        FEFO: {formatShortDate(nextBatch.expiration_date, language)}
                      </span>
                    )}
                    {item.storage_location && (
                      <span className="inline-flex items-center gap-1 truncate max-w-44">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {item.storage_location}
                      </span>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Item Detail & FEFO Lots Modal */}
      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={closeDetailModal}
        title={selectedItem?.name ?? ''}
        subtitle={
          selectedItem
            ? `${selectedItem.sku} • ${selectedItem.supplier || selectedItem.storage_location}`
            : undefined
        }
        footer={
          selectedItem && (
            <>
              {canRegisterStockIn && (
                <Button
                  variant="emerald"
                  size="sm"
                  leftIcon={<ArrowDownLeft className="h-4 w-4" />}
                  onClick={() => {
                    const id = selectedItem.id;
                    closeDetailModal();
                    onQuickMovement('in', id);
                  }}
                >
                  {t('inventory.quickIn')}
                </Button>
              )}
              <Button
                variant="danger"
                size="sm"
                leftIcon={<ArrowUpRight className="h-4 w-4" />}
                onClick={() => {
                  const id = selectedItem.id;
                  closeDetailModal();
                  onQuickMovement('out', id);
                }}
              >
                {t('inventory.quickOut')}
              </Button>
            </>
          )
        }
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-700 bg-slate-900/60 p-3 text-center">
              <div>
                <p className="text-[11px] text-slate-400">{t('inventory.fields.currentStock')}</p>
                <p className="mt-1 text-base font-bold text-slate-100 tabular-nums">
                  {formatQuantity(selectedItem.current_stock, language)} {selectedItem.unit}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">{t('inventory.fields.minStock')}</p>
                <p className="mt-1 text-base font-bold text-slate-100 tabular-nums">
                  {formatQuantity(selectedItem.min_stock, language)} {selectedItem.unit}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">{t('inventory.fields.unitCost')}</p>
                <p className="mt-1 text-base font-bold text-slate-100 tabular-nums">
                  {formatCurrency(selectedItem.unit_cost, language, currency)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
                {t('inventory.batchesTitle')}
              </h4>
              {selectedItemBatches.length === 0 ? (
                <p className="rounded-xl border border-slate-700/70 bg-slate-900/40 p-4 text-center text-xs text-slate-400">
                  {t('inventory.noBatches')}
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedItemBatches.map((batch) => {
                    const days = getDaysUntilExpiration(batch.expiration_date);
                    const badgeColor: SemanticColor =
                      days < 0 ? 'rose' : days <= expiryWarningDays ? 'amber' : 'emerald';
                    const expiryLabel =
                      days < 0
                        ? t('inventory.expiredDaysAgo', { days: Math.abs(days) })
                        : days === 0
                          ? t('inventory.expiresToday')
                          : t('inventory.expiresIn', { days });

                    return (
                      <div
                        key={batch.id}
                        className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5"
                      >
                        <div>
                          <p className="font-mono text-xs font-semibold text-slate-100">
                            {batch.lot_number}
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {formatShortDate(batch.expiration_date, language)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <Badge color={badgeColor}>{expiryLabel}</Badge>
                          <span className="text-sm font-bold text-slate-100 tabular-nums">
                            {formatQuantity(batch.quantity, language)} {selectedItem.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add Item Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={t('inventory.addItem')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsAddModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="add-item-form" variant="emerald" isLoading={savingItem}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="add-item-form" onSubmit={(e) => void handleCreateItem(e)} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label={t('inventory.fields.name')}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <Input
              label={t('inventory.fields.sku')}
              required
              placeholder="MED-100"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label={t('inventory.fields.category')}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              options={[
                { value: '', label: '-' },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Select
              label={t('inventory.fields.unit')}
              value={unit}
              onChange={(e) => setUnit(e.target.value as ItemUnit)}
              options={UNITS.map((u) => ({ value: u, label: u }))}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label={t('inventory.fields.currentStock')}
              type="number"
              min="0"
              step="any"
              value={currentStock}
              onChange={(e) => setCurrentStock(e.target.value)}
            />
            <Input
              label={t('inventory.fields.minStock')}
              type="number"
              min="0"
              step="any"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
            />
            <Input
              label={t('inventory.fields.unitCost')}
              type="number"
              min="0"
              step="0.01"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('inventory.fields.storageLocation')}
              value={storageLocation}
              onChange={(e) => setStorageLocation(e.target.value)}
            />
            <Input
              label={t('inventory.fields.supplier')}
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('inventory.fields.initialLot')}
              placeholder="LOT-2026-A"
              value={initialLot}
              onChange={(e) => setInitialLot(e.target.value)}
            />
            <Input
              label={t('inventory.fields.initialExpiry')}
              type="date"
              value={initialExpiry}
              onChange={(e) => setInitialExpiry(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
