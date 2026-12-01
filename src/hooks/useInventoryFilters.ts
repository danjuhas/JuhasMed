import { useCallback, useMemo, useState } from 'react';
import type {
  InventoryBatch,
  InventoryFilters,
  InventoryItem,
  StockMovement,
} from '../types';
import {
  getItemStockStatus,
  isBatchExpired,
  isBatchExpiringSoon,
  isInMonth,
} from '../utils/stockCalculations';

const DEFAULT_FILTERS: InventoryFilters = {
  search: '',
  categoryId: 'all',
  status: 'all',
  movementType: 'all',
};

interface UseInventoryFiltersParams {
  items: InventoryItem[];
  batches: InventoryBatch[];
  movements: StockMovement[];
  selectedYear: number;
  selectedMonth: number;
  expiryWarningDays?: number;
  referenceDate?: Date;
}

export function useInventoryFilters({
  items,
  batches,
  movements,
  selectedYear,
  selectedMonth,
  expiryWarningDays = 30,
  referenceDate,
}: UseInventoryFiltersParams) {
  const [filters, setFilters] = useState<InventoryFilters>(DEFAULT_FILTERS);

  const updateFilter = useCallback(
    <K extends keyof InventoryFilters>(key: K, value: InventoryFilters[K]) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.categoryId !== 'all') count += 1;
    if (filters.status !== 'all') count += 1;
    if (filters.movementType !== 'all') count += 1;
    return count;
  }, [filters.categoryId, filters.movementType, filters.status]);

  const batchesByItem = useMemo(() => {
    const map = new Map<string, InventoryBatch[]>();
    for (const batch of batches) {
      const list = map.get(batch.item_id) ?? [];
      list.push(batch);
      map.set(batch.item_id, list);
    }
    return map;
  }, [batches]);

  const filteredItems = useMemo(() => {
    const query = filters.search.trim().toLowerCase();

    return items.filter((item) => {
      if (!item.is_active) return false;
      if (filters.categoryId !== 'all' && item.category_id !== filters.categoryId) {
        return false;
      }
      if (filters.status !== 'all') {
        const itemBatches = batchesByItem.get(item.id) ?? [];
        if (filters.status === 'low_or_out') {
          if (item.current_stock > item.min_stock) return false;
        } else if (filters.status === 'expiring_or_expired') {
          const hasExpiryIssue = itemBatches.some(
            (b) =>
              isBatchExpired(b, referenceDate) ||
              isBatchExpiringSoon(b, expiryWarningDays, referenceDate)
          );
          if (!hasExpiryIssue) return false;
        } else {
          const status = getItemStockStatus(
            item,
            itemBatches,
            expiryWarningDays,
            referenceDate
          );
          if (status !== filters.status) return false;
        }
      }
      if (query) {
        const haystack = `${item.name} ${item.sku} ${item.supplier} ${item.storage_location}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [batchesByItem, expiryWarningDays, filters.categoryId, filters.search, filters.status, items, referenceDate]);

  const filteredMovements = useMemo(() => {
    const itemById = new Map(items.map((item) => [item.id, item]));

    return movements
      .filter((movement) => {
        if (!isInMonth(movement.performed_at, selectedYear, selectedMonth)) {
          return false;
        }
        if (filters.movementType !== 'all' && movement.type !== filters.movementType) {
          return false;
        }
        if (filters.categoryId !== 'all') {
          const item = itemById.get(movement.item_id);
          if (!item || item.category_id !== filters.categoryId) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => new Date(b.performed_at).getTime() - new Date(a.performed_at).getTime());
  }, [filters.categoryId, filters.movementType, items, movements, selectedMonth, selectedYear]);

  return {
    filters,
    setFilters,
    updateFilter,
    resetFilters,
    activeFilterCount,
    filteredItems,
    filteredMovements,
  };
}
