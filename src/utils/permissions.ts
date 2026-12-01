import type {
  ClinicMember,
  DashboardTab,
  MovementType,
  RolePermissions,
  UserRole,
} from '../types';

const ADMIN_PERMISSIONS: RolePermissions = {
  canManageItems: true,
  canManageOperations: true,
  canManageCategories: true,
  canExecuteOperations: true,
  canRegisterStockIn: true,
  canRegisterStockOut: true,
  canRegisterAdjustments: true,
  canViewAnalytics: true,
  canManageSettings: true,
  canManageTeam: true,
  canManageDoctors: true,
  canManagePatients: true,
  canManageAppointments: true,
};

const OPERATOR_PERMISSIONS: RolePermissions = {
  canManageItems: false,
  canManageOperations: false,
  canManageCategories: false,
  canExecuteOperations: true,
  canRegisterStockIn: false,
  canRegisterStockOut: true,
  canRegisterAdjustments: false,
  canViewAnalytics: false,
  canManageSettings: false,
  canManageTeam: false,
  canManageDoctors: false,
  canManagePatients: true,
  canManageAppointments: true,
};

/**
 * Returns the capability matrix for the given clinic role.
 */
export function getRolePermissions(role: UserRole): RolePermissions {
  return role === 'admin' ? ADMIN_PERMISSIONS : OPERATOR_PERMISSIONS;
}

/**
 * Returns the movement types permitted for the given role.
 */
export function getAllowedMovementTypes(role: UserRole): MovementType[] {
  if (role === 'admin') {
    return ['in', 'out', 'adjustment', 'expired'];
  }
  return ['out'];
}

/**
 * Checks whether a dashboard tab is accessible for the given role.
 */
export function canAccessTab(role: UserRole, tab: DashboardTab): boolean {
  if (tab === 'insights') {
    return getRolePermissions(role).canViewAnalytics;
  }
  return true;
}

/**
 * Prevents removing or demoting the last remaining administrator of a clinic.
 */
export function canModifyAdminRole(
  members: ClinicMember[],
  targetMemberId: string,
  action: 'demote' | 'remove'
): boolean {
  const target = members.find((m) => m.id === targetMemberId);
  if (!target) return false;
  if (target.role !== 'admin') return true;

  const adminCount = members.filter((m) => m.role === 'admin').length;
  if (action === 'demote' || action === 'remove') {
    return adminCount > 1;
  }
  return true;
}

/**
 * Builds a pre-filled signup invite URL for a pending clinic member.
 */
export function buildInviteLink(email: string, origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const params = new URLSearchParams({
    email: email.trim().toLowerCase(),
    invite: '1',
  });
  return `${cleanOrigin}/signup?${params.toString()}`;
}
