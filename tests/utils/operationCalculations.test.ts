import { describe, expect, it } from 'vitest';
import type {
  InventoryBatch,
  InventoryItem,
  OperationExecution,
  OperationItem,
} from '../../src/types';
import {
  calculateOperationEstimatedCost,
  calculateOperationStats,
  getOperationAvailability,
  validateOperationExecution,
} from '../../src/utils/operationCalculations';

const REF_DATE = new Date(2026, 5, 15); // June 15, 2026

const items: InventoryItem[] = [
  {
    id: 'item-1',
    user_id: 'u1',
    category_id: 'cat-1',
    sku: 'MED-001',
    name: 'Lidocaine 2%',
    unit: 'frasco',
    min_stock: 5,
    current_stock: 20,
    unit_cost: 18.5,
    storage_location: 'A1',
    supplier: 'MedFar',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'item-2',
    user_id: 'u1',
    category_id: 'cat-2',
    sku: 'EPI-002',
    name: 'Nitrile Gloves',
    unit: 'cx',
    min_stock: 5,
    current_stock: 6,
    unit_cost: 35,
    storage_location: 'B1',
    supplier: 'SafeCare',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'item-3',
    user_id: 'u1',
    category_id: 'cat-3',
    sku: 'HIG-003',
    name: 'Chlorhexidine',
    unit: 'frasco',
    min_stock: 3,
    current_stock: 0,
    unit_cost: 29.5,
    storage_location: 'C1',
    supplier: 'CleanMed',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const opItems: OperationItem[] = [
  {
    id: 'oi-1',
    user_id: 'u1',
    operation_id: 'op-1',
    item_id: 'item-1',
    default_quantity: 2,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'oi-2',
    user_id: 'u1',
    operation_id: 'op-1',
    item_id: 'item-2',
    default_quantity: 1,
    created_at: '2026-01-01T00:00:00Z',
  },
];

describe('operationCalculations', () => {
  it('calculates estimated material cost for an operation', () => {
    expect(calculateOperationEstimatedCost(opItems, items)).toBe(72);
  });

  it('detects ready, low_stock, unavailable, and expired FEFO lead lot states', () => {
    const healthyBatches: InventoryBatch[] = [
      {
        id: 'b1',
        user_id: 'u1',
        item_id: 'item-1',
        lot_number: 'L1',
        expiration_date: '2026-12-01',
        quantity: 20,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];

    // item-2 has stock 6 and min_stock 5, deducting 1 hits min_stock -> low_stock warning
    const lowStockRes = getOperationAvailability(opItems, items, healthyBatches, REF_DATE);
    expect(lowStockRes.status).toBe('low_stock');
    expect(lowStockRes.unavailableItemIds).toEqual([]);

    // Only item-1 (stock 20, min 5, deducting 2 -> 18 > 5) -> ready
    const readyRes = getOperationAvailability([opItems[0]], items, healthyBatches, REF_DATE);
    expect(readyRes.status).toBe('ready');

    // Expired lead batch flags expiredLotItemIds and downgrades status to low_stock
    const expiredBatches: InventoryBatch[] = [
      {
        id: 'b-exp',
        user_id: 'u1',
        item_id: 'item-1',
        lot_number: 'L-OLD',
        expiration_date: '2026-06-01',
        quantity: 5,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    const expRes = getOperationAvailability([opItems[0]], items, expiredBatches, REF_DATE);
    expect(expRes.status).toBe('low_stock');
    expect(expRes.expiredLotItemIds).toEqual(['item-1']);

    // Out-of-stock item makes operation unavailable
    const unavailableRes = getOperationAvailability(
      [
        {
          ...opItems[0],
          item_id: 'item-3',
          default_quantity: 1,
        },
      ],
      items,
      healthyBatches,
      REF_DATE
    );
    expect(unavailableRes.status).toBe('unavailable');
    expect(unavailableRes.unavailableItemIds).toEqual(['item-3']);
  });

  it('validates operation executions atomically before any deduction occurs', () => {
    // Rejects all-zero execution
    expect(
      validateOperationExecution(
        [
          { item_id: 'item-1', quantity: 0 },
          { item_id: 'item-2', quantity: 0 },
        ],
        items
      )
    ).toEqual({ valid: false, reason: 'no_items_selected', errors: [] });

    // Rejects when any single item exceeds available stock
    const insufficient = validateOperationExecution(
      [
        { item_id: 'item-1', quantity: 2 },
        { item_id: 'item-2', quantity: 10 },
      ],
      items
    );
    expect(insufficient.valid).toBe(false);
    expect(insufficient.errors).toEqual([
      { itemId: 'item-2', itemName: 'Nitrile Gloves', reason: 'insufficient_stock' },
    ]);

    // Allows zeroing an optional item when at least one valid item has positive quantity
    expect(
      validateOperationExecution(
        [
          { item_id: 'item-1', quantity: 2 },
          { item_id: 'item-2', quantity: 0 },
        ],
        items
      )
    ).toEqual({ valid: true, errors: [] });
  });

  it('ranks executed operations by execution count and calculates average and total cost', () => {
    const executions: OperationExecution[] = [
      {
        id: 'e1',
        user_id: 'u1',
        operation_id: 'op-a',
        operation_name: 'Simple Suture',
        total_cost: 80,
        notes: '',
        performed_at: '2026-06-10T10:00:00Z',
        created_at: '2026-06-10T10:00:00Z',
      },
      {
        id: 'e2',
        user_id: 'u1',
        operation_id: 'op-b',
        operation_name: 'Blood Draw',
        total_cost: 40,
        notes: '',
        performed_at: '2026-06-11T10:00:00Z',
        created_at: '2026-06-11T10:00:00Z',
      },
      {
        id: 'e3',
        user_id: 'u1',
        operation_id: 'op-a',
        operation_name: 'Simple Suture',
        total_cost: 100,
        notes: '',
        performed_at: '2026-06-12T10:00:00Z',
        created_at: '2026-06-12T10:00:00Z',
      },
    ];

    const stats = calculateOperationStats(executions);
    expect(stats).toEqual([
      {
        operationId: 'op-a',
        operationName: 'Simple Suture',
        executionCount: 2,
        totalCost: 180,
        averageCost: 90,
      },
      {
        operationId: 'op-b',
        operationName: 'Blood Draw',
        executionCount: 1,
        totalCost: 40,
        averageCost: 40,
      },
    ]);
  });
});
