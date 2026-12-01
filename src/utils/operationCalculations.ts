import type {
  InventoryBatch,
  InventoryItem,
  OperationAvailability,
  OperationExecution,
  OperationItem,
  OperationItemOverride,
  OperationStats,
} from '../types';
import { isBatchExpired, sortBatchesFEFO } from './stockCalculations';

/**
 * Calculates the estimated material cost of a single operation execution
 * based on each linked item's current unit_cost.
 */
export function calculateOperationEstimatedCost(
  operationItems: Array<Pick<OperationItem, 'item_id' | 'default_quantity'>>,
  items: InventoryItem[]
): number {
  const itemById = new Map(items.map((item) => [item.id, item]));
  const total = operationItems.reduce((sum, opItem) => {
    const item = itemById.get(opItem.item_id);
    if (!item) return sum;
    return sum + opItem.default_quantity * item.unit_cost;
  }, 0);
  return Number(total.toFixed(2));
}

/**
 * Evaluates whether an operation can be executed right now given current stock,
 * and surfaces items that are unavailable, will drop below min_stock, or have expired FEFO lots.
 */
export function getOperationAvailability(
  operationItems: OperationItem[],
  items: InventoryItem[],
  batches: InventoryBatch[],
  referenceDate: Date = new Date()
): {
  status: OperationAvailability;
  unavailableItemIds: string[];
  expiredLotItemIds: string[];
} {
  if (operationItems.length === 0) {
    return { status: 'unavailable', unavailableItemIds: [], expiredLotItemIds: [] };
  }

  const itemById = new Map(items.map((item) => [item.id, item]));
  const unavailableItemIds: string[] = [];
  const expiredLotItemIds: string[] = [];
  let hasLowStockRisk = false;

  for (const opItem of operationItems) {
    const item = itemById.get(opItem.item_id);
    if (!item || !item.is_active || item.current_stock < opItem.default_quantity) {
      unavailableItemIds.push(opItem.item_id);
      continue;
    }

    if (item.current_stock - opItem.default_quantity <= item.min_stock) {
      hasLowStockRisk = true;
    }

    const itemBatches = sortBatchesFEFO(
      batches.filter((b) => b.item_id === item.id && b.quantity > 0)
    );
    if (itemBatches.length > 0 && isBatchExpired(itemBatches[0], referenceDate)) {
      expiredLotItemIds.push(item.id);
    }
  }

  if (unavailableItemIds.length > 0) {
    return { status: 'unavailable', unavailableItemIds, expiredLotItemIds };
  }
  if (hasLowStockRisk || expiredLotItemIds.length > 0) {
    return { status: 'low_stock', unavailableItemIds, expiredLotItemIds };
  }
  return { status: 'ready', unavailableItemIds, expiredLotItemIds };
}

export interface OperationValidationError {
  itemId: string;
  itemName: string;
  reason: 'missing_item' | 'negative_quantity' | 'insufficient_stock';
}

/**
 * Atomically validates all line items in an operation execution before any stock is deducted.
 */
export function validateOperationExecution(
  overrides: OperationItemOverride[],
  items: InventoryItem[]
): {
  valid: boolean;
  reason?: 'no_items_selected' | 'line_errors';
  errors: OperationValidationError[];
} {
  const itemById = new Map(items.map((item) => [item.id, item]));
  const errors: OperationValidationError[] = [];
  let positiveCount = 0;

  for (const entry of overrides) {
    const item = itemById.get(entry.item_id);
    if (!Number.isFinite(entry.quantity) || entry.quantity < 0) {
      errors.push({
        itemId: entry.item_id,
        itemName: item?.name ?? entry.item_id,
        reason: 'negative_quantity',
      });
      continue;
    }

    if (entry.quantity === 0) {
      continue;
    }

    positiveCount += 1;
    if (!item || !item.is_active) {
      errors.push({
        itemId: entry.item_id,
        itemName: item?.name ?? entry.item_id,
        reason: 'missing_item',
      });
      continue;
    }

    if (entry.quantity > item.current_stock) {
      errors.push({
        itemId: entry.item_id,
        itemName: item.name,
        reason: 'insufficient_stock',
      });
    }
  }

  if (errors.length > 0) {
    return { valid: false, reason: 'line_errors', errors };
  }
  if (positiveCount === 0) {
    return { valid: false, reason: 'no_items_selected', errors: [] };
  }
  return { valid: true, errors: [] };
}

/**
 * Aggregates operation executions into a ranked list sorted by execution count (then total cost).
 */
export function calculateOperationStats(
  executions: OperationExecution[]
): OperationStats[] {
  const grouped = new Map<string, OperationStats>();

  for (const exec of executions) {
    const key = exec.operation_id ?? `name:${exec.operation_name}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.executionCount += 1;
      existing.totalCost = Number((existing.totalCost + exec.total_cost).toFixed(2));
      existing.averageCost = Number((existing.totalCost / existing.executionCount).toFixed(2));
    } else {
      grouped.set(key, {
        operationId: exec.operation_id,
        operationName: exec.operation_name,
        executionCount: 1,
        totalCost: Number(exec.total_cost.toFixed(2)),
        averageCost: Number(exec.total_cost.toFixed(2)),
      });
    }
  }

  return Array.from(grouped.values()).sort((a, b) => {
    if (b.executionCount !== a.executionCount) {
      return b.executionCount - a.executionCount;
    }
    return b.totalCost - a.totalCost;
  });
}
