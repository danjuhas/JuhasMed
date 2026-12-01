import { useTranslation } from 'react-i18next';
import { Button, Modal, Select } from './ui';
import type { Category, InventoryFilters, MovementType, StockStatusFilter } from '../types';

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: InventoryFilters;
  categories: Category[];
  onChangeFilter: <K extends keyof InventoryFilters>(key: K, value: InventoryFilters[K]) => void;
  onReset: () => void;
}

export function FilterModal({
  isOpen,
  onClose,
  filters,
  categories,
  onChangeFilter,
  onReset,
}: FilterModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('filters.title')}
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              onReset();
              onClose();
            }}
          >
            {t('filters.reset')}
          </Button>
          <Button variant="primary" onClick={onClose}>
            {t('filters.apply')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select
          label={t('filters.movementType')}
          value={filters.movementType}
          onChange={(e) =>
            onChangeFilter('movementType', e.target.value as 'all' | MovementType)
          }
          options={[
            { value: 'all', label: t('filters.allTypes') },
            { value: 'in', label: t('movements.types.in') },
            { value: 'out', label: t('movements.types.out') },
            { value: 'adjustment', label: t('movements.types.adjustment') },
            { value: 'expired', label: t('movements.types.expired') },
          ]}
        />

        <Select
          label={t('filters.category')}
          value={filters.categoryId}
          onChange={(e) => onChangeFilter('categoryId', e.target.value)}
          options={[
            { value: 'all', label: t('filters.allCategories') },
            ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
          ]}
        />

        <Select
          label={t('filters.status')}
          value={filters.status}
          onChange={(e) => onChangeFilter('status', e.target.value as StockStatusFilter)}
          options={[
            { value: 'all', label: t('inventory.status.all') },
            { value: 'ok', label: t('inventory.status.ok') },
            { value: 'low_or_out', label: t('inventory.status.low_or_out') },
            { value: 'low_stock', label: t('inventory.status.low_stock') },
            { value: 'out_of_stock', label: t('inventory.status.out_of_stock') },
            { value: 'expiring_or_expired', label: t('inventory.status.expiring_or_expired') },
            { value: 'expiring_soon', label: t('inventory.status.expiring_soon') },
            { value: 'expired', label: t('inventory.status.expired') },
          ]}
        />
      </div>
    </Modal>
  );
}
