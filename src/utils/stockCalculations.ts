import type {
  InventoryAlert,
  InventoryBatch,
  InventoryItem,
  InventorySummary,
  StockMovement,
  StockStatus,
} from '../types';

const MS_PER_DAY = 86_400_000;

/**
 * Parses a YYYY-MM-DD date string or ISO timestamp into a local midnight Date
 * to avoid timezone off-by-one shifts when comparing expiration dates.
 */
export function parseDateOnly(dateInput: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput.trim());
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(dateInput);
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

/**
 * Computes whole days between referenceDate (midnight) and expirationDate (midnight).
 * Negative values mean the batch is already expired.
 */
export function getDaysUntilExpiration(
  expirationDate: string,
  referenceDate: Date = new Date()
): number {
  const ref = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const exp = parseDateOnly(expirationDate);
  return Math.round((exp.getTime() - ref.getTime()) / MS_PER_DAY);
}

/**
 * Sorts batches using FEFO (First Expired, First Out) ordering.
 * Earliest expiration date appears first; ties break by lot_number.
 */
export function sortBatchesFEFO(batches: InventoryBatch[]): InventoryBatch[] {
  return [...batches].sort((a, b) => {
    const timeA = parseDateOnly(a.expiration_date).getTime();
    const timeB = parseDateOnly(b.expiration_date).getTime();
    if (timeA !== timeB) {
      return timeA - timeB;
    }
    return a.lot_number.localeCompare(b.lot_number);
  });
}

export function isBatchExpired(
  batch: Pick<InventoryBatch, 'expiration_date' | 'quantity'>,
  referenceDate: Date = new Date()
): boolean {
  if (batch.quantity <= 0) return false;
  return getDaysUntilExpiration(batch.expiration_date, referenceDate) < 0;
}

export function isBatchExpiringSoon(
  batch: Pick<InventoryBatch, 'expiration_date' | 'quantity'>,
  warningDays: number = 30,
  referenceDate: Date = new Date()
): boolean {
  if (batch.quantity <= 0) return false;
  const days = getDaysUntilExpiration(batch.expiration_date, referenceDate);
  return days >= 0 && days <= warningDays;
}

/**
 * Determines the primary visual status of an inventory item,
 * prioritizing critical stockouts and expired batches over low stock and expiring warnings.
 */
export function getItemStockStatus(
  item: InventoryItem,
  itemBatches: InventoryBatch[],
  warningDays: number = 30,
  referenceDate: Date = new Date()
): StockStatus {
  if (item.current_stock <= 0) {
    return 'out_of_stock';
  }
  const hasExpired = itemBatches.some((b) => isBatchExpired(b, referenceDate));
  if (hasExpired) {
    return 'expired';
  }
  if (item.current_stock <= item.min_stock) {
    return 'low_stock';
  }
  const hasExpiringSoon = itemBatches.some((b) =>
    isBatchExpiringSoon(b, warningDays, referenceDate)
  );
  if (hasExpiringSoon) {
    return 'expiring_soon';
  }
  return 'ok';
}

/**
 * Validates whether a stock outflow or expired write-off can be safely applied
 * without creating a negative stock balance.
 */
export function validateStockOutflow(
  currentStock: number,
  requestedQuantity: number,
  batchQuantity?: number
): { valid: boolean; reason?: 'invalid_quantity' | 'insufficient_stock' | 'insufficient_batch' } {
  if (!Number.isFinite(requestedQuantity) || requestedQuantity <= 0) {
    return { valid: false, reason: 'invalid_quantity' };
  }
  if (requestedQuantity > currentStock) {
    return { valid: false, reason: 'insufficient_stock' };
  }
  if (typeof batchQuantity === 'number' && requestedQuantity > batchQuantity) {
    return { valid: false, reason: 'insufficient_batch' };
  }
  return { valid: true };
}

/**
 * Computes the resulting stock level after a movement, clamping non-negative invariants.
 */
export function applyStockDelta(
  currentStock: number,
  type: StockMovement['type'],
  quantity: number
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return currentStock;
  }
  if (type === 'in') {
    return Number((currentStock + quantity).toFixed(2));
  }
  if (type === 'out' || type === 'expired') {
    return Math.max(0, Number((currentStock - quantity).toFixed(2)));
  }
  // 'adjustment' sets the stock directly to the provided non-negative quantity
  return Math.max(0, Number(quantity.toFixed(2)));
}

/**
 * Allocates an outflow across batches in strict FEFO order when no specific batch is chosen.
 */
export function allocateFEFOOutflow(
  batches: InventoryBatch[],
  quantity: number
): Array<{ batchId: string; deducted: number; remaining: number }> {
  const ordered = sortBatchesFEFO(batches).filter((b) => b.quantity > 0);
  let remainingToDeduct = quantity;
  const allocations: Array<{ batchId: string; deducted: number; remaining: number }> = [];

  for (const batch of ordered) {
    if (remainingToDeduct <= 0) break;
    const deducted = Math.min(batch.quantity, remainingToDeduct);
    const remaining = Number((batch.quantity - deducted).toFixed(2));
    allocations.push({ batchId: batch.id, deducted, remaining });
    remainingToDeduct = Number((remainingToDeduct - deducted).toFixed(2));
  }

  return allocations;
}

/**
 * Builds prioritized clinical inventory alerts (critical first, then warnings).
 */
export function buildInventoryAlerts(
  items: InventoryItem[],
  batches: InventoryBatch[],
  warningDays: number = 30,
  referenceDate: Date = new Date()
): InventoryAlert[] {
  const alerts: InventoryAlert[] = [];
  const itemById = new Map(items.map((item) => [item.id, item]));

  for (const item of items) {
    if (!item.is_active) continue;
    if (item.current_stock <= 0) {
      alerts.push({
        id: `out-${item.id}`,
        severity: 'critical',
        kind: 'out_of_stock',
        itemId: item.id,
        itemName: item.name,
        currentStock: item.current_stock,
        minStock: item.min_stock,
        unit: item.unit,
      });
    } else if (item.current_stock <= item.min_stock) {
      alerts.push({
        id: `low-${item.id}`,
        severity: 'warning',
        kind: 'low_stock',
        itemId: item.id,
        itemName: item.name,
        currentStock: item.current_stock,
        minStock: item.min_stock,
        unit: item.unit,
      });
    }
  }

  for (const batch of sortBatchesFEFO(batches)) {
    if (batch.quantity <= 0) continue;
    const item = itemById.get(batch.item_id);
    if (!item || !item.is_active) continue;

    const days = getDaysUntilExpiration(batch.expiration_date, referenceDate);
    if (days < 0) {
      alerts.push({
        id: `exp-${batch.id}`,
        severity: 'critical',
        kind: 'expired_batch',
        itemId: item.id,
        itemName: item.name,
        batchId: batch.id,
        lotNumber: batch.lot_number,
        expirationDate: batch.expiration_date,
        daysUntilExpiration: days,
        currentStock: batch.quantity,
        unit: item.unit,
      });
    } else if (days <= warningDays) {
      alerts.push({
        id: `soon-${batch.id}`,
        severity: 'warning',
        kind: 'expiring_batch',
        itemId: item.id,
        itemName: item.name,
        batchId: batch.id,
        lotNumber: batch.lot_number,
        expirationDate: batch.expiration_date,
        daysUntilExpiration: days,
        currentStock: batch.quantity,
        unit: item.unit,
      });
    }
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'critical' ? -1 : 1;
    }
    return a.itemName.localeCompare(b.itemName);
  });
}

/**
 * Checks whether an ISO date/timestamp belongs to a specific year and 0-indexed month.
 */
export function isInMonth(isoDate: string, year: number, monthIndex: number): boolean {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return false;
  return date.getFullYear() === year && date.getMonth() === monthIndex;
}

/**
 * Calculates aggregate dashboard KPIs for the selected month.
 */
export function calculateInventorySummary(
  items: InventoryItem[],
  batches: InventoryBatch[],
  movements: StockMovement[],
  selectedYear: number,
  selectedMonth: number,
  warningDays: number = 30,
  referenceDate: Date = new Date()
): InventorySummary {
  const activeItems = items.filter((item) => item.is_active);
  const totalItems = activeItems.length;
  const totalUnits = activeItems.reduce((sum, item) => sum + item.current_stock, 0);
  const totalStockValue = activeItems.reduce(
    (sum, item) => sum + item.current_stock * item.unit_cost,
    0
  );

  const outOfStockCount = activeItems.filter((item) => item.current_stock <= 0).length;
  const lowStockCount = activeItems.filter(
    (item) => item.current_stock > 0 && item.current_stock <= item.min_stock
  ).length;

  const activeItemIds = new Set(activeItems.map((i) => i.id));
  const activeBatches = batches.filter((b) => activeItemIds.has(b.item_id) && b.quantity > 0);

  const expiredBatchCount = activeBatches.filter((b) => isBatchExpired(b, referenceDate)).length;
  const expiringSoonCount = activeBatches.filter((b) =>
    isBatchExpiringSoon(b, warningDays, referenceDate)
  ).length;

  const activeAlertsCount =
    outOfStockCount + lowStockCount + expiredBatchCount + expiringSoonCount;

  const monthMovements = movements.filter((m) =>
    isInMonth(m.performed_at, selectedYear, selectedMonth)
  );
  const monthlyInflows = monthMovements
    .filter((m) => m.type === 'in')
    .reduce((sum, m) => sum + m.quantity, 0);
  const monthlyOutflows = monthMovements
    .filter((m) => m.type === 'out' || m.type === 'expired')
    .reduce((sum, m) => sum + m.quantity, 0);
  const monthlyOutflowValue = monthMovements
    .filter((m) => m.type === 'out' || m.type === 'expired')
    .reduce((sum, m) => sum + m.quantity * m.unit_cost, 0);

  let healthScore = 100;
  if (totalItems > 0) {
    const criticalPenalty = (outOfStockCount + expiredBatchCount) * 18;
    const warningPenalty = (lowStockCount + expiringSoonCount) * 8;
    healthScore = Math.max(0, Math.min(100, Math.round(100 - (criticalPenalty + warningPenalty) / Math.max(1, totalItems / 4))));
  }

  return {
    totalItems,
    totalUnits: Number(totalUnits.toFixed(2)),
    totalStockValue: Number(totalStockValue.toFixed(2)),
    lowStockCount,
    outOfStockCount,
    expiringSoonCount,
    expiredBatchCount,
    activeAlertsCount,
    healthScore,
    monthlyInflows: Number(monthlyInflows.toFixed(2)),
    monthlyOutflows: Number(monthlyOutflows.toFixed(2)),
    monthlyOutflowValue: Number(monthlyOutflowValue.toFixed(2)),
  };
}
