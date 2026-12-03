import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../src/lib/i18n';
import { OperationsList } from '../../src/components/OperationsList';
import type { InventoryItem, Operation, OperationItem } from '../../src/types';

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
    unit_cost: 20,
    storage_location: 'A1',
    supplier: 'MedFar',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const operations: Operation[] = [
  {
    id: 'op-1',
    user_id: 'u1',
    name: 'Simple Suture',
    description: 'Outpatient kit',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const opItems: OperationItem[] = [
  {
    id: 'oi-1',
    user_id: 'u1',
    operation_id: 'op-1',
    item_id: 'item-1',
    default_quantity: 2,
    created_at: '2026-01-01T00:00:00Z',
  },
];

describe('OperationsList', () => {
  it('hides management controls for operators while preserving execution', async () => {
    const user = userEvent.setup();
    const onExecute = vi.fn();

    render(
      <OperationsList
        operations={operations}
        operationItems={opItems}
        items={items}
        batches={[]}
        language="en"
        currency="USD"
        canManageOperations={false}
        onAddOperation={vi.fn()}
        onEditOperation={vi.fn()}
        onDeleteOperation={vi.fn()}
        onExecuteOperation={onExecute}
      />
    );

    expect(screen.queryByRole('button', { name: 'Edit Simple Suture' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Simple Suture' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Execute|Executar/i }));
    expect(onExecute).toHaveBeenCalledWith('op-1');
  });

  it('requires ConfirmModal confirmation before deleting an operation as admin', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();

    render(
      <OperationsList
        operations={operations}
        operationItems={opItems}
        items={items}
        batches={[]}
        language="en"
        currency="USD"
        canManageOperations={true}
        onAddOperation={vi.fn()}
        onEditOperation={vi.fn()}
        onDeleteOperation={onDelete}
        onExecuteOperation={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Delete Simple Suture' }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /^(Delete|Excluir|Eliminar)$/i });
    await user.click(confirmBtn);
    expect(onDelete).toHaveBeenCalledWith('op-1');
  });
});
