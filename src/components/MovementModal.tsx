import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal, SegmentedControl, Select } from './ui';
import type {
  InventoryBatch,
  InventoryItem,
  MovementType,
  NewMovementInput,
  SupportedLanguage,
} from '../types';
import { sortBatchesFEFO } from '../utils/stockCalculations';
import { formatShortDate } from '../utils/format';

interface MovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: InventoryItem[];
  batches: InventoryBatch[];
  initialType?: MovementType;
  allowedTypes?: MovementType[];
  initialItemId?: string;
  language: SupportedLanguage;
  onSubmit: (
    input: NewMovementInput
  ) => Promise<{ ok: true } | { ok: false; errorCode: string }>;
}

export function MovementModal({
  isOpen,
  onClose,
  items,
  batches,
  initialType = 'in',
  allowedTypes = ['in', 'out', 'adjustment', 'expired'],
  initialItemId,
  language,
  onSubmit,
}: MovementModalProps) {
  const { t } = useTranslation();
  const [type, setType] = useState<MovementType>(initialType);
  const [itemId, setItemId] = useState<string>(initialItemId ?? items[0]?.id ?? '');
  const [batchId, setBatchId] = useState<string>('');
  const [lotNumber, setLotNumber] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('0');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const safeType = allowedTypes.includes(initialType) ? initialType : allowedTypes[0] ?? 'out';
    setType(safeType);
    const resolvedItemId = initialItemId || items[0]?.id || '';
    setItemId(resolvedItemId);
    const selected = items.find((i) => i.id === resolvedItemId);
    setUnitCost(selected ? String(selected.unit_cost) : '0');
    setBatchId('');
    setLotNumber('');
    setExpirationDate('');
    setQuantity('1');
    setReason('');
    setNotes('');
    setError(null);
  }, [initialItemId, initialType, isOpen, items]);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === itemId) ?? null,
    [itemId, items]
  );

  const itemBatches = useMemo(
    () =>
      sortBatchesFEFO(batches.filter((b) => b.item_id === itemId && b.quantity > 0)),
    [batches, itemId]
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result = await onSubmit({
        item_id: itemId,
        batch_id: batchId || null,
        lot_number: type === 'in' ? lotNumber : undefined,
        expiration_date: type === 'in' ? expirationDate : undefined,
        type,
        quantity: Number(quantity),
        unit_cost: Number(unitCost),
        reason,
        notes,
      });

      if (!result.ok) {
        setError(t(`movements.errors.${result.errorCode}`));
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
      title={t('movements.newMovement')}
      subtitle={
        selectedItem
          ? `${selectedItem.name} • ${selectedItem.current_stock} ${selectedItem.unit}`
          : undefined
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            form="movement-form"
            variant={type === 'in' ? 'emerald' : type === 'out' || type === 'expired' ? 'danger' : 'primary'}
            isLoading={submitting}
          >
            {t('movements.submit')}
          </Button>
        </>
      }
    >
      <form id="movement-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {allowedTypes.length > 1 && (
          <SegmentedControl<MovementType>
            value={type}
            onChange={setType}
            className="w-full"
            options={allowedTypes.map((allowedType) => ({
              value: allowedType,
              label: t(`movements.types.${allowedType}`),
            }))}
          />
        )}

        <Select
          label={t('movements.item')}
          value={itemId}
          onChange={(e) => {
            const nextId = e.target.value;
            setItemId(nextId);
            setBatchId('');
            const found = items.find((i) => i.id === nextId);
            if (found) setUnitCost(String(found.unit_cost));
          }}
          options={[
            { value: '', label: t('movements.selectItem') },
            ...items
              .filter((i) => i.is_active)
              .map((i) => ({
                value: i.id,
                label: `${i.name} (${i.current_stock} ${i.unit})`,
              })),
          ]}
        />

        {type === 'in' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('movements.lotNumber')}
              placeholder="LOT-2026-01"
              value={lotNumber}
              onChange={(e) => setLotNumber(e.target.value)}
            />
            <Input
              label={t('movements.expirationDate')}
              type="date"
              value={expirationDate}
              onChange={(e) => setExpirationDate(e.target.value)}
            />
          </div>
        ) : (
          itemBatches.length > 0 && (
            <Select
              label={t('movements.batch')}
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              options={[
                { value: '', label: t('movements.autoFefo') },
                ...itemBatches.map((batch) => ({
                  value: batch.id,
                  label: `${batch.lot_number} — ${batch.quantity} ${selectedItem?.unit ?? ''} (${formatShortDate(batch.expiration_date, language)})`,
                })),
              ]}
            />
          )
        )}

        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t('movements.quantity')}
            type="number"
            step="any"
            min="0.01"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
          <Input
            label={t('movements.unitCost')}
            type="number"
            step="0.01"
            min="0"
            value={unitCost}
            onChange={(e) => setUnitCost(e.target.value)}
          />
        </div>

        <Input
          label={t('movements.reason')}
          placeholder={type === 'in' ? 'Reposição / NF' : 'Procedimento clínico'}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />

        <Input
          label={t('movements.notes')}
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
