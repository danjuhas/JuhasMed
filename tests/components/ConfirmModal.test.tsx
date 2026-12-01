import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../src/lib/i18n';
import { ConfirmModal } from '../../src/components/ui/ConfirmModal';

describe('ConfirmModal', () => {
  it('invokes onConfirm when confirmed and onClose when cancelled or dismissed via Escape', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ConfirmModal
        isOpen={true}
        onClose={onClose}
        onConfirm={onConfirm}
        title="Delete operation?"
        description="Are you sure you want to delete Simple Suture?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
      />
    );

    expect(screen.getByRole('dialog', { name: 'Delete operation?' })).toBeInTheDocument();
    expect(screen.getByText('Are you sure you want to delete Simple Suture?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
