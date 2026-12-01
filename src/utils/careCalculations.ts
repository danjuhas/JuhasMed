import type { Appointment } from '../types';

const ACTIVE_STATUSES = new Set<Appointment['status']>(['scheduled', 'in_progress']);

/**
 * Checks whether a proposed appointment overlaps with any active appointment
 * for the same doctor (excluding an optional appointmentId when editing).
 */
export function hasDoctorScheduleConflict(
  existingAppointments: Appointment[],
  doctorId: string,
  scheduledAtIso: string,
  durationMinutes: number,
  excludeAppointmentId?: string
): boolean {
  const proposedStart = new Date(scheduledAtIso).getTime();
  if (Number.isNaN(proposedStart) || durationMinutes <= 0) {
    return false;
  }
  const proposedEnd = proposedStart + durationMinutes * 60_000;

  return existingAppointments.some((appt) => {
    if (appt.id === excludeAppointmentId) return false;
    if (appt.doctor_id !== doctorId) return false;
    if (!ACTIVE_STATUSES.has(appt.status)) return false;

    const start = new Date(appt.scheduled_at).getTime();
    if (Number.isNaN(start)) return false;
    const end = start + appt.duration_minutes * 60_000;

    return proposedStart < end && proposedEnd > start;
  });
}

/**
 * Extracts local YYYY-MM-DD from an ISO timestamp.
 */
export function toLocalDateKey(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Filters appointments by optional YYYY-MM-DD date key, doctorId, and status,
 * sorted chronologically ascending.
 */
export function filterAppointments(
  appointments: Appointment[],
  options: {
    dateKey?: string;
    doctorId?: string;
    status?: 'all' | Appointment['status'];
  }
): Appointment[] {
  return appointments
    .filter((appt) => {
      if (options.dateKey && toLocalDateKey(appt.scheduled_at) !== options.dateKey) {
        return false;
      }
      if (options.doctorId && options.doctorId !== 'all' && appt.doctor_id !== options.doctorId) {
        return false;
      }
      if (options.status && options.status !== 'all' && appt.status !== options.status) {
        return false;
      }
      return true;
    })
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
}

/**
 * Formats an ISO timestamp into a short HH:MM local time string.
 */
export function formatTimeHHMM(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '--:--';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export type DashboardCarePeriod = 'today' | 'week';

export interface CarePeriodSummary {
  total: number;
  scheduled: number;
  inProgress: number;
  completed: number;
  cancelled: number;
}

/**
 * Returns appointments falling within today (local midnight..23:59:59)
 * or the next 7 days starting from today (inclusive), sorted chronologically.
 */
export function getAppointmentsForPeriod(
  appointments: Appointment[],
  period: DashboardCarePeriod,
  referenceDate: Date = new Date()
): Appointment[] {
  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );
  const end = new Date(start);
  end.setDate(start.getDate() + (period === 'today' ? 1 : 7));

  const startMs = start.getTime();
  const endMs = end.getTime();

  return appointments
    .filter((appt) => {
      const ts = new Date(appt.scheduled_at).getTime();
      return !Number.isNaN(ts) && ts >= startMs && ts < endMs;
    })
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
}

/**
 * Computes status counts for a list of appointments in the active period.
 */
export function calculateCarePeriodSummary(appointments: Appointment[]): CarePeriodSummary {
  let scheduled = 0;
  let inProgress = 0;
  let completed = 0;
  let cancelled = 0;

  for (const appt of appointments) {
    if (appt.status === 'scheduled') scheduled += 1;
    else if (appt.status === 'in_progress') inProgress += 1;
    else if (appt.status === 'completed') completed += 1;
    else cancelled += 1;
  }

  return {
    total: appointments.length - cancelled,
    scheduled,
    inProgress,
    completed,
    cancelled,
  };
}
