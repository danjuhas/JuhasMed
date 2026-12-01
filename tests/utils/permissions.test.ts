import { describe, expect, it } from 'vitest';
import type { ClinicMember } from '../../src/types';
import {
  buildInviteLink,
  canAccessTab,
  canModifyAdminRole,
  getAllowedMovementTypes,
  getRolePermissions,
} from '../../src/utils/permissions';

describe('permissions', () => {
  it('grants full capabilities to admin and restricts operator to execution and outflows', () => {
    const admin = getRolePermissions('admin');
    expect(admin.canManageItems).toBe(true);
    expect(admin.canManageOperations).toBe(true);
    expect(admin.canRegisterStockIn).toBe(true);
    expect(admin.canRegisterStockOut).toBe(true);
    expect(admin.canViewAnalytics).toBe(true);
    expect(admin.canManageTeam).toBe(true);

    const operator = getRolePermissions('operator');
    expect(operator.canManageItems).toBe(false);
    expect(operator.canManageOperations).toBe(false);
    expect(operator.canManageCategories).toBe(false);
    expect(operator.canRegisterStockIn).toBe(false);
    expect(operator.canRegisterAdjustments).toBe(false);
    expect(operator.canViewAnalytics).toBe(false);
    expect(operator.canManageTeam).toBe(false);
    expect(operator.canExecuteOperations).toBe(true);
    expect(operator.canRegisterStockOut).toBe(true);
    expect(operator.canManagePatients).toBe(true);
    expect(operator.canManageAppointments).toBe(true);
    expect(operator.canManageDoctors).toBe(false);
  });

  it('restricts allowed movement types and dashboard tabs per role', () => {
    expect(getAllowedMovementTypes('admin')).toEqual(['in', 'out', 'adjustment', 'expired']);
    expect(getAllowedMovementTypes('operator')).toEqual(['out']);

    expect(canAccessTab('admin', 'insights')).toBe(true);
    expect(canAccessTab('operator', 'insights')).toBe(false);
    expect(canAccessTab('operator', 'home')).toBe(true);
    expect(canAccessTab('operator', 'inventory')).toBe(true);
    expect(canAccessTab('operator', 'settings')).toBe(true);
  });

  it('prevents removing or demoting the last remaining clinic admin', () => {
    const singleAdminRoster: ClinicMember[] = [
      {
        id: 'm1',
        clinic_id: 'c1',
        user_id: 'u1',
        email: 'admin@clinic.com',
        display_name: 'Admin',
        role: 'admin',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'm2',
        clinic_id: 'c1',
        user_id: 'u2',
        email: 'nurse@clinic.com',
        display_name: 'Nurse',
        role: 'operator',
        created_at: '2026-01-01T00:00:00Z',
      },
    ];

    expect(canModifyAdminRole(singleAdminRoster, 'm1', 'demote')).toBe(false);
    expect(canModifyAdminRole(singleAdminRoster, 'm1', 'remove')).toBe(false);
    expect(canModifyAdminRole(singleAdminRoster, 'm2', 'remove')).toBe(true);

    const twoAdminsRoster: ClinicMember[] = [
      ...singleAdminRoster,
      {
        id: 'm3',
        clinic_id: 'c1',
        user_id: 'u3',
        email: 'admin2@clinic.com',
        display_name: 'Admin 2',
        role: 'admin',
        created_at: '2026-01-01T00:00:00Z',
      },
    ];

    expect(canModifyAdminRole(twoAdminsRoster, 'm1', 'demote')).toBe(true);
    expect(canModifyAdminRole(twoAdminsRoster, 'm1', 'remove')).toBe(true);
  });

  it('builds a normalized invite signup link with pre-filled email', () => {
    expect(buildInviteLink('  Nurse@Clinic.com ', 'https://app.juhasmed.com/')).toBe(
      'https://app.juhasmed.com/signup?email=nurse%40clinic.com&invite=1'
    );
  });
});
