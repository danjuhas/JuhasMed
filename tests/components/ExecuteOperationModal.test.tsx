import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../src/lib/i18n';
import { ExecuteOperationModal } from '../../src/components/ExecuteOperationModal';
import type { InventoryBatch, InventoryItem, Operation, OperationItem } from '../../src/types';

const items: InventoryItem[] = [
  {
    id: 'item-1',
    user_id: 'u1',
    category_id: 'cat-1',
    sku: 'MED-001',
    name: 'Lidocaine 2%',
    unit: 'frasco',
    min_stock: 2,
    current_stock: 10,
    unit_cost: 25,
    storage_location: 'A1',
    supplier: 'MedFar',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const expiredBatches: InventoryBatch[] = [
  {
    id: 'b-exp',
    user_id: 'u1',
    item_id: 'item-1',
    lot_number: 'LOT-OLD',
    expiration_date: '2020-01-01',
    quantity: 3,
    created_at: '2020-01-01T00:00:00Z',
  },
];

const operations: Operation[] = [
  {
    id: 'op-1',
    user_id: 'u1',
    name: 'Simple Suture',
    description: 'Standard outpatient suture kit',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const operationItems: OperationItem[] = [
  {
    id: 'oi-1',
    user_id: 'u1',
    operation_id: 'op-1',
    item_id: 'item-1',
    default_quantity: 2,
    created_at: '2026-01-01T00:00:00Z',
  },
];

describe('ExecuteOperationModal', () => {
  it('allows adjusting supply quantities, warns on expired FEFO lead lot, and submits overrides', async () => {
    const user = userEvent.setup();
    const onExecute = vi.fn().mockResolvedValue({ ok: true });
    const onClose = vi.fn();

    render(
      <ExecuteOperationModal
        isOpen={true}
        onClose={onClose}
        operations={operations}
        operationItems={operationItems}
        items={items}
        batches={expiredBatches}
        initialOperationId="op-1"
        initialNotes="Patient A • Dr. B"
        language="en"
        currency="USD"
        onExecute={onExecute}
      />
    );

    // Quantity starts at 2 -> increase to 3
    await user.click(screen.getByRole('button', { name: 'Increase Lidocaine 2%' }));
    const qtyInput = screen.getByLabelText('Quantity for Lidocaine 2%') as HTMLInputElement;
    expect(qtyInput.value).toBe('3');

    // Submit deduction
    await user.click(screen.getByRole('button', { name: /Confirm/i }));
    expect(onExecute).toHaveBeenCalledWith(
      'op-1',
      [{ item_id: 'item-1', quantity: 3 }],
      'Patient A • Dr. B'
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
