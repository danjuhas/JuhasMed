import { describe, expect, it } from 'vitest';
import type { InventoryBatch, InventoryItem, StockMovement } from '../../src/types';
import {
  allocateFEFOOutflow,
  applyStockDelta,
  buildInventoryAlerts,
  calculateInventorySummary,
  getDaysUntilExpiration,
  getItemStockStatus,
  isBatchExpired,
  isBatchExpiringSoon,
  sortBatchesFEFO,
  validateStockOutflow,
} from '../../src/utils/stockCalculations';

const REF_DATE = new Date(2026, 5, 15); // June 15, 2026

const baseItem: InventoryItem = {
  id: 'item-1',
  user_id: 'user-1',
  category_id: 'cat-1',
  sku: 'MED-001',
  name: 'Lidocaine 2%',
  unit: 'frasco',
  min_stock: 10,
  current_stock: 25,
  unit_cost: 20,
  storage_location: 'Cabinet A1',
  supplier: 'MedFar',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
};

function makeBatch(overrides: Partial<InventoryBatch>): InventoryBatch {
  return {
    id: 'batch-1',
    user_id: 'user-1',
    item_id: 'item-1',
    lot_number: 'LOT-A',
    expiration_date: '2026-08-01',
    quantity: 10,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('stockCalculations', () => {
  it('computes days until expiration accurately across positive, zero, and negative offsets', () => {
    expect(getDaysUntilExpiration('2026-06-15', REF_DATE)).toBe(0);
    expect(getDaysUntilExpiration('2026-06-25', REF_DATE)).toBe(10);
    expect(getDaysUntilExpiration('2026-06-10', REF_DATE)).toBe(-5);
  });

  it('sorts batches in strict FEFO order with lot_number tie-breaking', () => {
    const batches = [
      makeBatch({ id: 'b3', lot_number: 'LOT-C', expiration_date: '2026-12-01' }),
      makeBatch({ id: 'b2', lot_number: 'LOT-B', expiration_date: '2026-07-01' }),
      makeBatch({ id: 'b1', lot_number: 'LOT-A', expiration_date: '2026-07-01' }),
    ];

    const sorted = sortBatchesFEFO(batches);
    expect(sorted.map((b) => b.id)).toEqual(['b1', 'b2', 'b3']);
  });

  it('identifies expired and expiring-soon batches while ignoring zero-quantity batches', () => {
    const expired = makeBatch({ expiration_date: '2026-06-01', quantity: 4 });
    const emptyExpired = makeBatch({ expiration_date: '2026-06-01', quantity: 0 });
    const expiringSoon = makeBatch({ expiration_date: '2026-07-05', quantity: 8 });
    const healthy = makeBatch({ expiration_date: '2026-10-01', quantity: 12 });

    expect(isBatchExpired(expired, REF_DATE)).toBe(true);
    expect(isBatchExpired(emptyExpired, REF_DATE)).toBe(false);
    expect(isBatchExpiringSoon(expiringSoon, 30, REF_DATE)).toBe(true);
    expect(isBatchExpiringSoon(healthy, 30, REF_DATE)).toBe(false);
  });

  it('prioritizes item status correctly (out_of_stock > expired > low_stock > expiring_soon > ok)', () => {
    const outItem = { ...baseItem, current_stock: 0 };
    expect(getItemStockStatus(outItem, [], 30, REF_DATE)).toBe('out_of_stock');

    const expiredBatch = makeBatch({ expiration_date: '2026-06-01', quantity: 5 });
    expect(getItemStockStatus(baseItem, [expiredBatch], 30, REF_DATE)).toBe('expired');

    const lowItem = { ...baseItem, current_stock: 8, min_stock: 10 };
    expect(getItemStockStatus(lowItem, [], 30, REF_DATE)).toBe('low_stock');

    const soonBatch = makeBatch({ expiration_date: '2026-06-30', quantity: 10 });
    expect(getItemStockStatus(baseItem, [soonBatch], 30, REF_DATE)).toBe('expiring_soon');

    const okBatch = makeBatch({ expiration_date: '2026-12-30', quantity: 25 });
    expect(getItemStockStatus(baseItem, [okBatch], 30, REF_DATE)).toBe('ok');
  });

  it('prevents negative stock and validates batch capacity on outflow', () => {
    expect(validateStockOutflow(10, 0)).toEqual({ valid: false, reason: 'invalid_quantity' });
    expect(validateStockOutflow(10, -2)).toEqual({ valid: false, reason: 'invalid_quantity' });
    expect(validateStockOutflow(10, 12)).toEqual({ valid: false, reason: 'insufficient_stock' });
    expect(validateStockOutflow(10, 6, 4)).toEqual({
      valid: false,
      reason: 'insufficient_batch',
    });
    expect(validateStockOutflow(10, 4, 4)).toEqual({ valid: true });
  });

  it('applies stock deltas safely across in, out, expired, and adjustment types', () => {
    expect(applyStockDelta(10, 'in', 5)).toBe(15);
    expect(applyStockDelta(10, 'out', 4)).toBe(6);
    expect(applyStockDelta(10, 'expired', 25)).toBe(0);
    expect(applyStockDelta(10, 'adjustment', 18)).toBe(18);
  });

  it('allocates outflows across multiple lots in FEFO order', () => {
    const batches = [
      makeBatch({ id: 'later', lot_number: 'L2', expiration_date: '2026-09-01', quantity: 15 }),
      makeBatch({ id: 'sooner', lot_number: 'L1', expiration_date: '2026-07-01', quantity: 6 }),
    ];

    const allocations = allocateFEFOOutflow(batches, 10);
    expect(allocations).toEqual([
      { batchId: 'sooner', deducted: 6, remaining: 0 },
      { batchId: 'later', deducted: 4, remaining: 11 },
    ]);
  });

  it('builds prioritized alerts and computes monthly inventory summary', () => {
    const items: InventoryItem[] = [
      baseItem,
      { ...baseItem, id: 'item-2', name: 'Syringe 5ml', current_stock: 0, min_stock: 5 },
      { ...baseItem, id: 'item-3', name: 'Gloves M', current_stock: 4, min_stock: 10 },
    ];

    const batches: InventoryBatch[] = [
      makeBatch({ id: 'b-exp', item_id: 'item-1', expiration_date: '2026-06-01', quantity: 3 }),
      makeBatch({ id: 'b-soon', item_id: 'item-3', expiration_date: '2026-06-25', quantity: 4 }),
    ];

    const movements: StockMovement[] = [
      {
        id: 'm1',
        user_id: 'user-1',
        item_id: 'item-1',
        batch_id: null,
        type: 'in',
        quantity: 10,
        unit_cost: 20,
        reason: 'Restock',
        notes: '',
        performed_at: '2026-06-05T12:00:00Z',
        created_at: '2026-06-05T12:00:00Z',
      },
      {
        id: 'm2',
        user_id: 'user-1',
        item_id: 'item-1',
        batch_id: null,
        type: 'out',
        quantity: 3,
        unit_cost: 20,
        reason: 'Procedure',
        notes: '',
        performed_at: '2026-06-10T12:00:00Z',
        created_at: '2026-06-10T12:00:00Z',
      },
    ];

    const alerts = buildInventoryAlerts(items, batches, 30, REF_DATE);
    expect(alerts.length).toBe(4);
    expect(alerts[0].severity).toBe('critical');
    expect(alerts[1].severity).toBe('critical');

    const summary = calculateInventorySummary(items, batches, movements, 2026, 5, 30, REF_DATE);
    expect(summary.totalItems).toBe(3);
    expect(summary.outOfStockCount).toBe(1);
    expect(summary.lowStockCount).toBe(1);
    expect(summary.expiredBatchCount).toBe(1);
    expect(summary.expiringSoonCount).toBe(1);
    expect(summary.monthlyInflows).toBe(10);
    expect(summary.monthlyOutflows).toBe(3);
    expect(summary.monthlyOutflowValue).toBe(60);
  });
});
