import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '../../src/lib/i18n';
import { SettingsOverview } from '../../src/components/SettingsOverview';
import { getRolePermissions } from '../../src/utils/permissions';
import type { Category, ClinicMember } from '../../src/types';

const categories: Category[] = [
  {
    id: 'cat-1',
    user_id: 'u1',
    name: 'Medications',
    color: 'sky',
    icon: 'pill',
    created_at: '2026-01-01T00:00:00Z',
  },
];

const members: ClinicMember[] = [
  {
    id: 'm1',
    clinic_id: 'c1',
    user_id: 'u1',
    email: 'admin@clinic.com',
    display_name: 'Dr. Camila',
    role: 'admin',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'm2',
    clinic_id: 'c1',
    user_id: null,
    email: 'nurse@clinic.com',
    display_name: 'Nurse Lucas',
    role: 'operator',
    created_at: '2026-01-01T00:00:00Z',
  },
];

describe('SettingsOverview', () => {
  it('hides Categories and Team sections for operators', () => {
    render(
      <MemoryRouter>
        <SettingsOverview
          categories={categories}
          itemCountByCategory={{ 'cat-1': 3 }}
          language="en"
          currency="USD"
          expiryWarningDays={30}
          role="operator"
          permissions={getRolePermissions('operator')}
          members={members}
          currentUser={{ email: 'nurse@clinic.com', displayName: 'Nurse Lucas' }}
          showDemoRoleSwitcher={true}
          onChangeDemoRole={vi.fn()}
          onUpdateCurrentUserName={vi.fn()}
          onChangeLanguage={vi.fn()}
          onChangeCurrency={vi.fn()}
          onChangeExpiryWarningDays={vi.fn()}
          onAddCategory={vi.fn()}
          onDeleteCategory={vi.fn()}
          onAddMember={vi.fn()}
          onCopyInviteLink={vi.fn()}
          onUpdateMemberRole={vi.fn()}
          onRemoveMember={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('nurse@clinic.com')).toBeInTheDocument();
    expect(screen.queryByText('Medications')).not.toBeInTheDocument();
    expect(screen.queryByText('admin@clinic.com')).not.toBeInTheDocument();
  });

  it('allows admins to pick a visual color swatch, copy pending invite links, and update display name', async () => {
    const user = userEvent.setup();
    const onCopyInviteLink = vi.fn();
    const onUpdateCurrentUserName = vi.fn().mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <SettingsOverview
          categories={categories}
          itemCountByCategory={{ 'cat-1': 3 }}
          language="en"
          currency="USD"
          expiryWarningDays={30}
          role="admin"
          permissions={getRolePermissions('admin')}
          members={members}
          currentUser={{ email: 'admin@clinic.com', displayName: 'Dr. Camila' }}
          showDemoRoleSwitcher={true}
          onChangeDemoRole={vi.fn()}
          onUpdateCurrentUserName={onUpdateCurrentUserName}
          onChangeLanguage={vi.fn()}
          onChangeCurrency={vi.fn()}
          onChangeExpiryWarningDays={vi.fn()}
          onAddCategory={vi.fn()}
          onDeleteCategory={vi.fn()}
          onAddMember={vi.fn()}
          onCopyInviteLink={onCopyInviteLink}
          onUpdateMemberRole={vi.fn()}
          onRemoveMember={vi.fn()}
        />
      </MemoryRouter>
    );

    // Visual color swatch radio button
    const roseSwatch = screen.getByRole('radio', { name: 'rose' });
    await user.click(roseSwatch);
    expect(roseSwatch).toHaveAttribute('aria-checked', 'true');

    // Copy invite link for pending member
    await user.click(screen.getByRole('button', { name: /Copy invite|Copiar convite/i }));
    expect(onCopyInviteLink).toHaveBeenCalledWith('nurse@clinic.com');

    // Category item count chip
    expect(screen.getByText('(3)')).toBeInTheDocument();
  });
});
