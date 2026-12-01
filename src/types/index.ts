export type ItemUnit = 'un' | 'cx' | 'ml' | 'frasco' | 'pct';

export type MovementType = 'in' | 'out' | 'adjustment' | 'expired';

export type StockStatus = 'ok' | 'low_stock' | 'out_of_stock' | 'expiring_soon' | 'expired';

export type SupportedLanguage = 'pt' | 'en' | 'es';

export type SupportedCurrency = 'BRL' | 'USD' | 'EUR';

export type UserRole = 'admin' | 'operator';

export interface ClinicMember {
  id: string;
  clinic_id: string;
  user_id: string | null;
  email: string;
  display_name: string;
  role: UserRole;
  created_at: string;
}

export interface RolePermissions {
  canManageItems: boolean;
  canManageOperations: boolean;
  canManageCategories: boolean;
  canExecuteOperations: boolean;
  canRegisterStockIn: boolean;
  canRegisterStockOut: boolean;
  canRegisterAdjustments: boolean;
  canViewAnalytics: boolean;
  canManageSettings: boolean;
  canManageTeam: boolean;
  canManageDoctors: boolean;
  canManagePatients: boolean;
  canManageAppointments: boolean;
}

export type AppointmentStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';

export interface Doctor {
  id: string;
  user_id: string;
  name: string;
  specialty: string;
  license_number: string;
  phone: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface Patient {
  id: string;
  user_id: string;
  name: string;
  phone: string;
  email: string;
  document_id: string;
  birth_date: string | null;
  notes: string;
  is_active: boolean;
  created_at: string;
}

export interface Appointment {
  id: string;
  user_id: string;
  patient_id: string | null;
  doctor_id: string | null;
  operation_id: string | null;
  scheduled_at: string; // ISO timestamp
  duration_minutes: number;
  status: AppointmentStatus;
  notes: string;
  created_at: string;
}

export interface NewDoctorInput {
  name: string;
  specialty: string;
  license_number: string;
  phone: string;
  email: string;
}

export interface NewPatientInput {
  name: string;
  phone: string;
  email: string;
  document_id: string;
  birth_date: string | null;
  notes: string;
}

export interface NewAppointmentInput {
  patient_id: string;
  doctor_id: string;
  operation_id: string | null;
  scheduled_at: string;
  duration_minutes: number;
  notes: string;
}

export type DashboardTab = 'home' | 'care' | 'inventory' | 'insights' | 'settings';

export type SemanticColor = 'emerald' | 'rose' | 'amber' | 'sky' | 'purple' | 'slate';

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: SemanticColor;
  icon: string;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  user_id: string;
  category_id: string | null;
  sku: string;
  name: string;
  unit: ItemUnit;
  min_stock: number;
  current_stock: number;
  unit_cost: number;
  storage_location: string;
  supplier: string;
  is_active: boolean;
  created_at: string;
}

export interface InventoryBatch {
  id: string;
  user_id: string;
  item_id: string;
  lot_number: string;
  expiration_date: string; // YYYY-MM-DD
  quantity: number;
  created_at: string;
}

export interface StockMovement {
  id: string;
  user_id: string;
  item_id: string;
  batch_id: string | null;
  operation_execution_id?: string | null;
  type: MovementType;
  quantity: number;
  unit_cost: number;
  reason: string;
  notes: string;
  performed_at: string; // ISO timestamp
  created_at: string;
}

export type OperationAvailability = 'ready' | 'low_stock' | 'unavailable';

export interface Operation {
  id: string;
  user_id: string;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
}

export interface OperationItem {
  id: string;
  user_id: string;
  operation_id: string;
  item_id: string;
  default_quantity: number;
  created_at: string;
}

export interface OperationExecution {
  id: string;
  user_id: string;
  operation_id: string | null;
  operation_name: string;
  total_cost: number;
  notes: string;
  performed_at: string;
  created_at: string;
}

export interface NewOperationInput {
  name: string;
  description: string;
  items: Array<{ item_id: string; default_quantity: number }>;
}

export interface OperationItemOverride {
  item_id: string;
  quantity: number;
}

export interface OperationStats {
  operationId: string | null;
  operationName: string;
  executionCount: number;
  totalCost: number;
  averageCost: number;
}

export interface InventoryAlert {
  id: string;
  severity: 'critical' | 'warning';
  kind: 'out_of_stock' | 'low_stock' | 'expired_batch' | 'expiring_batch';
  itemId: string;
  itemName: string;
  batchId?: string;
  lotNumber?: string;
  expirationDate?: string;
  daysUntilExpiration?: number;
  currentStock?: number;
  minStock?: number;
  unit?: ItemUnit;
}

export interface InventorySummary {
  totalItems: number;
  totalUnits: number;
  totalStockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiringSoonCount: number;
  expiredBatchCount: number;
  activeAlertsCount: number;
  healthScore: number; // 0 to 100
  monthlyInflows: number;
  monthlyOutflows: number;
  monthlyOutflowValue: number;
}

export type StockStatusFilter =
  | 'all'
  | StockStatus
  | 'low_or_out'
  | 'expiring_or_expired';

export interface InventoryFilters {
  search: string;
  categoryId: string;
  status: StockStatusFilter;
  movementType: 'all' | MovementType;
}

export interface NewItemInput {
  category_id: string | null;
  sku: string;
  name: string;
  unit: ItemUnit;
  min_stock: number;
  current_stock: number;
  unit_cost: number;
  storage_location: string;
  supplier: string;
  initial_lot_number?: string;
  initial_expiration_date?: string;
}

export interface NewMovementInput {
  item_id: string;
  batch_id?: string | null;
  lot_number?: string;
  expiration_date?: string;
  type: MovementType;
  quantity: number;
  unit_cost: number;
  reason: string;
  notes: string;
  performed_at?: string;
}
