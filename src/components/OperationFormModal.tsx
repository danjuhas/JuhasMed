import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal, Select } from './ui';
import type { InventoryItem, NewOperationInput, Operation, OperationItem } from '../types';

interface OperationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: InventoryItem[];
  editingOperation?: Operation | null;
  editingItems?: OperationItem[];
  onSave: (input: NewOperationInput, editingId?: string) => Promise<void>;
}

interface DraftLine {
  item_id: string;
  quantity: string;
}

export function OperationFormModal({
  isOpen,
  onClose,
  items,
  editingOperation,
  editingItems = [],
  onSave,
}: OperationFormModalProps) {
  const { t } = useTranslation();
  const activeItems = items.filter((item) => item.is_active);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingOperation) {
      setName(editingOperation.name);
      setDescription(editingOperation.description);
      setLines(
        editingItems.length > 0
          ? editingItems.map((line) => ({
              item_id: line.item_id,
              quantity: String(line.default_quantity),
            }))
          : [{ item_id: activeItems[0]?.id ?? '', quantity: '1' }]
      );
    } else {
      setName('');
      setDescription('');
      setLines([{ item_id: activeItems[0]?.id ?? '', quantity: '1' }]);
    }
  }, [activeItems.length, editingItems, editingOperation, isOpen]);

  const addLine = () => {
    const usedIds = new Set(lines.map((l) => l.item_id));
    const nextItem = activeItems.find((i) => !usedIds.has(i.id)) ?? activeItems[0];
    setLines((prev) => [...prev, { item_id: nextItem?.id ?? '', quantity: '1' }]);
  };

  const updateLine = (index: number, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const removeLine = (index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError(t('operations.errors.nameRequired'));
      return;
    }

    const validLines = lines
      .map((line) => ({
        item_id: line.item_id,
        default_quantity: Number(line.quantity),
      }))
      .filter((line) => line.item_id && Number.isFinite(line.default_quantity) && line.default_quantity > 0);

    if (validLines.length === 0) {
      setError(t('operations.errors.itemsRequired'));
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          name,
          description,
          items: validLines,
        },
        editingOperation?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingOperation ? t('operations.editOperation') : t('operations.newOperation')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="operation-form" variant="emerald" isLoading={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="operation-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <Input
          label={t('operations.fields.name')}
          placeholder={t('operations.fields.namePlaceholder')}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <Input
          label={t('operations.fields.description')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">
              {t('operations.fields.items')}
            </span>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addLine}
            >
              {t('operations.fields.addLine')}
            </Button>
          </div>

          <div className="space-y-2">
            {lines.map((line, index) => (
              <div
                key={`${index}-${line.item_id}`}
                className="flex items-end gap-2 rounded-xl border border-slate-700/80 bg-slate-900/50 p-2.5"
              >
                <div className="flex-1">
                  <Select
                    value={line.item_id}
                    onChange={(e) => updateLine(index, { item_id: e.target.value })}
                    options={[
                      { value: '', label: t('movements.selectItem') },
                      ...activeItems.map((item) => ({
                        value: item.id,
                        label: `${item.name} (${item.unit})`,
                      })),
                    ]}
                  />
                </div>
                <div className="w-24">
                  <Input
                    aria-label={t('operations.fields.quantity')}
                    type="number"
                    min="0.01"
                    step="any"
                    value={line.quantity}
                    onChange={(e) => updateLine(index, { quantity: e.target.value })}
                  />
                </div>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(index)}
                    aria-label="Remove supply"
                    className="mb-1 rounded-xl p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
