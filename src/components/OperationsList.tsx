import { useMemo, useState } from 'react';
import { ClipboardList, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, ConfirmModal } from './ui';
import type {
  InventoryBatch,
  InventoryItem,
  Operation,
  OperationAvailability,
  OperationItem,
  SemanticColor,
  SupportedCurrency,
  SupportedLanguage,
} from '../types';
import {
  calculateOperationEstimatedCost,
  getOperationAvailability,
} from '../utils/operationCalculations';
import { formatCurrency } from '../utils/format';

interface OperationsListProps {
  operations: Operation[];
  operationItems: OperationItem[];
  items: InventoryItem[];
  batches: InventoryBatch[];
  language: SupportedLanguage;
  currency: SupportedCurrency;
  canManageOperations?: boolean;
  onAddOperation: () => void;
  onEditOperation: (operation: Operation) => void;
  onDeleteOperation: (operationId: string) => void;
  onExecuteOperation: (operationId: string) => void;
}

const AVAILABILITY_COLOR: Record<OperationAvailability, SemanticColor> = {
  ready: 'emerald',
  low_stock: 'amber',
  unavailable: 'rose',
};

export function OperationsList({
  operations,
  operationItems,
  items,
  batches,
  language,
  currency,
  canManageOperations = true,
  onAddOperation,
  onEditOperation,
  onDeleteOperation,
  onExecuteOperation,
}: OperationsListProps) {
  const { t } = useTranslation();
  const [pendingDeleteOp, setPendingDeleteOp] = useState<Operation | null>(null);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const linesByOp = useMemo(() => {
    const map = new Map<string, OperationItem[]>();
    for (const line of operationItems) {
      const list = map.get(line.operation_id) ?? [];
      list.push(line);
      map.set(line.operation_id, list);
    }
    return map;
  }, [operationItems]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-200">{t('operations.title')}</h2>
        {canManageOperations && (
          <Button
            variant="emerald"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={onAddOperation}
          >
            {t('operations.newOperation')}
          </Button>
        )}
      </div>

      {operations.length === 0 ? (
        <Card className="py-12 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-slate-600" />
          <h3 className="mt-3 text-sm font-semibold text-slate-200">
            {t('operations.emptyTitle')}
          </h3>
          <p className="mt-1 text-xs text-slate-400">{t('operations.emptyDescription')}</p>
          {canManageOperations && (
            <div className="mt-4">
              <Button
                variant="emerald"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={onAddOperation}
              >
                {t('operations.newOperation')}
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {operations.map((op) => {
            const lines = linesByOp.get(op.id) ?? [];
            const estimatedCost = calculateOperationEstimatedCost(lines, items);
            const availability = getOperationAvailability(lines, items, batches);

            return (
              <Card key={op.id} padding="sm" className="flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-100">{op.name}</h3>
                      {op.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">
                          {op.description}
                        </p>
                      )}
                    </div>
                    <Badge color={AVAILABILITY_COLOR[availability.status]}>
                      {t(`operations.status.${availability.status}`)}
                    </Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {lines.map((line) => {
                      const item = itemById.get(line.item_id);
                      const isMissing = availability.unavailableItemIds.includes(line.item_id);
                      return (
                        <Badge key={line.id} color={isMissing ? 'rose' : 'purple'}>
                          {line.default_quantity}x {item?.name ?? line.item_id}
                        </Badge>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-700/70 pt-3">
                  <div>
                    <p className="text-[11px] text-slate-400">{t('operations.estimatedCost')}</p>
                    <p className="text-sm font-bold text-slate-100 tabular-nums">
                      {formatCurrency(estimatedCost, language, currency)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canManageOperations && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditOperation(op)}
                          aria-label={`Edit ${op.name}`}
                          className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-700 hover:text-slate-100 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteOp(op)}
                          aria-label={`Delete ${op.name}`}
                          className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Play className="h-3.5 w-3.5" />}
                      onClick={() => onExecuteOperation(op.id)}
                    >
                      {t('operations.executeButton')}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(pendingDeleteOp)}
        onClose={() => setPendingDeleteOp(null)}
        title={t('confirm.deleteOperationTitle')}
        description={t('confirm.deleteOperationDesc', { name: pendingDeleteOp?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={() => {
          if (pendingDeleteOp) {
            onDeleteOperation(pendingDeleteOp.id);
          }
          setPendingDeleteOp(null);
        }}
      />
    </div>
  );
}
