import { describe, expect, it } from 'vitest';
import type { Appointment } from '../../src/types';
import {
  calculateCarePeriodSummary,
  filterAppointments,
  formatTimeHHMM,
  getAppointmentsForPeriod,
  hasDoctorScheduleConflict,
  toLocalDateKey,
} from '../../src/utils/careCalculations';

function localIso(year: number, monthIndex: number, day: number, hour: number, minute: number) {
  return new Date(year, monthIndex, day, hour, minute, 0, 0).toISOString();
}

const appointments: Appointment[] = [
  {
    id: 'a1',
    user_id: 'u1',
    patient_id: 'p1',
    doctor_id: 'doc-1',
    operation_id: 'op-1',
    scheduled_at: localIso(2026, 5, 15, 10, 0),
    duration_minutes: 30,
    status: 'scheduled',
    notes: '',
    created_at: '2026-06-01T00:00:00Z',
  },
  {
    id: 'a2',
    user_id: 'u1',
    patient_id: 'p2',
    doctor_id: 'doc-1',
    operation_id: null,
    scheduled_at: localIso(2026, 5, 15, 11, 0),
    duration_minutes: 30,
    status: 'cancelled',
    notes: '',
    created_at: '2026-06-01T00:00:00Z',
  },
  {
    id: 'a3',
    user_id: 'u1',
    patient_id: 'p3',
    doctor_id: 'doc-2',
    operation_id: null,
    scheduled_at: localIso(2026, 5, 15, 9, 0),
    duration_minutes: 45,
    status: 'in_progress',
    notes: '',
    created_at: '2026-06-01T00:00:00Z',
  },
];

describe('careCalculations', () => {
  it('detects overlapping appointments for the same doctor and ignores cancelled or excluded entries', () => {
    // Overlapping with a1 (10:00 - 10:30)
    expect(
      hasDoctorScheduleConflict(appointments, 'doc-1', localIso(2026, 5, 15, 10, 15), 30)
    ).toBe(true);

    // Back-to-back (10:30 - 11:00) is NOT a conflict
    expect(
      hasDoctorScheduleConflict(appointments, 'doc-1', localIso(2026, 5, 15, 10, 30), 30)
    ).toBe(false);

    // Different doctor at 10:00 is NOT a conflict
    expect(
      hasDoctorScheduleConflict(appointments, 'doc-2', localIso(2026, 5, 15, 10, 0), 30)
    ).toBe(false);

    // Cancelled slot (11:00 - 11:30) is NOT a conflict
    expect(
      hasDoctorScheduleConflict(appointments, 'doc-1', localIso(2026, 5, 15, 11, 0), 30)
    ).toBe(false);

    // Editing a1 itself excludes a1 from conflict check
    expect(
      hasDoctorScheduleConflict(appointments, 'doc-1', localIso(2026, 5, 15, 10, 0), 30, 'a1')
    ).toBe(false);
  });

  it('filters appointments by date, doctor, and status sorted chronologically', () => {
    const allForDay = filterAppointments(appointments, { dateKey: '2026-06-15' });
    expect(allForDay.map((a) => a.id)).toEqual(['a3', 'a1', 'a2']);

    const doc1Scheduled = filterAppointments(appointments, {
      dateKey: '2026-06-15',
      doctorId: 'doc-1',
      status: 'scheduled',
    });
    expect(doc1Scheduled.map((a) => a.id)).toEqual(['a1']);
  });

  it('formats local date keys and HH:MM time strings accurately', () => {
    const iso = localIso(2026, 5, 15, 9, 5);
    expect(toLocalDateKey(iso)).toBe('2026-06-15');
    expect(formatTimeHHMM(iso)).toBe('09:05');
  });

  it('filters appointments by today vs. 7-day week period and computes period summary', () => {
    const refDate = new Date(2026, 5, 15, 8, 0);
    const extended: Appointment[] = [
      ...appointments,
      {
        id: 'a4-tomorrow',
        user_id: 'u1',
        patient_id: 'p1',
        doctor_id: 'doc-1',
        operation_id: null,
        scheduled_at: localIso(2026, 5, 17, 10, 0),
        duration_minutes: 30,
        status: 'completed',
        notes: '',
        created_at: '2026-06-01T00:00:00Z',
      },
      {
        id: 'a5-next-month',
        user_id: 'u1',
        patient_id: 'p1',
        doctor_id: 'doc-1',
        operation_id: null,
        scheduled_at: localIso(2026, 6, 1, 10, 0),
        duration_minutes: 30,
        status: 'scheduled',
        notes: '',
        created_at: '2026-06-01T00:00:00Z',
      },
    ];

    const todayList = getAppointmentsForPeriod(extended, 'today', refDate);
    expect(todayList.map((a) => a.id)).toEqual(['a3', 'a1', 'a2']);

    const weekList = getAppointmentsForPeriod(extended, 'week', refDate);
    expect(weekList.map((a) => a.id)).toEqual(['a3', 'a1', 'a2', 'a4-tomorrow']);

    const summary = calculateCarePeriodSummary(weekList);
    expect(summary).toEqual({
      total: 3,
      scheduled: 1,
      inProgress: 1,
      completed: 1,
      cancelled: 1,
    });
  });
});
