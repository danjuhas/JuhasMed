import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal, Select } from './ui';
import type { Doctor, NewAppointmentInput, Operation, Patient } from '../types';
import { toLocalDateKey } from '../utils/careCalculations';

interface QuickAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  doctors: Doctor[];
  operations: Operation[];
  onSave: (
    input: NewAppointmentInput
  ) => Promise<{ ok: true } | { ok: false; error: 'conflict' }>;
}

export function QuickAppointmentModal({
  isOpen,
  onClose,
  patients,
  doctors,
  operations,
  onSave,
}: QuickAppointmentModalProps) {
  const { t } = useTranslation();
  const activePatients = patients.filter((p) => p.is_active);
  const activeDoctors = doctors.filter((d) => d.is_active);
  const activeOperations = operations.filter((o) => o.is_active);

  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [operationId, setOperationId] = useState('');
  const [date, setDate] = useState(() => toLocalDateKey(new Date().toISOString()));
  const [time, setTime] = useState('10:00');
  const [duration, setDuration] = useState('30');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPatientId(activePatients[0]?.id ?? '');
    setDoctorId(activeDoctors[0]?.id ?? '');
    setOperationId('');
    setDate(toLocalDateKey(new Date().toISOString()));
    setTime('10:00');
    setDuration('30');
    setNotes('');
    setError(null);
  }, [activeDoctors.length, activePatients.length, isOpen]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!patientId || !doctorId || !date || !time) {
      setError(t('care.requiredFields'));
      return;
    }

    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const scheduledIso = new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();

    setSaving(true);
    try {
      const res = await onSave({
        patient_id: patientId,
        doctor_id: doctorId,
        operation_id: operationId || null,
        scheduled_at: scheduledIso,
        duration_minutes: Number(duration) || 30,
        notes,
      });
      if (!res.ok) {
        setError(t('care.conflictError'));
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('care.newAppointment')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="quick-appointment-form" variant="emerald" isLoading={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form
        id="quick-appointment-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-3.5"
      >
        <Select
          label={t('care.fields.patient')}
          value={patientId}
          onChange={(e) => setPatientId(e.target.value)}
          options={[
            { value: '', label: t('care.fields.selectPatient') },
            ...activePatients.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <Select
          label={t('care.fields.doctor')}
          value={doctorId}
          onChange={(e) => setDoctorId(e.target.value)}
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
          value={operationId}
          onChange={(e) => setOperationId(e.target.value)}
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
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Input
            label={t('care.fields.time')}
            type="time"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <Input
            label={t('care.fields.duration')}
            type="number"
            min="5"
            step="5"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
        </div>
        <Input
          label={t('care.fields.notes')}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
