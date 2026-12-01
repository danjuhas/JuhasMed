import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MonthPicker } from '../../src/components/MonthPicker';

describe('MonthPicker', () => {
  it('steps to previous and next month using arrow controls', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<MonthPicker year={2026} month={0} language="en" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(onChange).toHaveBeenCalledWith(2025, 11);

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(onChange).toHaveBeenCalledWith(2026, 1);
  });

  it('opens the month/year popover, switches year, and selects a month', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<MonthPicker year={2026} month={5} language="en" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: /June 2026/i }));
    expect(screen.getByRole('dialog', { name: 'Select month and year' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next year' }));
    expect(screen.getByText('2027')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Mar$/i }));
    expect(onChange).toHaveBeenCalledWith(2027, 2);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
