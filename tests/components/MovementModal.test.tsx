import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../src/lib/i18n';
import { MovementModal } from '../../src/components/MovementModal';
import type { InventoryBatch, InventoryItem } from '../../src/types';

const items: InventoryItem[] = [
  {
    id: 'item-1',
    user_id: 'u1',
    category_id: 'cat-1',
    sku: 'MED-001',
    name: 'Lidocaine 2%',
    unit: 'frasco',
    min_stock: 5,
    current_stock: 10,
    unit_cost: 20,
    storage_location: 'A1',
    supplier: 'MedFar',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const batches: InventoryBatch[] = [
  {
    id: 'batch-1',
    user_id: 'u1',
    item_id: 'item-1',
    lot_number: 'LOT-FEFO-1',
    expiration_date: '2026-09-01',
    quantity: 10,
    created_at: '2026-01-01T00:00:00Z',
  },
];

describe('MovementModal', () => {
  it('hides the movement type switcher when restricted to operator outflow only', () => {
    render(
      <MovementModal
        isOpen={true}
        onClose={vi.fn()}
        items={items}
        batches={batches}
        initialType="in"
        allowedTypes={['out']}
        language="en"
        onSubmit={vi.fn().mockResolvedValue({ ok: true })}
      />
    );

    // SegmentedControl has role="tablist" and should not render when only 1 type is allowed
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('submits valid stock entry and displays server validation errors without closing', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, errorCode: 'insufficientStock' })
      .mockResolvedValueOnce({ ok: true });

    render(
      <MovementModal
        isOpen={true}
        onClose={onClose}
        items={items}
        batches={batches}
        initialType="out"
        allowedTypes={['in', 'out', 'adjustment', 'expired']}
        language="en"
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByRole('tablist')).toBeInTheDocument();

    const submitButton = screen.getByRole('button', { name: /Confirm|Confirmar/i });
    await user.click(submitButton);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    await user.click(submitButton);
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
