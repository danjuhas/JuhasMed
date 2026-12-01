import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Input, Modal, Select } from './ui';
import type {
  InventoryBatch,
  InventoryItem,
  Operation,
  OperationItem,
  OperationItemOverride,
  SupportedCurrency,
  SupportedLanguage,
} from '../types';
import { formatCurrency } from '../utils/format';
import { isBatchExpired, sortBatchesFEFO } from '../utils/stockCalculations';
import type { OperationValidationError } from '../utils/operationCalculations';

interface ExecuteOperationModalProps {
  isOpen: boolean;
  onClose: () => void;
  operations: Operation[];
  operationItems: OperationItem[];
  items: InventoryItem[];
  batches: InventoryBatch[];
  initialOperationId?: string | null;
  initialNotes?: string;
  language: SupportedLanguage;
  currency: SupportedCurrency;
  onExecute: (
    operationId: string,
    overrides: OperationItemOverride[],
    notes: string
  ) => Promise<
    | { ok: true }
    | { ok: false; reason: 'not_found' | 'no_items_selected' | 'line_errors'; errors: OperationValidationError[] }
  >;
}

export function ExecuteOperationModal({
  isOpen,
  onClose,
  operations,
  operationItems,
  items,
  batches,
  initialOperationId,
  initialNotes = '',
  language,
  currency,
  onExecute,
}: ExecuteOperationModalProps) {
  const { t } = useTranslation();
  const [selectedOpId, setSelectedOpId] = useState<string>('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const activeOperations = useMemo(
    () => operations.filter((op) => op.is_active),
    [operations]
  );

  useEffect(() => {
    if (!isOpen) return;
    const resolvedId = initialOperationId || activeOperations[0]?.id || '';
    setSelectedOpId(resolvedId);
    setNotes(initialNotes);
    setError(null);
  }, [activeOperations, initialNotes, initialOperationId, isOpen]);

  const linkedItems = useMemo(
    () => operationItems.filter((line) => line.operation_id === selectedOpId),
    [operationItems, selectedOpId]
  );

  useEffect(() => {
    if (!isOpen) return;
    const initialMap: Record<string, number> = {};
    for (const line of linkedItems) {
      initialMap[line.item_id] = line.default_quantity;
    }
    setQuantities(initialMap);
    setError(null);
  }, [isOpen, linkedItems]);

  const totalCost = useMemo(() => {
    let sum = 0;
    for (const line of linkedItems) {
      const item = itemById.get(line.item_id);
      const qty = quantities[line.item_id] ?? 0;
      if (item && qty > 0) {
        sum += qty * item.unit_cost;
      }
    }
    return Number(sum.toFixed(2));
  }, [itemById, linkedItems, quantities]);

  const setQty = (itemId: string, nextValue: number) => {
    const safe = Number.isFinite(nextValue) ? Math.max(0, Number(nextValue.toFixed(2))) : 0;
    setQuantities((prev) => ({ ...prev, [itemId]: safe }));
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedOpId) return;
    setError(null);
    setSubmitting(true);

    try {
      const overrides: OperationItemOverride[] = linkedItems.map((line) => ({
        item_id: line.item_id,
        quantity: quantities[line.item_id] ?? 0,
      }));

      const result = await onExecute(selectedOpId, overrides, notes);
      if (!result.ok) {
        if (result.reason === 'no_items_selected') {
          setError(t('operations.errors.noItemsSelected'));
        } else if (result.errors.length > 0) {
          setError(
            t('operations.errors.insufficientStock', {
              items: result.errors.map((e) => e.itemName).join(', '),
            })
          );
        }
        return;
      }

      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('operations.reviewTitle')}
      subtitle={t('operations.reviewSubtitle')}
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400">{t('operations.totalExecutionCost')}</p>
            <p className="text-sm font-bold text-slate-100 tabular-nums">
              {formatCurrency(totalCost, language, currency)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="execute-operation-form"
              variant="emerald"
              isLoading={submitting}
              disabled={!selectedOpId || linkedItems.length === 0}
            >
              {t('operations.confirmExecution')}
            </Button>
          </div>
        </div>
      }
    >
      <form id="execute-operation-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <Select
          label={t('operations.executeOperation')}
          value={selectedOpId}
          onChange={(e) => setSelectedOpId(e.target.value)}
          options={[
            { value: '', label: t('operations.selectOperation') },
            ...activeOperations.map((op) => ({ value: op.id, label: op.name })),
          ]}
        />

        {linkedItems.length > 0 && (
          <div className="space-y-2.5">
            {linkedItems.map((line) => {
              const item = itemById.get(line.item_id);
              const qty = quantities[line.item_id] ?? 0;
              const isInsufficient = !item || qty > item.current_stock;
              const itemBatches = sortBatchesFEFO(
                batches.filter((b) => b.item_id === line.item_id && b.quantity > 0)
              );
              const hasExpiredLeadLot =
                qty > 0 && itemBatches.length > 0 && isBatchExpired(itemBatches[0]);

              return (
                <div
                  key={line.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    isInsufficient
                      ? 'border-rose-500/50 bg-rose-500/10'
                      : 'border-slate-700 bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-100">
                        {item?.name ?? line.item_id}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`tabular-nums ${
                            isInsufficient ? 'text-rose-300 font-medium' : 'text-slate-400'
                          }`}
                        >
                          {t('operations.availableStock', {
                            count: item ? item.current_stock : 0,
                            unit: item?.unit ?? '',
                          })}
                        </span>
                        {item && qty > 0 && (
                          <Badge color="slate" className="tabular-nums">
                            {formatCurrency(qty * item.unit_cost, language, currency)}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setQty(line.item_id, qty - 1)}
                        aria-label={`Decrease ${item?.name ?? 'item'}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        aria-label={`Quantity for ${item?.name ?? 'item'}`}
                        value={qty}
                        onChange={(e) => setQty(line.item_id, Number(e.target.value))}
                        className="w-16 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-center text-sm font-semibold text-slate-100 tabular-nums focus:border-sky-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setQty(line.item_id, qty + 1)}
                        aria-label={`Increase ${item?.name ?? 'item'}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {hasExpiredLeadLot && (
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>{t('operations.expiredLotWarning')}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <Input
          label={t('operations.fields.notes')}
          placeholder={t('operations.fields.notesPlaceholder')}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
