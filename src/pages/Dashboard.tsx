import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUp,
  ArrowUpRight,
  BarChart3,
  Boxes,
  CalendarClock,
  ClipboardList,
  Filter,
  Home,
  Minus,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Stethoscope,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AnalyticsOverview } from '../components/AnalyticsOverview';
import { CareOverview } from '../components/CareOverview';
import { DashboardAgendaCard } from '../components/DashboardAgendaCard';
import { ExecuteOperationModal } from '../components/ExecuteOperationModal';
import { FilterModal } from '../components/FilterModal';
import { InventoryOverview } from '../components/InventoryOverview';
import { MobileNav } from '../components/MobileNav';
import { MonthPicker } from '../components/MonthPicker';
import { MovementModal } from '../components/MovementModal';
import { NotificationBell } from '../components/NotificationBell';
import { OperationFormModal } from '../components/OperationFormModal';
import { OperationsList } from '../components/OperationsList';
import { QuickAppointmentModal } from '../components/QuickAppointmentModal';
import { SettingsOverview } from '../components/SettingsOverview';
import { SummaryCards } from '../components/SummaryCards';
import { Badge, Button, Card, PullToRefresh, SegmentedControl } from '../components/ui';
import { usePreferences } from '../contexts/PreferencesContext';
import { useToast } from '../contexts/ToastContext';
import { useCare } from '../hooks/useCare';
import { useClinicMembers } from '../hooks/useClinicMembers';
import { useInventory } from '../hooks/useInventory';
import { useInventoryFilters } from '../hooks/useInventoryFilters';
import { useOperations } from '../hooks/useOperations';
import { useScrollThreshold } from '../hooks/useScrollThreshold';
import { useStockMovements } from '../hooks/useStockMovements';
import { isSupabaseConfigured } from '../lib/supabase';
import type { Appointment, DashboardTab, MovementType, Operation } from '../types';
import {
  calculateCarePeriodSummary,
  getAppointmentsForPeriod,
  type DashboardCarePeriod,
} from '../utils/careCalculations';
import { formatCurrency, formatQuantity, formatShortDate } from '../utils/format';
import { buildInviteLink, canAccessTab, getAllowedMovementTypes } from '../utils/permissions';
import { buildInventoryAlerts, calculateInventorySummary } from '../utils/stockCalculations';

const DESKTOP_TABS: Array<{ id: DashboardTab; icon: typeof Home; labelKey: string }> = [
  { id: 'home', icon: Home, labelKey: 'nav.home' },
  { id: 'care', icon: CalendarClock, labelKey: 'nav.care' },
  { id: 'inventory', icon: Boxes, labelKey: 'nav.inventory' },
  { id: 'insights', icon: BarChart3, labelKey: 'nav.insights' },
  { id: 'settings', icon: Settings, labelKey: 'nav.settings' },
];

export function Dashboard() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { language, currency, expiryWarningDays, setLanguage, setCurrency, setExpiryWarningDays } =
    usePreferences();

  const now = new Date();
  const [activeTab, setActiveTab] = useState<DashboardTab>('home');
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isFabMenuOpen, setIsFabMenuOpen] = useState(false);
  const fabContainerRef = useRef<HTMLDivElement>(null);
  const [carePeriod, setCarePeriod] = useState<DashboardCarePeriod>('week');
  const [isQuickApptOpen, setIsQuickApptOpen] = useState(false);

  useEffect(() => {
    if (!isFabMenuOpen) return;
    const handlePointerOutside = (event: MouseEvent | TouchEvent) => {
      if (
        fabContainerRef.current &&
        !fabContainerRef.current.contains(event.target as Node)
      ) {
        setIsFabMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFabMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerOutside);
    document.addEventListener('touchstart', handlePointerOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerOutside);
      document.removeEventListener('touchstart', handlePointerOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFabMenuOpen]);
  const [movementModalState, setMovementModalState] = useState<{
    isOpen: boolean;
    type: MovementType;
    itemId?: string;
  }>({ isOpen: false, type: 'in' });
  const [inventorySubTab, setInventorySubTab] = useState<'items' | 'operations'>('items');
  const [operationFormState, setOperationFormState] = useState<{
    isOpen: boolean;
    editing: Operation | null;
  }>({ isOpen: false, editing: null });
  const [executeModalState, setExecuteModalState] = useState<{
    isOpen: boolean;
    operationId: string | null;
    notes?: string;
  }>({ isOpen: false, operationId: null, notes: '' });
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);

  const showBackToTop = useScrollThreshold(240);

  const {
    role,
    permissions,
    members,
    currentUser,
    setDemoRole,
    updateCurrentUserName,
    addMember,
    updateMemberRole,
    removeMember,
  } = useClinicMembers();

  useEffect(() => {
    if (!canAccessTab(role, activeTab)) {
      setActiveTab('home');
    }
  }, [activeTab, role]);

  const allowedMovementTypes = useMemo(() => getAllowedMovementTypes(role), [role]);

  const {
    userId,
    categories,
    items,
    batches,
    refreshInventory,
    addCategory,
    deleteCategory,
    addItem,
    syncLocalState,
  } = useInventory(language);

  const { movements, refreshMovements, registerMovement, appendMovementsLocally } =
    useStockMovements({
      userId,
      items,
      batches,
      onRefreshInventory: refreshInventory,
      onSyncLocalInventory: syncLocalState,
    });

  const {
    operations,
    operationItems,
    executions,
    refreshOperations,
    saveOperation,
    deleteOperation,
    executeOperation,
  } = useOperations({
    userId,
    items,
    batches,
    onRefreshInventory: refreshInventory,
    onRefreshMovements: refreshMovements,
    onSyncLocalInventory: syncLocalState,
    onAppendMovementsLocally: appendMovementsLocally,
  });

  const {
    doctors,
    patients,
    appointments,
    refreshCare,
    saveDoctor,
    deactivateDoctor,
    savePatient,
    deactivatePatient,
    saveAppointment,
    updateAppointmentStatus,
  } = useCare(userId);

  const {
    filters,
    updateFilter,
    resetFilters,
    activeFilterCount,
    filteredItems,
    filteredMovements,
  } = useInventoryFilters({
    items,
    batches,
    movements,
    selectedYear,
    selectedMonth,
    expiryWarningDays,
  });

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const itemCountByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      if (item.is_active && item.category_id) {
        counts[item.category_id] = (counts[item.category_id] ?? 0) + 1;
      }
    }
    return counts;
  }, [items]);

  const alerts = useMemo(
    () => buildInventoryAlerts(items, batches, expiryWarningDays),
    [batches, expiryWarningDays, items]
  );

  const summary = useMemo(
    () =>
      calculateInventorySummary(
        items,
        batches,
        movements,
        selectedYear,
        selectedMonth,
        expiryWarningDays
      ),
    [batches, expiryWarningDays, items, movements, selectedMonth, selectedYear]
  );

  const periodAppointments = useMemo(
    () => getAppointmentsForPeriod(appointments, carePeriod),
    [appointments, carePeriod]
  );

  const careSummary = useMemo(
    () => calculateCarePeriodSummary(periodAppointments),
    [periodAppointments]
  );

  const doctorById = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors]);
  const patientById = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const handleCompleteFromHome = async (appt: Appointment) => {
    await updateAppointmentStatus(appt.id, 'completed');
    showToast(t('care.statusUpdated'), 'info');
    if (appt.operation_id) {
      const doctorName = appt.doctor_id ? doctorById.get(appt.doctor_id)?.name : '';
      const patientName = appt.patient_id ? patientById.get(appt.patient_id)?.name : '';
      const autoNotes = [patientName, doctorName].filter(Boolean).join(' • ');
      openExecuteOperationModal(appt.operation_id, autoNotes);
    }
  };

  const handleTabChange = (nextTab: DashboardTab) => {
    if (activeTab === 'inventory' && nextTab !== 'inventory') {
      resetFilters();
    }
    setActiveTab(nextTab);
  };

  const handleRefresh = async () => {
    await Promise.all([refreshInventory(), refreshMovements(), refreshOperations(), refreshCare()]);
  };

  const openMovementModal = (type: MovementType, itemId?: string) => {
    setIsFabMenuOpen(false);
    setMovementModalState({ isOpen: true, type, itemId });
  };

  const openExecuteOperationModal = (operationId: string | null = null, notes = '') => {
    setIsFabMenuOpen(false);
    setExecuteModalState({ isOpen: true, operationId, notes });
  };

  return (
    <div className="min-h-dvh bg-slate-900 pb-24 text-slate-100 md:pb-10">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 text-slate-950 shadow-lg shadow-emerald-500/20">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-slate-100 sm:text-base">
                  {t('app.name')}
                </h1>
                <Badge color={role === 'admin' ? 'purple' : 'sky'}>
                  <Shield className="h-3 w-3" />
                  {t(`roles.${role}`)}
                </Badge>
                {!isSupabaseConfigured && (
                  <Badge color="slate" className="hidden lg:inline-flex">
                    {t('app.demoBadge')}
                  </Badge>
                )}
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">{t('app.subtitle')}</p>
            </div>
          </div>

          {/* Centered Desktop Pill Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full border border-slate-700/80 bg-slate-800/90 p-1 md:flex"
          >
            {DESKTOP_TABS.filter((tab) => canAccessTab(role, tab.id)).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm'
                      : 'text-slate-300 hover:bg-slate-700/70 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t(tab.labelKey)}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2">
            <NotificationBell
              alerts={alerts}
              language={language}
              onSelectAlert={(itemId) => {
                setHighlightedItemId(itemId);
                setActiveTab('inventory');
              }}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <PullToRefresh onRefresh={handleRefresh}>
        <main className="mx-auto max-w-6xl space-y-5 px-4 py-5">
          {activeTab === 'home' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SegmentedControl<DashboardCarePeriod>
                  value={carePeriod}
                  onChange={setCarePeriod}
                  options={[
                    { value: 'today', label: t('home.today') },
                    { value: 'week', label: t('home.thisWeek') },
                  ]}
                />
                <div className="flex items-center gap-2">
                  {permissions.canManageAppointments && (
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<CalendarClock className="h-4 w-4 text-sky-400" />}
                      onClick={() => setIsQuickApptOpen(true)}
                      className="hidden sm:inline-flex"
                    >
                      {t('care.newAppointment')}
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<ClipboardList className="h-4 w-4" />}
                    onClick={() => openExecuteOperationModal(null)}
                    className="hidden sm:inline-flex"
                  >
                    {t('operations.executeOperation')}
                  </Button>
                  {permissions.canRegisterStockIn && (
                    <Button
                      variant="emerald"
                      size="sm"
                      leftIcon={<Plus className="h-4 w-4" />}
                      onClick={() => openMovementModal('in')}
                      className="hidden sm:inline-flex"
                    >
                      {t('movements.registerEntry')}
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Minus className="h-4 w-4" />}
                    onClick={() => openMovementModal('out')}
                    className="hidden sm:inline-flex"
                  >
                    {t('movements.registerExit')}
                  </Button>
                </div>
              </div>

              <SummaryCards
                summary={summary}
                careSummary={careSummary}
                expiryWarningDays={expiryWarningDays}
                language={language}
                currency={currency}
                onSelectLowStock={() => {
                  updateFilter('status', 'low_or_out');
                  setInventorySubTab('items');
                  setActiveTab('inventory');
                }}
                onSelectExpiringSoon={() => {
                  updateFilter('status', 'expiring_or_expired');
                  setInventorySubTab('items');
                  setActiveTab('inventory');
                }}
                onSelectCareSchedule={() => setActiveTab('care')}
              />

              {/* Upcoming Care / Appointments Command Widget */}
              <DashboardAgendaCard
                period={carePeriod}
                appointments={periodAppointments}
                doctors={doctors}
                patients={patients}
                operations={operations}
                operationItems={operationItems}
                items={items}
                batches={batches}
                language={language}
                canManageAppointments={permissions.canManageAppointments}
                onStartAppointment={(id) => {
                  void updateAppointmentStatus(id, 'in_progress').then(() => {
                    showToast(t('care.statusUpdated'), 'info');
                  });
                }}
                onCompleteAppointment={(appt) => void handleCompleteFromHome(appt)}
                onOpenFullSchedule={() => setActiveTab('care')}
                onNewAppointment={() => setIsQuickApptOpen(true)}
              />

              {/* Recent Movements Card */}
              <Card>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-100">
                      {t('movements.recentTitle')}
                    </h2>
                    <span className="text-xs text-slate-400 tabular-nums">
                      ({filteredMovements.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <MonthPicker
                      year={selectedYear}
                      month={selectedMonth}
                      language={language}
                      onChange={(year, month) => {
                        setSelectedYear(year);
                        setSelectedMonth(month);
                      }}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Filter className="h-4 w-4" />}
                      onClick={() => setIsFilterOpen(true)}
                    >
                      {t('common.filter')}
                      {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                    </Button>
                  </div>
                </div>

                {filteredMovements.length === 0 ? (
                  <div className="py-10 text-center">
                    <RefreshCw className="mx-auto h-8 w-8 text-slate-600" />
                    <p className="mt-2.5 text-sm font-medium text-slate-300">
                      {t('movements.emptyTitle')}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {t('movements.emptyDescription')}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-700/70">
                    {filteredMovements.map((movement) => {
                      const item = itemById.get(movement.item_id);
                      const isIn = movement.type === 'in';
                      const isOut = movement.type === 'out' || movement.type === 'expired';
                      return (
                        <div
                          key={movement.id}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                isIn
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : isOut
                                    ? 'bg-rose-500/15 text-rose-400'
                                    : 'bg-sky-500/15 text-sky-400'
                              }`}
                            >
                              {isIn ? (
                                <ArrowDownLeft className="h-4 w-4" />
                              ) : (
                                <ArrowUpRight className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-100">
                                {item?.name ?? movement.item_id}
                              </p>
                              <p className="truncate text-xs text-slate-400">
                                {formatShortDate(movement.performed_at, language)}
                                {movement.reason ? ` • ${movement.reason}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right tabular-nums">
                            <p
                              className={`text-sm font-semibold ${
                                isIn
                                  ? 'text-emerald-400'
                                  : isOut
                                    ? 'text-rose-400'
                                    : 'text-sky-300'
                              }`}
                            >
                              {isIn ? '+' : isOut ? '-' : ''}
                              {formatQuantity(movement.quantity, language)} {item?.unit ?? ''}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {formatCurrency(
                                movement.quantity * movement.unit_cost,
                                language,
                                currency
                              )}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </>
          )}

          {activeTab === 'care' && (
            <CareOverview
              doctors={doctors}
              patients={patients}
              appointments={appointments}
              operations={operations}
              permissions={permissions}
              language={language}
              onSaveDoctor={async (input, editingId) => {
                await saveDoctor(input, editingId);
                showToast(t('care.savedDoctor'), 'success');
              }}
              onDeactivateDoctor={async (doctorId) => {
                await deactivateDoctor(doctorId);
                showToast(t('care.deletedDoctor'), 'info');
              }}
              onSavePatient={async (input, editingId) => {
                await savePatient(input, editingId);
                showToast(t('care.savedPatient'), 'success');
              }}
              onDeactivatePatient={async (patientId) => {
                await deactivatePatient(patientId);
                showToast(t('care.deletedPatient'), 'info');
              }}
              onSaveAppointment={async (input, editingId) => {
                const res = await saveAppointment(input, editingId);
                if (res.ok) {
                  showToast(t('care.savedAppointment'), 'success');
                }
                return res;
              }}
              onUpdateAppointmentStatus={async (appointmentId, status) => {
                await updateAppointmentStatus(appointmentId, status);
                showToast(t('care.statusUpdated'), 'info');
              }}
              onCompleteWithOperation={(operationId, notes) => {
                openExecuteOperationModal(operationId, notes);
              }}
            />
          )}

          {activeTab === 'inventory' && (
            <div className="space-y-4">
              <SegmentedControl<'items' | 'operations'>
                value={inventorySubTab}
                onChange={setInventorySubTab}
                className="w-full sm:w-auto"
                options={[
                  { value: 'items', label: t('operations.tabItems') },
                  { value: 'operations', label: t('operations.tabOperations') },
                ]}
              />

              {inventorySubTab === 'items' ? (
                <InventoryOverview
                  items={filteredItems}
                  batches={batches}
                  categories={categories}
                  search={filters.search}
                  filters={filters}
                  activeFilterCount={activeFilterCount}
                  expiryWarningDays={expiryWarningDays}
                  language={language}
                  currency={currency}
                  canManageItems={permissions.canManageItems}
                  canRegisterStockIn={permissions.canRegisterStockIn}
                  highlightedItemId={highlightedItemId}
                  onClearHighlight={() => setHighlightedItemId(null)}
                  onClearFilter={(key) => updateFilter(key, 'all')}
                  onResetFilters={resetFilters}
                  onSearchChange={(val) => updateFilter('search', val)}
                  onOpenFilters={() => setIsFilterOpen(true)}
                  onQuickMovement={(type, itemId) => openMovementModal(type, itemId)}
                  onAddItem={async (input) => {
                    const created = await addItem(input);
                    showToast(t('inventory.itemCreated'), 'success');
                    return created;
                  }}
                />
              ) : (
                <OperationsList
                  operations={operations}
                  operationItems={operationItems}
                  items={items}
                  batches={batches}
                  language={language}
                  currency={currency}
                  canManageOperations={permissions.canManageOperations}
                  onAddOperation={() => setOperationFormState({ isOpen: true, editing: null })}
                  onEditOperation={(op) => setOperationFormState({ isOpen: true, editing: op })}
                  onDeleteOperation={(opId) => {
                    void deleteOperation(opId).then(() => {
                      showToast(t('operations.deleted'), 'info');
                    });
                  }}
                  onExecuteOperation={(opId) => openExecuteOperationModal(opId)}
                />
              )}
            </div>
          )}

          {activeTab === 'insights' && permissions.canViewAnalytics && (
            <AnalyticsOverview
              items={items}
              categories={categories}
              movements={movements}
              executions={executions}
              language={language}
              currency={currency}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsOverview
              categories={categories}
              itemCountByCategory={itemCountByCategory}
              language={language}
              currency={currency}
              expiryWarningDays={expiryWarningDays}
              role={role}
              permissions={permissions}
              members={members}
              currentUser={currentUser}
              showDemoRoleSwitcher={!isSupabaseConfigured}
              onChangeDemoRole={(nextRole) => {
                setDemoRole(nextRole);
                showToast(t('settings.preferencesSaved'), 'info');
              }}
              onUpdateCurrentUserName={async (nextName) => {
                await updateCurrentUserName(nextName);
                showToast(t('settings.profileUpdated'), 'success');
              }}
              onChangeLanguage={(lang) => {
                setLanguage(lang);
                showToast(t('settings.preferencesSaved'), 'success');
              }}
              onChangeCurrency={(nextCurrency) => {
                setCurrency(nextCurrency);
                showToast(t('settings.preferencesSaved'), 'success');
              }}
              onChangeExpiryWarningDays={(days) => {
                setExpiryWarningDays(days);
                showToast(t('settings.preferencesSaved'), 'success');
              }}
              onAddCategory={async (name, color) => {
                await addCategory(name, color);
                showToast(t('settings.categoryAdded'), 'success');
              }}
              onDeleteCategory={async (id) => {
                await deleteCategory(id);
                showToast(t('settings.categoryDeleted'), 'info');
              }}
              onAddMember={async (email, name, memberRole) => {
                const res = await addMember(email, name, memberRole);
                if (!res.ok) {
                  if (res.error === 'duplicate') {
                    showToast(t('settings.duplicateMemberError'), 'error');
                  }
                  return;
                }
                showToast(t('settings.memberAdded'), 'success');
              }}
              onCopyInviteLink={(email) => {
                const link = buildInviteLink(email, window.location.origin);
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(link).then(() => {
                    showToast(t('settings.inviteCopied'), 'success');
                  });
                } else {
                  showToast(link, 'info');
                }
              }}
              onUpdateMemberRole={async (memberId, nextRole) => {
                const res = await updateMemberRole(memberId, nextRole);
                if (!res.ok) {
                  showToast(t('settings.lastAdminError'), 'error');
                  return;
                }
                showToast(t('settings.memberUpdated'), 'success');
              }}
              onRemoveMember={async (memberId) => {
                const res = await removeMember(memberId);
                if (!res.ok) {
                  showToast(t('settings.lastAdminError'), 'error');
                  return;
                }
                showToast(t('settings.memberRemoved'), 'info');
              }}
            />
          )}
        </main>
      </PullToRefresh>

      {/* Scroll-aware Back to Top Button (positioned outside list cards) */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={t('app.backToTop')}
          className="fixed bottom-20 left-4 z-30 flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/95 px-3.5 py-2 text-xs font-medium text-slate-200 shadow-xl backdrop-blur-sm transition-colors hover:bg-slate-700 md:bottom-6 cursor-pointer"
        >
          <ArrowUp className="h-3.5 w-3.5 text-sky-400" />
          <span>{t('app.backToTop')}</span>
        </button>
      )}

      {/* Floating Action Button (FAB) for Quick Stock Entry / Exit */}
      <div
        ref={fabContainerRef}
        className="fixed right-4 bottom-20 z-30 flex flex-col items-end gap-2 md:bottom-6"
      >
        {isFabMenuOpen && (
          <div className="flex flex-col items-end gap-2">
            {permissions.canManageAppointments && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<CalendarClock className="h-4 w-4 text-sky-400" />}
                onClick={() => {
                  setIsFabMenuOpen(false);
                  setIsQuickApptOpen(true);
                }}
                className="!bg-slate-800 !border-slate-600 hover:!bg-slate-700 shadow-xl shadow-black/40"
              >
                {t('care.newAppointment')}
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              leftIcon={<ClipboardList className="h-4 w-4" />}
              onClick={() => openExecuteOperationModal(null)}
              className="shadow-xl shadow-black/40"
            >
              {t('operations.executeOperation')}
            </Button>
            {permissions.canRegisterStockIn && (
              <Button
                variant="emerald"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => openMovementModal('in')}
                className="shadow-xl shadow-black/40"
              >
                {t('movements.registerEntry')}
              </Button>
            )}
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Minus className="h-4 w-4" />}
              onClick={() => openMovementModal('out')}
              className="!bg-rose-600 !text-white !border-rose-500 hover:!bg-rose-500 active:!bg-rose-700 font-semibold shadow-xl shadow-black/40"
            >
              {t('movements.registerExit')}
            </Button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setIsFabMenuOpen((prev) => !prev)}
          aria-label={t('movements.newMovement')}
          aria-expanded={isFabMenuOpen}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-sky-500 text-slate-950 shadow-2xl shadow-emerald-500/30 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
        >
          <Plus className={`h-6 w-6 transition-transform ${isFabMenuOpen ? 'rotate-45' : ''}`} />
        </button>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNav
        activeTab={activeTab}
        onSelectTab={handleTabChange}
        canViewAnalytics={permissions.canViewAnalytics}
      />

      {/* Modals */}
      <FilterModal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        filters={filters}
        categories={categories}
        onChangeFilter={updateFilter}
        onReset={resetFilters}
      />

      <MovementModal
        isOpen={movementModalState.isOpen}
        onClose={() => setMovementModalState((prev) => ({ ...prev, isOpen: false }))}
        items={items}
        batches={batches}
        initialType={movementModalState.type}
        allowedTypes={allowedMovementTypes}
        initialItemId={movementModalState.itemId}
        language={language}
        onSubmit={async (input) => {
          const result = await registerMovement(input);
          if (result.ok) {
            showToast(t('movements.saved'), 'success');
          }
          return result;
        }}
      />

      <OperationFormModal
        isOpen={operationFormState.isOpen}
        onClose={() => setOperationFormState({ isOpen: false, editing: null })}
        items={items}
        editingOperation={operationFormState.editing}
        editingItems={
          operationFormState.editing
            ? operationItems.filter(
                (line) => line.operation_id === operationFormState.editing?.id
              )
            : []
        }
        onSave={async (input, editingId) => {
          await saveOperation(input, editingId);
          showToast(
            editingId ? t('operations.updated') : t('operations.created'),
            'success'
          );
        }}
      />

      <ExecuteOperationModal
        isOpen={executeModalState.isOpen}
        onClose={() => setExecuteModalState({ isOpen: false, operationId: null, notes: '' })}
        operations={operations}
        operationItems={operationItems}
        items={items}
        batches={batches}
        initialOperationId={executeModalState.operationId}
        initialNotes={executeModalState.notes}
        language={language}
        currency={currency}
        onExecute={async (operationId, overrides, notes) => {
          const result = await executeOperation(operationId, overrides, notes);
          if (result.ok) {
            showToast(t('operations.executed'), 'success');
          }
          return result;
        }}
      />

      <QuickAppointmentModal
        isOpen={isQuickApptOpen}
        onClose={() => setIsQuickApptOpen(false)}
        patients={patients}
        doctors={doctors}
        operations={operations}
        onSave={async (input) => {
          const res = await saveAppointment(input);
          if (res.ok) {
            showToast(t('care.savedAppointment'), 'success');
          }
          return res;
        }}
      />
    </div>
  );
}
