import { useMemo, useState, type FormEvent } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Mail,
  Pencil,
  Phone,
  Play,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, ConfirmModal, Input, Modal, SegmentedControl, Select } from './ui';
import type {
  Appointment,
  AppointmentStatus,
  Doctor,
  NewAppointmentInput,
  NewDoctorInput,
  NewPatientInput,
  Operation,
  Patient,
  RolePermissions,
  SemanticColor,
  SupportedLanguage,
} from '../types';
import { filterAppointments, formatTimeHHMM, toLocalDateKey } from '../utils/careCalculations';
import { formatShortDate } from '../utils/format';

interface CareOverviewProps {
  doctors: Doctor[];
  patients: Patient[];
  appointments: Appointment[];
  operations: Operation[];
  permissions: RolePermissions;
  language: SupportedLanguage;
  onSaveDoctor: (input: NewDoctorInput, editingId?: string) => Promise<void>;
  onDeactivateDoctor: (doctorId: string) => Promise<void>;
  onSavePatient: (input: NewPatientInput, editingId?: string) => Promise<void>;
  onDeactivatePatient: (patientId: string) => Promise<void>;
  onSaveAppointment: (
    input: NewAppointmentInput,
    editingId?: string
  ) => Promise<{ ok: true } | { ok: false; error: 'conflict' }>;
  onUpdateAppointmentStatus: (appointmentId: string, status: AppointmentStatus) => Promise<void>;
  onCompleteWithOperation: (operationId: string, notes: string) => void;
}

type CareSubTab = 'appointments' | 'patients' | 'doctors';

const STATUS_COLOR: Record<AppointmentStatus, SemanticColor> = {
  scheduled: 'sky',
  in_progress: 'amber',
  completed: 'emerald',
  cancelled: 'rose',
  no_show: 'rose',
};

function getTodayKey(): string {
  return toLocalDateKey(new Date().toISOString());
}

export function CareOverview({
  doctors,
  patients,
  appointments,
  operations,
  permissions,
  language,
  onSaveDoctor,
  onDeactivateDoctor,
  onSavePatient,
  onDeactivatePatient,
  onSaveAppointment,
  onUpdateAppointmentStatus,
  onCompleteWithOperation,
}: CareOverviewProps) {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState<CareSubTab>('appointments');

  // Schedule filters
  const [dateFilter, setDateFilter] = useState<string>(getTodayKey());
  const [doctorFilter, setDoctorFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [patientSearch, setPatientSearch] = useState('');

  // Active lists
  const activeDoctors = useMemo(() => doctors.filter((d) => d.is_active), [doctors]);
  const activePatients = useMemo(() => patients.filter((p) => p.is_active), [patients]);
  const activeOperations = useMemo(() => operations.filter((o) => o.is_active), [operations]);

  const doctorById = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors]);
  const patientById = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const operationById = useMemo(() => new Map(operations.map((o) => [o.id, o])), [operations]);

  const filteredAppointments = useMemo(
    () =>
      filterAppointments(appointments, {
        dateKey: dateFilter || undefined,
        doctorId: doctorFilter,
        status: statusFilter,
      }),
    [appointments, dateFilter, doctorFilter, statusFilter]
  );

  const filteredPatients = useMemo(() => {
    const query = patientSearch.trim().toLowerCase();
    if (!query) return activePatients;
    return activePatients.filter((p) =>
      `${p.name} ${p.phone} ${p.email} ${p.document_id}`.toLowerCase().includes(query)
    );
  }, [activePatients, patientSearch]);

  // Appointment modal state
  const [isApptModalOpen, setIsApptModalOpen] = useState(false);
  const [editingApptId, setEditingApptId] = useState<string | null>(null);
  const [apptPatientId, setApptPatientId] = useState('');
  const [apptDoctorId, setApptDoctorId] = useState('');
  const [apptOperationId, setApptOperationId] = useState('');
  const [apptDate, setApptDate] = useState(getTodayKey());
  const [apptTime, setApptTime] = useState('09:00');
  const [apptDuration, setApptDuration] = useState('30');
  const [apptNotes, setApptNotes] = useState('');
  const [apptError, setApptError] = useState<string | null>(null);
  const [savingAppt, setSavingAppt] = useState(false);

  // Patient modal state
  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);
  const [patName, setPatName] = useState('');
  const [patPhone, setPatPhone] = useState('');
  const [patEmail, setPatEmail] = useState('');
  const [patDocId, setPatDocId] = useState('');
  const [patBirthDate, setPatBirthDate] = useState('');
  const [patNotes, setPatNotes] = useState('');
  const [savingPatient, setSavingPatient] = useState(false);

  // Doctor modal state
  const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
  const [editingDoctorId, setEditingDoctorId] = useState<string | null>(null);
  const [docName, setDocName] = useState('');
  const [docSpecialty, setDocSpecialty] = useState('');
  const [docLicense, setDocLicense] = useState('');
  const [docPhone, setDocPhone] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [savingDoctor, setSavingDoctor] = useState(false);

  // Unified confirmation state for patient/doctor deactivation & appointment cancellation
  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: 'patient'; id: string; name: string }
    | { kind: 'doctor'; id: string; name: string }
    | { kind: 'appointment'; id: string; patientName: string; time: string }
    | null
  >(null);
  const [confirming, setConfirming] = useState(false);

  const openNewAppointment = (presetPatientId?: string) => {
    setEditingApptId(null);
    setApptPatientId(presetPatientId ?? activePatients[0]?.id ?? '');
    setApptDoctorId(activeDoctors[0]?.id ?? '');
    setApptOperationId('');
    setApptDate(dateFilter || getTodayKey());
    setApptTime('10:00');
    setApptDuration('30');
    setApptNotes('');
    setApptError(null);
    setIsApptModalOpen(true);
  };

  const openEditAppointment = (appt: Appointment) => {
    setEditingApptId(appt.id);
    setApptPatientId(appt.patient_id ?? '');
    setApptDoctorId(appt.doctor_id ?? '');
    setApptOperationId(appt.operation_id ?? '');
    setApptDate(toLocalDateKey(appt.scheduled_at));
    setApptTime(formatTimeHHMM(appt.scheduled_at));
    setApptDuration(String(appt.duration_minutes));
    setApptNotes(appt.notes);
    setApptError(null);
    setIsApptModalOpen(true);
  };

  const handleSaveAppointment = async (event: FormEvent) => {
    event.preventDefault();
    setApptError(null);
    if (!apptPatientId || !apptDoctorId || !apptDate || !apptTime) {
      setApptError(t('care.requiredFields'));
      return;
    }

    const [year, month, day] = apptDate.split('-').map(Number);
    const [hour, minute] = apptTime.split(':').map(Number);
    const scheduledIso = new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();

    setSavingAppt(true);
    try {
      const result = await onSaveAppointment(
        {
          patient_id: apptPatientId,
          doctor_id: apptDoctorId,
          operation_id: apptOperationId || null,
          scheduled_at: scheduledIso,
          duration_minutes: Number(apptDuration) || 30,
          notes: apptNotes,
        },
        editingApptId ?? undefined
      );
      if (!result.ok) {
        setApptError(t('care.conflictError'));
        return;
      }
      setIsApptModalOpen(false);
    } finally {
      setSavingAppt(false);
    }
  };

  const handleCompleteAppointment = async (appt: Appointment) => {
    await onUpdateAppointmentStatus(appt.id, 'completed');
    if (appt.operation_id) {
      const doctorName = appt.doctor_id ? doctorById.get(appt.doctor_id)?.name : '';
      const patientName = appt.patient_id ? patientById.get(appt.patient_id)?.name : '';
      const autoNotes = [patientName, doctorName].filter(Boolean).join(' • ');
      onCompleteWithOperation(appt.operation_id, autoNotes);
    }
  };

  const openNewPatient = () => {
    setEditingPatientId(null);
    setPatName('');
    setPatPhone('');
    setPatEmail('');
    setPatDocId('');
    setPatBirthDate('');
    setPatNotes('');
    setIsPatientModalOpen(true);
  };

  const openEditPatient = (patient: Patient) => {
    setEditingPatientId(patient.id);
    setPatName(patient.name);
    setPatPhone(patient.phone);
    setPatEmail(patient.email);
    setPatDocId(patient.document_id);
    setPatBirthDate(patient.birth_date ?? '');
    setPatNotes(patient.notes);
    setIsPatientModalOpen(true);
  };

  const handleSavePatient = async (event: FormEvent) => {
    event.preventDefault();
    if (!patName.trim()) return;
    setSavingPatient(true);
    try {
      await onSavePatient(
        {
          name: patName,
          phone: patPhone,
          email: patEmail,
          document_id: patDocId,
          birth_date: patBirthDate || null,
          notes: patNotes,
        },
        editingPatientId ?? undefined
      );
      setIsPatientModalOpen(false);
    } finally {
      setSavingPatient(false);
    }
  };

  const openNewDoctor = () => {
    setEditingDoctorId(null);
    setDocName('');
    setDocSpecialty('');
    setDocLicense('');
    setDocPhone('');
    setDocEmail('');
    setIsDoctorModalOpen(true);
  };

  const openEditDoctor = (doctor: Doctor) => {
    setEditingDoctorId(doctor.id);
    setDocName(doctor.name);
    setDocSpecialty(doctor.specialty);
    setDocLicense(doctor.license_number);
    setDocPhone(doctor.phone);
    setDocEmail(doctor.email);
    setIsDoctorModalOpen(true);
  };

  const handleSaveDoctor = async (event: FormEvent) => {
    event.preventDefault();
    if (!docName.trim()) return;
    setSavingDoctor(true);
    try {
      await onSaveDoctor(
        {
          name: docName,
          specialty: docSpecialty,
          license_number: docLicense,
          phone: docPhone,
          email: docEmail,
        },
        editingDoctorId ?? undefined
      );
      setIsDoctorModalOpen(false);
    } finally {
      setSavingDoctor(false);
    }
  };

  const todayKey = getTodayKey();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<CareSubTab>
          value={subTab}
          onChange={setSubTab}
          className="w-full sm:w-auto"
          options={[
            { value: 'appointments', label: t('care.tabs.appointments') },
            { value: 'patients', label: t('care.tabs.patients') },
            { value: 'doctors', label: t('care.tabs.doctors') },
          ]}
        />

        {subTab === 'appointments' && permissions.canManageAppointments && (
          <Button
            variant="emerald"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => openNewAppointment()}
          >
            {t('care.newAppointment')}
          </Button>
        )}
        {subTab === 'patients' && permissions.canManagePatients && (
          <Button
            variant="emerald"
            size="md"
            leftIcon={<UserPlus className="h-4 w-4" />}
            onClick={openNewPatient}
          >
            {t('care.newPatient')}
          </Button>
        )}
        {subTab === 'doctors' && permissions.canManageDoctors && (
          <Button
            variant="emerald"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={openNewDoctor}
          >
            {t('care.newDoctor')}
          </Button>
        )}
      </div>

      {/* SUB-TAB 1: APPOINTMENTS / SCHEDULE */}
      {subTab === 'appointments' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
            <div className="flex flex-wrap items-center gap-2 sm:col-span-5 sm:flex-nowrap">
              <div className="min-w-[140px] flex-1">
                <Input
                  type="date"
                  aria-label={t('care.fields.date')}
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                />
              </div>
              <Button
                variant={dateFilter === todayKey ? 'primary' : 'secondary'}
                size="md"
                onClick={() => setDateFilter(todayKey)}
              >
                {t('care.today')}
              </Button>
              <Button
                variant={dateFilter === '' ? 'primary' : 'secondary'}
                size="md"
                onClick={() => setDateFilter('')}
              >
                {t('care.allDates')}
              </Button>
            </div>

            <div className="sm:col-span-4">
              <Select
                aria-label={t('care.fields.doctor')}
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
                options={[
                  { value: 'all', label: t('care.allDoctors') },
                  ...activeDoctors.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
            </div>

            <div className="sm:col-span-3">
              <Select
                aria-label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | AppointmentStatus)}
                options={[
                  { value: 'all', label: t('care.allStatuses') },
                  { value: 'scheduled', label: t('care.status.scheduled') },
                  { value: 'in_progress', label: t('care.status.in_progress') },
                  { value: 'completed', label: t('care.status.completed') },
                  { value: 'cancelled', label: t('care.status.cancelled') },
                  { value: 'no_show', label: t('care.status.no_show') },
                ]}
              />
            </div>
          </div>

          {filteredAppointments.length === 0 ? (
            <Card className="py-12 text-center">
              <CalendarClock className="mx-auto h-10 w-10 text-slate-600" />
              <h3 className="mt-3 text-sm font-semibold text-slate-200">
                {t('care.emptyAppointments')}
              </h3>
              <p className="mt-1 text-xs text-slate-400">{t('care.emptyAppointmentsDesc')}</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredAppointments.map((appt) => {
                const patient = appt.patient_id ? patientById.get(appt.patient_id) : null;
                const doctor = appt.doctor_id ? doctorById.get(appt.doctor_id) : null;
                const operation = appt.operation_id ? operationById.get(appt.operation_id) : null;
                const isActive = appt.status === 'scheduled' || appt.status === 'in_progress';

                return (
                  <Card key={appt.id} padding="sm" className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-center tabular-nums">
                          <span className="text-sm font-bold text-sky-400">
                            {formatTimeHHMM(appt.scheduled_at)}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {appt.duration_minutes}m
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-100">
                            {patient?.name ?? '-'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {doctor?.name ?? '-'} • {formatShortDate(appt.scheduled_at, language)}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {operation && (
                              <Badge color="purple">
                                <ClipboardList className="h-3 w-3" />
                                {operation.name}
                              </Badge>
                            )}
                            {appt.notes && (
                              <span className="text-[11px] text-slate-400">{appt.notes}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <Badge color={STATUS_COLOR[appt.status]}>
                        {t(`care.status.${appt.status}`)}
                      </Badge>
                    </div>

                    {permissions.canManageAppointments && isActive && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/70 pt-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<Pencil className="h-3.5 w-3.5 text-slate-300" />}
                            onClick={() => openEditAppointment(appt)}
                          >
                            {t('common.edit')}
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            leftIcon={<XCircle className="h-3.5 w-3.5" />}
                            onClick={() =>
                              setPendingConfirm({
                                kind: 'appointment',
                                id: appt.id,
                                patientName: patient?.name ?? '-',
                                time: formatTimeHHMM(appt.scheduled_at),
                              })
                            }
                          >
                            {t('care.actions.cancel')}
                          </Button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {appt.status === 'scheduled' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<Play className="h-3.5 w-3.5 text-amber-400" />}
                              onClick={() => void onUpdateAppointmentStatus(appt.id, 'in_progress')}
                            >
                              {t('care.actions.start')}
                            </Button>
                          )}
                          <Button
                            variant="emerald"
                            size="sm"
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() => void handleCompleteAppointment(appt)}
                          >
                            {t('care.actions.complete')}
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: PATIENTS */}
      {subTab === 'patients' && (
        <div className="space-y-4">
          <Input
            value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
            placeholder={t('care.searchPatients')}
            leftIcon={<Search className="h-4 w-4" />}
          />

          {filteredPatients.length === 0 ? (
            <Card className="py-12 text-center">
              <Users className="mx-auto h-10 w-10 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">{t('care.emptyPatients')}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredPatients.map((patient) => (
                <Card key={patient.id} padding="sm" className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-slate-100">
                        {patient.name}
                      </h3>
                      {patient.document_id && (
                        <span className="font-mono text-[11px] text-slate-400">
                          {patient.document_id}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 space-y-1 text-xs text-slate-400">
                      {patient.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-emerald-400" />
                          <span>{patient.phone}</span>
                        </p>
                      )}
                      {patient.email && (
                        <p className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-sky-400" />
                          <span className="truncate">{patient.email}</span>
                        </p>
                      )}
                      {patient.notes && <p className="text-[11px] text-slate-400">{patient.notes}</p>}
                    </div>
                  </div>

                  {permissions.canManagePatients && (
                    <div className="flex items-center justify-end gap-1.5 border-t border-slate-700/70 pt-2.5">
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
                        onClick={() => openNewAppointment(patient.id)}
                      >
                        {t('care.actions.schedule')}
                      </Button>
                      <button
                        type="button"
                        onClick={() => openEditPatient(patient)}
                        aria-label={`Edit ${patient.name}`}
                        className="rounded-xl p-2 text-slate-400 hover:bg-slate-700 hover:text-slate-100 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            kind: 'patient',
                            id: patient.id,
                            name: patient.name,
                          })
                        }
                        aria-label={`Delete ${patient.name}`}
                        className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: DOCTORS */}
      {subTab === 'doctors' && (
        <div className="space-y-4">
          {activeDoctors.length === 0 ? (
            <Card className="py-12 text-center">
              <Stethoscope className="mx-auto h-10 w-10 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">{t('care.emptyDoctors')}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {activeDoctors.map((doctor) => {
                const todayCount = appointments.filter(
                  (a) =>
                    a.doctor_id === doctor.id &&
                    toLocalDateKey(a.scheduled_at) === todayKey &&
                    a.status !== 'cancelled'
                ).length;

                return (
                  <Card key={doctor.id} padding="sm" className="flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-slate-100">
                            {doctor.name}
                          </h3>
                          {doctor.license_number && (
                            <p className="font-mono text-[11px] text-slate-400">
                              {doctor.license_number}
                            </p>
                          )}
                        </div>
                        {doctor.specialty && <Badge color="purple">{doctor.specialty}</Badge>}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1 text-sky-300 tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {t('care.today')}: {todayCount}
                        </span>
                        {doctor.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5" />
                            {doctor.phone}
                          </span>
                        )}
                      </div>
                    </div>

                    {permissions.canManageDoctors && (
                      <div className="flex items-center justify-end gap-1.5 border-t border-slate-700/70 pt-2.5">
                        <button
                          type="button"
                          onClick={() => openEditDoctor(doctor)}
                          aria-label={`Edit ${doctor.name}`}
                          className="rounded-xl p-2 text-slate-400 hover:bg-slate-700 hover:text-slate-100 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              kind: 'doctor',
                              id: doctor.id,
                              name: doctor.name,
                            })
                          }
                          aria-label={`Delete ${doctor.name}`}
                          className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* APPOINTMENT MODAL */}
      <Modal
        isOpen={isApptModalOpen}
        onClose={() => setIsApptModalOpen(false)}
        title={editingApptId ? t('care.editAppointment') : t('care.newAppointment')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsApptModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="appointment-form" variant="emerald" isLoading={savingAppt}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="appointment-form" onSubmit={(e) => void handleSaveAppointment(e)} className="space-y-3.5">
          <Select
            label={t('care.fields.patient')}
            value={apptPatientId}
            onChange={(e) => setApptPatientId(e.target.value)}
            options={[
              { value: '', label: t('care.fields.selectPatient') },
              ...activePatients.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
          <Select
            label={t('care.fields.doctor')}
            value={apptDoctorId}
            onChange={(e) => setApptDoctorId(e.target.value)}
            options={[
              { value: '', label: t('care.fields.selectDoctor') },
              ...activeDoctors.map((d) => ({
                value: d.id,
                label: d.specialty ? `${d.name} (${d.specialty})` : d.name,
              })),
            ]}
          />
          <Select
            label={t('care.fields.operation')}
            value={apptOperationId}
            onChange={(e) => setApptOperationId(e.target.value)}
            options={[
              { value: '', label: t('care.fields.noOperation') },
              ...activeOperations.map((op) => ({ value: op.id, label: op.name })),
            ]}
          />
          <div className="grid grid-cols-3 gap-2.5">
            <Input
              label={t('care.fields.date')}
              type="date"
              required
              value={apptDate}
              onChange={(e) => setApptDate(e.target.value)}
            />
            <Input
              label={t('care.fields.time')}
              type="time"
              required
              value={apptTime}
              onChange={(e) => setApptTime(e.target.value)}
            />
            <Input
              label={t('care.fields.duration')}
              type="number"
              min="5"
              step="5"
              value={apptDuration}
              onChange={(e) => setApptDuration(e.target.value)}
            />
          </div>
          <Input
            label={t('care.fields.notes')}
            value={apptNotes}
            onChange={(e) => setApptNotes(e.target.value)}
          />
          {apptError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {apptError}
            </div>
          )}
        </form>
      </Modal>

      {/* PATIENT MODAL */}
      <Modal
        isOpen={isPatientModalOpen}
        onClose={() => setIsPatientModalOpen(false)}
        title={editingPatientId ? t('care.editPatient') : t('care.newPatient')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsPatientModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="patient-form" variant="emerald" isLoading={savingPatient}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="patient-form" onSubmit={(e) => void handleSavePatient(e)} className="space-y-3.5">
          <Input
            label={t('care.fields.name')}
            required
            value={patName}
            onChange={(e) => setPatName(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('care.fields.phone')}
              value={patPhone}
              onChange={(e) => setPatPhone(e.target.value)}
            />
            <Input
              label={t('care.fields.email')}
              type="email"
              value={patEmail}
              onChange={(e) => setPatEmail(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('care.fields.documentId')}
              value={patDocId}
              onChange={(e) => setPatDocId(e.target.value)}
            />
            <Input
              label={t('care.fields.birthDate')}
              type="date"
              value={patBirthDate}
              onChange={(e) => setPatBirthDate(e.target.value)}
            />
          </div>
          <Input
            label={t('care.fields.notes')}
            value={patNotes}
            onChange={(e) => setPatNotes(e.target.value)}
          />
        </form>
      </Modal>

      {/* DOCTOR MODAL */}
      <Modal
        isOpen={isDoctorModalOpen}
        onClose={() => setIsDoctorModalOpen(false)}
        title={editingDoctorId ? t('care.editDoctor') : t('care.newDoctor')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsDoctorModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="doctor-form" variant="emerald" isLoading={savingDoctor}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="doctor-form" onSubmit={(e) => void handleSaveDoctor(e)} className="space-y-3.5">
          <Input
            label={t('care.fields.name')}
            required
            value={docName}
            onChange={(e) => setDocName(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('care.fields.specialty')}
              value={docSpecialty}
              onChange={(e) => setDocSpecialty(e.target.value)}
            />
            <Input
              label={t('care.fields.licenseNumber')}
              value={docLicense}
              onChange={(e) => setDocLicense(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('care.fields.phone')}
              value={docPhone}
              onChange={(e) => setDocPhone(e.target.value)}
            />
            <Input
              label={t('care.fields.email')}
              type="email"
              value={docEmail}
              onChange={(e) => setDocEmail(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        isLoading={confirming}
        title={
          pendingConfirm?.kind === 'patient'
            ? t('confirm.deactivatePatientTitle')
            : pendingConfirm?.kind === 'doctor'
              ? t('confirm.deactivateDoctorTitle')
              : t('confirm.cancelAppointmentTitle')
        }
        description={
          pendingConfirm?.kind === 'patient'
            ? t('confirm.deactivatePatientDesc', { name: pendingConfirm.name })
            : pendingConfirm?.kind === 'doctor'
              ? t('confirm.deactivateDoctorDesc', { name: pendingConfirm.name })
              : pendingConfirm?.kind === 'appointment'
                ? t('confirm.cancelAppointmentDesc', {
                    name: pendingConfirm.patientName,
                    time: pendingConfirm.time,
                  })
                : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'appointment'
            ? t('confirm.cancelAppointmentAction')
            : t('confirm.deactivateAction')
        }
        onConfirm={async () => {
          if (!pendingConfirm) return;
          setConfirming(true);
          try {
            if (pendingConfirm.kind === 'patient') {
              await onDeactivatePatient(pendingConfirm.id);
            } else if (pendingConfirm.kind === 'doctor') {
              await onDeactivateDoctor(pendingConfirm.id);
            } else {
              await onUpdateAppointmentStatus(pendingConfirm.id, 'cancelled');
            }
            setPendingConfirm(null);
          } finally {
            setConfirming(false);
          }
        }}
      />
    </div>
  );
}
