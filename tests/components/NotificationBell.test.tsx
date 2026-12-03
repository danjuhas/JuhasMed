import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../src/lib/i18n';
import { NotificationBell } from '../../src/components/NotificationBell';
import type { InventoryAlert } from '../../src/types';

const alerts: InventoryAlert[] = [
  {
    id: 'alert-1',
    severity: 'critical',
    kind: 'out_of_stock',
    itemId: 'item-1',
    itemName: 'Chlorhexidine 0.5%',
    currentStock: 0,
    minStock: 5,
    unit: 'frasco',
  },
  {
    id: 'alert-2',
    severity: 'warning',
    kind: 'expiring_batch',
    itemId: 'item-2',
    itemName: 'Lidocaine 2%',
    lotNumber: 'LID-01',
    expirationDate: '2026-07-01',
    daysUntilExpiration: 12,
  },
];

describe('NotificationBell', () => {
  it('displays alert count badge, opens popover, and triggers onSelectAlert when clicked', async () => {
    const user = userEvent.setup();
    const onSelectAlert = vi.fn();

    render(
      <NotificationBell alerts={alerts} language="en" onSelectAlert={onSelectAlert} />
    );

    expect(screen.getByText('2')).toBeInTheDocument();

    const bellButton = screen.getByRole('button');
    await user.click(bellButton);

    expect(screen.getByText('Chlorhexidine 0.5%')).toBeInTheDocument();
    expect(screen.getByText('Lidocaine 2%')).toBeInTheDocument();

    await user.click(screen.getByText('Chlorhexidine 0.5%'));
    expect(onSelectAlert).toHaveBeenCalledWith('item-1');
  });
});
