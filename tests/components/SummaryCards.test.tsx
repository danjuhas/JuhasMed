import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../src/lib/i18n';
import { SummaryCards } from '../../src/components/SummaryCards';
import type { InventorySummary } from '../../src/types';

const summary: InventorySummary = {
  totalItems: 10,
  totalUnits: 100,
  totalStockValue: 2500,
  lowStockCount: 2,
  outOfStockCount: 1,
  expiringSoonCount: 3,
  expiredBatchCount: 1,
  activeAlertsCount: 7,
  healthScore: 68,
  monthlyInflows: 40,
  monthlyOutflows: 15,
  monthlyOutflowValue: 450,
};

describe('SummaryCards', () => {
  it('renders KPI metrics and routes clicks on Low Stock, Expiring Soon, and Appointments cards', async () => {
    const user = userEvent.setup();
    const onSelectLowStock = vi.fn();
    const onSelectExpiringSoon = vi.fn();
    const onSelectCareSchedule = vi.fn();

    render(
      <SummaryCards
        summary={summary}
        careSummary={{ total: 5, scheduled: 3, inProgress: 1, completed: 1, cancelled: 0 }}
        expiryWarningDays={30}
        language="en"
        currency="USD"
        onSelectLowStock={onSelectLowStock}
        onSelectExpiringSoon={onSelectExpiringSoon}
        onSelectCareSchedule={onSelectCareSchedule}
      />
    );

    expect(screen.getByText('68%')).toBeInTheDocument();
    // Low stock + out of stock = 3
    await user.click(screen.getByText('3'));
    expect(onSelectLowStock).toHaveBeenCalledTimes(1);

    // Expiring soon + expired = 4
    await user.click(screen.getByText('4'));
    expect(onSelectExpiringSoon).toHaveBeenCalledTimes(1);

    // Care period total = 5
    await user.click(screen.getByText('5'));
    expect(onSelectCareSchedule).toHaveBeenCalledTimes(1);
  });
});
