import { useCallback, useEffect, useState } from 'react';
import { createDemoOperationsSeed } from '../data/demoSeed';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  InventoryBatch,
  InventoryItem,
  NewOperationInput,
  Operation,
  OperationExecution,
  OperationItem,
  OperationItemOverride,
  StockMovement,
} from '../types';
import {
  validateOperationExecution,
  type OperationValidationError,
} from '../utils/operationCalculations';
import { allocateFEFOOutflow, applyStockDelta } from '../utils/stockCalculations';
import { generateUuid } from '../utils/uuid';

const STORAGE_KEYS = {
  operations: 'juhasmed.operations',
  operationItems: 'juhasmed.operation_items',
  executions: 'juhasmed.operation_executions',
};

function readLocal<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
}

interface UseOperationsParams {
  userId: string;
  items: InventoryItem[];
  batches: InventoryBatch[];
  onRefreshInventory: () => Promise<void>;
  onRefreshMovements: () => Promise<void>;
  onSyncLocalInventory: (nextItems: InventoryItem[], nextBatches: InventoryBatch[]) => void;
  onAppendMovementsLocally: (added: StockMovement[]) => void;
}

export function useOperations({
  userId,
  items,
  batches,
  onRefreshInventory,
  onRefreshMovements,
  onSyncLocalInventory,
  onAppendMovementsLocally,
}: UseOperationsParams) {
  const [operations, setOperations] = useState<Operation[]>([]);
  const [operationItems, setOperationItems] = useState<OperationItem[]>([]);
  const [executions, setExecutions] = useState<OperationExecution[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOperations = useCallback(async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const [opRes, opItemRes, execRes] = await Promise.all([
          supabase.from('operations').select('*').order('name'),
          supabase.from('operation_items').select('*'),
          supabase
            .from('operation_executions')
            .select('*')
            .order('performed_at', { ascending: false }),
        ]);

        setOperations((opRes.data as Operation[]) ?? []);
        setOperationItems((opItemRes.data as OperationItem[]) ?? []);
        setExecutions((execRes.data as OperationExecution[]) ?? []);
        return;
      }

      const storedOps = readLocal<Operation[]>(STORAGE_KEYS.operations);
      const storedOpItems = readLocal<OperationItem[]>(STORAGE_KEYS.operationItems);
      const storedExecs = readLocal<OperationExecution[]>(STORAGE_KEYS.executions);

      if (storedOps && storedOpItems && storedExecs) {
        setOperations(storedOps);
        setOperationItems(storedOpItems);
        setExecutions(storedExecs);
      } else {
        const seed = createDemoOperationsSeed();
        writeLocal(STORAGE_KEYS.operations, seed.operations);
        writeLocal(STORAGE_KEYS.operationItems, seed.operationItems);
        writeLocal(STORAGE_KEYS.executions, seed.executions);
        setOperations(seed.operations);
        setOperationItems(seed.operationItems);
        setExecutions(seed.executions);
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadOperations();
  }, [loadOperations]);

  const saveOperation = useCallback(
    async (input: NewOperationInput, editingOperationId?: string): Promise<Operation> => {
      const now = new Date().toISOString();
      const opId = editingOperationId ?? generateUuid();
      const cleanName = input.name.trim();
      const cleanDesc = input.description.trim();

      // Deduplicate item lines by item_id while keeping positive quantities
      const dedupedMap = new Map<string, number>();
      for (const line of input.items) {
        if (line.item_id && line.default_quantity > 0) {
          dedupedMap.set(
            line.item_id,
            Number(((dedupedMap.get(line.item_id) ?? 0) + line.default_quantity).toFixed(2))
          );
        }
      }

      const nextOp: Operation = {
        id: opId,
        user_id: userId,
        name: cleanName,
        description: cleanDesc,
        is_active: true,
        created_at: now,
      };

      const nextLines: OperationItem[] = Array.from(dedupedMap.entries()).map(
        ([item_id, default_quantity]) => ({
          id: generateUuid(),
          user_id: userId,
          operation_id: opId,
          item_id,
          default_quantity,
          created_at: now,
        })
      );

      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        let resolvedOpId = opId;
        if (editingOperationId) {
          const { error } = await supabase
            .from('operations')
            .update({ name: cleanName, description: cleanDesc })
            .eq('id', editingOperationId);
          if (error) throw error;
          await supabase.from('operation_items').delete().eq('operation_id', editingOperationId);
        } else {
          const { data, error } = await supabase
            .from('operations')
            .insert({
              user_id: userId,
              name: cleanName,
              description: cleanDesc,
              is_active: true,
            })
            .select()
            .single();
          if (error) throw error;
          resolvedOpId = (data as Operation).id;
        }

        if (nextLines.length > 0) {
          const { error: linesError } = await supabase.from('operation_items').insert(
            nextLines.map((line) => ({
              user_id: userId,
              operation_id: resolvedOpId,
              item_id: line.item_id,
              default_quantity: line.default_quantity,
            }))
          );
          if (linesError) throw linesError;
        }

        await loadOperations();
        return { ...nextOp, id: resolvedOpId };
      }

      setOperations((prev) => {
        const next = editingOperationId
          ? prev.map((op) =>
              op.id === editingOperationId
                ? { ...op, name: cleanName, description: cleanDesc }
                : op
            )
          : [nextOp, ...prev];
        writeLocal(STORAGE_KEYS.operations, next);
        return next;
      });

      setOperationItems((prev) => {
        const filtered = prev.filter((line) => line.operation_id !== opId);
        const next = [...filtered, ...nextLines];
        writeLocal(STORAGE_KEYS.operationItems, next);
        return next;
      });

      return nextOp;
    },
    [loadOperations, userId]
  );

  const deleteOperation = useCallback(
    async (operationId: string) => {
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const { error } = await supabase.from('operations').delete().eq('id', operationId);
        if (error) throw error;
      }

      setOperations((prev) => {
        const next = prev.filter((op) => op.id !== operationId);
        writeLocal(STORAGE_KEYS.operations, next);
        return next;
      });

      setOperationItems((prev) => {
        const next = prev.filter((line) => line.operation_id !== operationId);
        writeLocal(STORAGE_KEYS.operationItems, next);
        return next;
      });
    },
    [userId]
  );

  /**
   * Executes an operation atomically: validates all quantities first,
   * deducts stock and FEFO batches, logs an OperationExecution, and creates linked StockMovements.
   */
  const executeOperation = useCallback(
    async (
      operationId: string,
      overrides: OperationItemOverride[],
      notes = ''
    ): Promise<
      | { ok: true; execution: OperationExecution }
      | { ok: false; reason: 'not_found' | 'no_items_selected' | 'line_errors'; errors: OperationValidationError[] }
    > => {
      const operation = operations.find((op) => op.id === operationId);
      if (!operation) {
        return { ok: false, reason: 'not_found', errors: [] };
      }

      const validation = validateOperationExecution(overrides, items);
      if (!validation.valid) {
        return {
          ok: false,
          reason: validation.reason ?? 'line_errors',
          errors: validation.errors,
        };
      }

      const now = new Date().toISOString();
      const executionId = generateUuid();
      const positiveOverrides = overrides.filter((entry) => entry.quantity > 0);
      const itemById = new Map(items.map((item) => [item.id, item]));

      let nextItems = [...items];
      let nextBatches = [...batches];
      const createdMovements: StockMovement[] = [];
      let totalCost = 0;

      for (const entry of positiveOverrides) {
        const targetItem = itemById.get(entry.item_id)!;
        const nextStock = applyStockDelta(targetItem.current_stock, 'out', entry.quantity);
        totalCost += entry.quantity * targetItem.unit_cost;

        nextItems = nextItems.map((item) =>
          item.id === targetItem.id ? { ...item, current_stock: nextStock } : item
        );

        const itemBatches = nextBatches.filter(
          (b) => b.item_id === targetItem.id && b.quantity > 0
        );
        let primaryBatchId: string | null = null;

        if (itemBatches.length > 0) {
          const allocations = allocateFEFOOutflow(itemBatches, entry.quantity);
          if (allocations.length > 0) {
            primaryBatchId = allocations[0].batchId;
            const remainingById = new Map(allocations.map((a) => [a.batchId, a.remaining]));
            nextBatches = nextBatches.map((b) =>
              remainingById.has(b.id) ? { ...b, quantity: remainingById.get(b.id)! } : b
            );
          }
        }

        createdMovements.push({
          id: generateUuid(),
          user_id: userId,
          item_id: targetItem.id,
          batch_id: primaryBatchId,
          operation_execution_id: executionId,
          type: 'out',
          quantity: entry.quantity,
          unit_cost: targetItem.unit_cost,
          reason: operation.name,
          notes: notes.trim(),
          performed_at: now,
          created_at: now,
        });
      }

      const execution: OperationExecution = {
        id: executionId,
        user_id: userId,
        operation_id: operation.id,
        operation_name: operation.name,
        total_cost: Number(totalCost.toFixed(2)),
        notes: notes.trim(),
        performed_at: now,
        created_at: now,
      };

      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const { data: execData, error: execError } = await supabase
          .from('operation_executions')
          .insert({
            user_id: userId,
            operation_id: operation.id,
            operation_name: operation.name,
            total_cost: execution.total_cost,
            notes: execution.notes,
            performed_at: execution.performed_at,
          })
          .select()
          .single();
        if (execError) throw execError;
        const savedExec = execData as OperationExecution;

        for (const entry of positiveOverrides) {
          const updatedItem = nextItems.find((i) => i.id === entry.item_id)!;
          await supabase
            .from('inventory_items')
            .update({ current_stock: updatedItem.current_stock })
            .eq('id', updatedItem.id);

          const touchedBatches = nextBatches.filter((b) => b.item_id === entry.item_id);
          for (const batch of touchedBatches) {
            await supabase
              .from('inventory_batches')
              .update({ quantity: batch.quantity })
              .eq('id', batch.id);
          }
        }

        await supabase.from('stock_movements').insert(
          createdMovements.map((m) => ({
            user_id: userId,
            item_id: m.item_id,
            batch_id: m.batch_id,
            operation_execution_id: savedExec.id,
            type: m.type,
            quantity: m.quantity,
            unit_cost: m.unit_cost,
            reason: m.reason,
            notes: m.notes,
            performed_at: m.performed_at,
          }))
        );

        await Promise.all([onRefreshInventory(), onRefreshMovements(), loadOperations()]);
        return { ok: true, execution: savedExec };
      }

      onSyncLocalInventory(nextItems, nextBatches);
      onAppendMovementsLocally(createdMovements);
      setExecutions((prev) => {
        const next = [execution, ...prev];
        writeLocal(STORAGE_KEYS.executions, next);
        return next;
      });

      return { ok: true, execution };
    },
    [
      batches,
      items,
      loadOperations,
      onAppendMovementsLocally,
      onRefreshInventory,
      onRefreshMovements,
      onSyncLocalInventory,
      operations,
      userId,
    ]
  );

  return {
    operations,
    operationItems,
    executions,
    loading,
    refreshOperations: loadOperations,
    saveOperation,
    deleteOperation,
    executeOperation,
  };
}
