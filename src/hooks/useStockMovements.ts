import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  InventoryBatch,
  InventoryItem,
  NewMovementInput,
  StockMovement,
} from '../types';
import {
  allocateFEFOOutflow,
  applyStockDelta,
  validateStockOutflow,
} from '../utils/stockCalculations';
import { generateUuid } from '../utils/uuid';

const MOVEMENTS_KEY = 'juhasmed.movements';

interface UseStockMovementsParams {
  userId: string;
  items: InventoryItem[];
  batches: InventoryBatch[];
  onRefreshInventory: () => Promise<void>;
  onSyncLocalInventory: (nextItems: InventoryItem[], nextBatches: InventoryBatch[]) => void;
}

export function useStockMovements({
  userId,
  items,
  batches,
  onRefreshInventory,
  onSyncLocalInventory,
}: UseStockMovementsParams) {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMovements = useCallback(async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const { data } = await supabase
          .from('stock_movements')
          .select('*')
          .order('performed_at', { ascending: false });
        setMovements((data as StockMovement[]) ?? []);
        return;
      }

      if (typeof window !== 'undefined') {
        const raw = window.localStorage.getItem(MOVEMENTS_KEY);
        if (raw) {
          setMovements(JSON.parse(raw) as StockMovement[]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadMovements();
  }, [loadMovements]);

  const registerMovement = useCallback(
    async (
      input: NewMovementInput
    ): Promise<{ ok: true; movement: StockMovement } | { ok: false; errorCode: string }> => {
      const targetItem = items.find((item) => item.id === input.item_id);
      if (!targetItem) {
        return { ok: false, errorCode: 'selectItem' };
      }

      if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
        return { ok: false, errorCode: 'invalidQuantity' };
      }

      const itemBatches = batches.filter((b) => b.item_id === targetItem.id);
      const selectedBatch = input.batch_id
        ? itemBatches.find((b) => b.id === input.batch_id)
        : undefined;

      if (input.type === 'out' || input.type === 'expired') {
        const validation = validateStockOutflow(
          targetItem.current_stock,
          input.quantity,
          selectedBatch?.quantity
        );
        if (!validation.valid) {
          return {
            ok: false,
            errorCode:
              validation.reason === 'insufficient_batch'
                ? 'insufficientBatch'
                : validation.reason === 'insufficient_stock'
                  ? 'insufficientStock'
                  : 'invalidQuantity',
          };
        }
      }

      const now = new Date().toISOString();
      const performedAt = input.performed_at ?? now;
      const nextStock = applyStockDelta(targetItem.current_stock, input.type, input.quantity);

      let nextBatches = [...batches];
      let resolvedBatchId: string | null = selectedBatch?.id ?? null;

      if (input.type === 'in' && input.lot_number && input.expiration_date) {
        const normalizedLot = input.lot_number.trim().toUpperCase();
        const existing = itemBatches.find((b) => b.lot_number.toUpperCase() === normalizedLot);
        if (existing) {
          resolvedBatchId = existing.id;
          nextBatches = nextBatches.map((b) =>
            b.id === existing.id
              ? { ...b, quantity: Number((b.quantity + input.quantity).toFixed(2)) }
              : b
          );
        } else {
          const newBatch: InventoryBatch = {
            id: generateUuid(),
            user_id: userId,
            item_id: targetItem.id,
            lot_number: normalizedLot,
            expiration_date: input.expiration_date,
            quantity: input.quantity,
            created_at: now,
          };
          resolvedBatchId = newBatch.id;
          nextBatches.push(newBatch);
        }
      } else if (input.type === 'out' || input.type === 'expired') {
        if (selectedBatch) {
          nextBatches = nextBatches.map((b) =>
            b.id === selectedBatch.id
              ? { ...b, quantity: Math.max(0, Number((b.quantity - input.quantity).toFixed(2))) }
              : b
          );
        } else if (itemBatches.length > 0) {
          const allocations = allocateFEFOOutflow(itemBatches, input.quantity);
          if (allocations.length > 0) {
            resolvedBatchId = allocations[0].batchId;
            const remainingById = new Map(allocations.map((a) => [a.batchId, a.remaining]));
            nextBatches = nextBatches.map((b) =>
              remainingById.has(b.id) ? { ...b, quantity: remainingById.get(b.id)! } : b
            );
          }
        }
      }

      const newMovement: StockMovement = {
        id: generateUuid(),
        user_id: userId,
        item_id: targetItem.id,
        batch_id: resolvedBatchId,
        type: input.type,
        quantity: input.quantity,
        unit_cost: input.unit_cost >= 0 ? input.unit_cost : targetItem.unit_cost,
        reason: input.reason.trim(),
        notes: input.notes.trim(),
        performed_at: performedAt,
        created_at: now,
      };

      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        await supabase
          .from('inventory_items')
          .update({ current_stock: nextStock })
          .eq('id', targetItem.id);

        for (const batch of nextBatches.filter((b) => b.item_id === targetItem.id)) {
          await supabase.from('inventory_batches').upsert({
            id: batch.id,
            user_id: userId,
            item_id: batch.item_id,
            lot_number: batch.lot_number,
            expiration_date: batch.expiration_date,
            quantity: batch.quantity,
          });
        }

        const { data, error } = await supabase
          .from('stock_movements')
          .insert({
            user_id: userId,
            item_id: newMovement.item_id,
            batch_id: newMovement.batch_id,
            type: newMovement.type,
            quantity: newMovement.quantity,
            unit_cost: newMovement.unit_cost,
            reason: newMovement.reason,
            notes: newMovement.notes,
            performed_at: newMovement.performed_at,
          })
          .select()
          .single();

        if (error) throw error;
        await Promise.all([onRefreshInventory(), loadMovements()]);
        return { ok: true, movement: data as StockMovement };
      }

      const nextItems = items.map((item) =>
        item.id === targetItem.id ? { ...item, current_stock: nextStock } : item
      );
      onSyncLocalInventory(nextItems, nextBatches);

      setMovements((prev) => {
        const next = [newMovement, ...prev];
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(next));
        }
        return next;
      });

      return { ok: true, movement: newMovement };
    },
    [batches, items, loadMovements, onRefreshInventory, onSyncLocalInventory, userId]
  );

  const appendMovementsLocally = useCallback((added: StockMovement[]) => {
    setMovements((prev) => {
      const next = [...added, ...prev];
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(next));
      }
      return next;
    });
  }, []);

  return {
    movements,
    loading,
    refreshMovements: loadMovements,
    registerMovement,
    appendMovementsLocally,
  };
}
