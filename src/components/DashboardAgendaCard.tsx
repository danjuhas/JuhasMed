import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Play,
  Plus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card } from './ui';
import type {
  Appointment,
  AppointmentStatus,
  Doctor,
  InventoryBatch,
  InventoryItem,
  Operation,
  OperationItem,
  Patient,
  SemanticColor,
  SupportedLanguage,
} from '../types';
import { formatTimeHHMM, type DashboardCarePeriod } from '../utils/careCalculations';
import { formatShortDate } from '../utils/format';
import { getOperationAvailability } from '../utils/operationCalculations';

interface DashboardAgendaCardProps {
  period: DashboardCarePeriod;
  appointments: Appointment[];
  doctors: Doctor[];
  patients: Patient[];
  operations: Operation[];
  operationItems: OperationItem[];
  items: InventoryItem[];
  batches: InventoryBatch[];
  language: SupportedLanguage;
  canManageAppointments: boolean;
  onStartAppointment: (appointmentId: string) => void;
  onCompleteAppointment: (appointment: Appointment) => void;
  onOpenFullSchedule: () => void;
  onNewAppointment: () => void;
}

const STATUS_COLOR: Record<AppointmentStatus, SemanticColor> = {
  scheduled: 'sky',
  in_progress: 'amber',
  completed: 'emerald',
  cancelled: 'rose',
  no_show: 'rose',
};

export function DashboardAgendaCard({
  period,
  appointments,
  doctors,
  patients,
  operations,
  operationItems,
  items,
  batches,
  language,
  canManageAppointments,
  onStartAppointment,
  onCompleteAppointment,
  onOpenFullSchedule,
  onNewAppointment,
}: DashboardAgendaCardProps) {
  const { t } = useTranslation();

  const doctorById = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors]);
  const patientById = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const operationById = useMemo(() => new Map(operations.map((o) => [o.id, o])), [operations]);

  const opLinesByOpId = useMemo(() => {
    const map = new Map<string, OperationItem[]>();
    for (const line of operationItems) {
      const list = map.get(line.operation_id) ?? [];
      list.push(line);
      map.set(line.operation_id, list);
    }
    return map;
  }, [operationItems]);

  const visibleAppointments = useMemo(
    () => appointments.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show').slice(0, 6),
    [appointments]
  );

  const periodLabel = period === 'today' ? t('home.today') : t('home.thisWeek');

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            {t('home.upcomingCare')} • {periodLabel}
          </h2>
          <Badge color="sky" className="tabular-nums">
            {visibleAppointments.length}
          </Badge>
        </div>

        <button
          type="button"
          onClick={onOpenFullSchedule}
          className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 transition-colors hover:text-sky-300 cursor-pointer"
        >
          <span>{t('home.viewFullSchedule')}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {visibleAppointments.length === 0 ? (
        <div className="py-8 text-center">
          <CalendarClock className="mx-auto h-8 w-8 text-slate-600" />
          <p className="mt-2.5 text-sm font-medium text-slate-300">
            {t('home.noAppointmentsPeriod')}
          </p>
          {canManageAppointments && (
            <div className="mt-3">
              <Button
                variant="emerald"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={onNewAppointment}
              >
                {t('care.newAppointment')}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-700/70">
          {visibleAppointments.map((appt) => {
            const patient = appt.patient_id ? patientById.get(appt.patient_id) : null;
            const doctor = appt.doctor_id ? doctorById.get(appt.doctor_id) : null;
            const operation = appt.operation_id ? operationById.get(appt.operation_id) : null;
            const isActive = appt.status === 'scheduled' || appt.status === 'in_progress';

            const hasMissingSupply =
              isActive &&
              Boolean(appt.operation_id) &&
              getOperationAvailability(
                opLinesByOpId.get(appt.operation_id!) ?? [],
                items,
                batches
              ).status === 'unavailable';

            return (
              <div
                key={appt.id}
                className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex shrink-0 flex-col items-center rounded-xl border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-center tabular-nums">
                    <span className="text-xs font-bold text-sky-400">
                      {formatTimeHHMM(appt.scheduled_at)}
                    </span>
                    {period === 'week' && (
                      <span className="text-[10px] text-slate-400">
                        {formatShortDate(appt.scheduled_at, language).split(' ').slice(0, 2).join(' ')}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium text-slate-100">
                        {patient?.name ?? '-'}
                      </p>
                      <Badge color={STATUS_COLOR[appt.status]}>
                        {t(`care.status.${appt.status}`)}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      {doctor?.name ?? '-'}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {operation && (
                        <Badge color="purple">
                          <ClipboardList className="h-3 w-3" />
                          {operation.name}
                        </Badge>
                      )}
                      {hasMissingSupply && (
                        <Badge color="rose">
                          <AlertTriangle className="h-3 w-3" />
                          {t('home.missingSupplies')}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {canManageAppointments && isActive && (
                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                    {appt.status === 'scheduled' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<Play className="h-3.5 w-3.5 text-amber-400" />}
                        onClick={() => onStartAppointment(appt.id)}
                      >
                        {t('care.actions.start')}
                      </Button>
                    )}
                    <Button
                      variant="emerald"
                      size="sm"
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={() => onCompleteAppointment(appt)}
                    >
                      {t('care.actions.complete')}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
