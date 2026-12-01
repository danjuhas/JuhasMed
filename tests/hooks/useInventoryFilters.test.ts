import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useInventoryFilters } from '../../src/hooks/useInventoryFilters';
import type { InventoryBatch, InventoryItem, StockMovement } from '../../src/types';

const REF_DATE = new Date(2026, 5, 15);

const items: InventoryItem[] = [
  {
    id: 'item-1',
    user_id: 'u1',
    category_id: 'cat-meds',
    sku: 'MED-001',
    name: 'Lidocaine 2%',
    unit: 'frasco',
    min_stock: 10,
    current_stock: 20,
    unit_cost: 18,
    storage_location: 'Cabinet A',
    supplier: 'MedFar',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'item-2',
    user_id: 'u1',
    category_id: 'cat-ppe',
    sku: 'EPI-009',
    name: 'Nitrile Gloves',
    unit: 'cx',
    min_stock: 10,
    current_stock: 4,
    unit_cost: 35,
    storage_location: 'Shelf B',
    supplier: 'SafeCare',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const batches: InventoryBatch[] = [];

const movements: StockMovement[] = [
  {
    id: 'm1',
    user_id: 'u1',
    item_id: 'item-1',
    batch_id: null,
    type: 'in',
    quantity: 10,
    unit_cost: 18,
    reason: 'Restock',
    notes: '',
    performed_at: '2026-06-10T10:00:00Z',
    created_at: '2026-06-10T10:00:00Z',
  },
  {
    id: 'm2',
    user_id: 'u1',
    item_id: 'item-2',
    batch_id: null,
    type: 'out',
    quantity: 2,
    unit_cost: 35,
    reason: 'Usage',
    notes: '',
    performed_at: '2026-06-11T10:00:00Z',
    created_at: '2026-06-11T10:00:00Z',
  },
  {
    id: 'm3',
    user_id: 'u1',
    item_id: 'item-1',
    batch_id: null,
    type: 'out',
    quantity: 1,
    unit_cost: 18,
    reason: 'Previous month',
    notes: '',
    performed_at: '2026-05-11T10:00:00Z',
    created_at: '2026-05-11T10:00:00Z',
  },
];

describe('useInventoryFilters', () => {
  it('filters items by search query, category, and stock status', () => {
    const { result } = renderHook(() =>
      useInventoryFilters({
        items,
        batches,
        movements,
        selectedYear: 2026,
        selectedMonth: 5,
        referenceDate: REF_DATE,
      })
    );

    expect(result.current.filteredItems).toHaveLength(2);
    expect(result.current.activeFilterCount).toBe(0);

    act(() => {
      result.current.updateFilter('search', 'gloves');
    });
    expect(result.current.filteredItems.map((i) => i.id)).toEqual(['item-2']);

    act(() => {
      result.current.resetFilters();
      result.current.updateFilter('status', 'low_stock');
    });
    expect(result.current.filteredItems.map((i) => i.id)).toEqual(['item-2']);
    expect(result.current.activeFilterCount).toBe(1);

    act(() => {
      result.current.updateFilter('status', 'low_or_out');
    });
    expect(result.current.filteredItems.map((i) => i.id)).toEqual(['item-2']);
  });

  it('filters movements by selected month, movement type, and category', () => {
    const { result } = renderHook(() =>
      useInventoryFilters({
        items,
        batches,
        movements,
        selectedYear: 2026,
        selectedMonth: 5,
        referenceDate: REF_DATE,
      })
    );

    // Only June movements should appear, sorted descending
    expect(result.current.filteredMovements.map((m) => m.id)).toEqual(['m2', 'm1']);

    act(() => {
      result.current.updateFilter('movementType', 'in');
    });
    expect(result.current.filteredMovements.map((m) => m.id)).toEqual(['m1']);

    act(() => {
      result.current.updateFilter('categoryId', 'cat-ppe');
    });
    expect(result.current.filteredMovements).toHaveLength(0);
    expect(result.current.activeFilterCount).toBe(2);
  });
});
