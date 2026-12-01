import { useCallback, useEffect, useState } from 'react';
import { createDemoCareSeed } from '../data/demoSeed';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  Appointment,
  AppointmentStatus,
  Doctor,
  NewAppointmentInput,
  NewDoctorInput,
  NewPatientInput,
  Patient,
} from '../types';
import { hasDoctorScheduleConflict } from '../utils/careCalculations';
import { generateUuid } from '../utils/uuid';

const STORAGE_KEYS = {
  doctors: 'juhasmed.doctors',
  patients: 'juhasmed.patients',
  appointments: 'juhasmed.appointments',
};

function readLocal<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
}

export function useCare(userId: string) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCareData = useCallback(async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        const [docRes, patRes, apptRes] = await Promise.all([
          supabase.from('doctors').select('*').order('name'),
          supabase.from('patients').select('*').order('name'),
          supabase.from('appointments').select('*').order('scheduled_at'),
        ]);
        setDoctors((docRes.data as Doctor[]) ?? []);
        setPatients((patRes.data as Patient[]) ?? []);
        setAppointments((apptRes.data as Appointment[]) ?? []);
        return;
      }

      const storedDocs = readLocal<Doctor[]>(STORAGE_KEYS.doctors);
      const storedPats = readLocal<Patient[]>(STORAGE_KEYS.patients);
      const storedAppts = readLocal<Appointment[]>(STORAGE_KEYS.appointments);

      if (storedDocs && storedPats && storedAppts) {
        setDoctors(storedDocs);
        setPatients(storedPats);
        setAppointments(storedAppts);
      } else {
        const seed = createDemoCareSeed();
        writeLocal(STORAGE_KEYS.doctors, seed.doctors);
        writeLocal(STORAGE_KEYS.patients, seed.patients);
        writeLocal(STORAGE_KEYS.appointments, seed.appointments);
        setDoctors(seed.doctors);
        setPatients(seed.patients);
        setAppointments(seed.appointments);
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadCareData();
  }, [loadCareData]);

  const saveDoctor = useCallback(
    async (input: NewDoctorInput, editingId?: string): Promise<Doctor> => {
      const now = new Date().toISOString();
      const doc: Doctor = {
        id: editingId ?? generateUuid(),
        user_id: userId,
        name: input.name.trim(),
        specialty: input.specialty.trim(),
        license_number: input.license_number.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        is_active: true,
        created_at: now,
      };

      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        if (editingId) {
          const { data, error } = await supabase
            .from('doctors')
            .update({
              name: doc.name,
              specialty: doc.specialty,
              license_number: doc.license_number,
              phone: doc.phone,
              email: doc.email,
            })
            .eq('id', editingId)
            .select()
            .single();
          if (error) throw error;
          await loadCareData();
          return data as Doctor;
        }
        const { data, error } = await supabase
          .from('doctors')
          .insert({
            user_id: userId,
            name: doc.name,
            specialty: doc.specialty,
            license_number: doc.license_number,
            phone: doc.phone,
            email: doc.email,
            is_active: true,
          })
          .select()
          .single();
        if (error) throw error;
        await loadCareData();
        return data as Doctor;
      }

      setDoctors((prev) => {
        const next = editingId
          ? prev.map((d) => (d.id === editingId ? { ...d, ...doc, id: editingId } : d))
          : [doc, ...prev];
        writeLocal(STORAGE_KEYS.doctors, next);
        return next;
      });
      return doc;
    },
    [loadCareData, userId]
  );

  const deactivateDoctor = useCallback(
    async (doctorId: string) => {
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        await supabase.from('doctors').update({ is_active: false }).eq('id', doctorId);
      }
      setDoctors((prev) => {
        const next = prev.map((d) => (d.id === doctorId ? { ...d, is_active: false } : d));
        writeLocal(STORAGE_KEYS.doctors, next);
        return next;
      });
    },
    [userId]
  );

  const savePatient = useCallback(
    async (input: NewPatientInput, editingId?: string): Promise<Patient> => {
      const now = new Date().toISOString();
      const patient: Patient = {
        id: editingId ?? generateUuid(),
        user_id: userId,
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        document_id: input.document_id.trim(),
        birth_date: input.birth_date || null,
        notes: input.notes.trim(),
        is_active: true,
        created_at: now,
      };

      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        if (editingId) {
          const { data, error } = await supabase
            .from('patients')
            .update({
              name: patient.name,
              phone: patient.phone,
              email: patient.email,
              document_id: patient.document_id,
              birth_date: patient.birth_date,
              notes: patient.notes,
            })
            .eq('id', editingId)
            .select()
            .single();
          if (error) throw error;
          await loadCareData();
          return data as Patient;
        }
        const { data, error } = await supabase
          .from('patients')
          .insert({
            user_id: userId,
            name: patient.name,
            phone: patient.phone,
            email: patient.email,
            document_id: patient.document_id,
            birth_date: patient.birth_date,
            notes: patient.notes,
            is_active: true,
          })
          .select()
          .single();
        if (error) throw error;
        await loadCareData();
        return data as Patient;
      }

      setPatients((prev) => {
        const next = editingId
          ? prev.map((p) => (p.id === editingId ? { ...p, ...patient, id: editingId } : p))
          : [patient, ...prev];
        writeLocal(STORAGE_KEYS.patients, next);
        return next;
      });
      return patient;
    },
    [loadCareData, userId]
  );

  const deactivatePatient = useCallback(
    async (patientId: string) => {
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        await supabase.from('patients').update({ is_active: false }).eq('id', patientId);
      }
      setPatients((prev) => {
        const next = prev.map((p) => (p.id === patientId ? { ...p, is_active: false } : p));
        writeLocal(STORAGE_KEYS.patients, next);
        return next;
      });
    },
    [userId]
  );

  const saveAppointment = useCallback(
    async (
      input: NewAppointmentInput,
      editingId?: string
    ): Promise<{ ok: true; appointment: Appointment } | { ok: false; error: 'conflict' }> => {
      if (
        hasDoctorScheduleConflict(
          appointments,
          input.doctor_id,
          input.scheduled_at,
          input.duration_minutes,
          editingId
        )
      ) {
        return { ok: false, error: 'conflict' };
      }

      const now = new Date().toISOString();
      const existing = editingId ? appointments.find((a) => a.id === editingId) : undefined;
      const appt: Appointment = {
        id: editingId ?? generateUuid(),
        user_id: userId,
        patient_id: input.patient_id,
        doctor_id: input.doctor_id,
        operation_id: input.operation_id || null,
        scheduled_at: input.scheduled_at,
        duration_minutes: Math.max(5, Math.round(input.duration_minutes)),
        status: existing?.status ?? 'scheduled',
        notes: input.notes.trim(),
        created_at: existing?.created_at ?? now,
      };

      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        if (editingId) {
          const { data, error } = await supabase
            .from('appointments')
            .update({
              patient_id: appt.patient_id,
              doctor_id: appt.doctor_id,
              operation_id: appt.operation_id,
              scheduled_at: appt.scheduled_at,
              duration_minutes: appt.duration_minutes,
              notes: appt.notes,
            })
            .eq('id', editingId)
            .select()
            .single();
          if (error) throw error;
          await loadCareData();
          return { ok: true, appointment: data as Appointment };
        }
        const { data, error } = await supabase
          .from('appointments')
          .insert({
            user_id: userId,
            patient_id: appt.patient_id,
            doctor_id: appt.doctor_id,
            operation_id: appt.operation_id,
            scheduled_at: appt.scheduled_at,
            duration_minutes: appt.duration_minutes,
            status: 'scheduled',
            notes: appt.notes,
          })
          .select()
          .single();
        if (error) throw error;
        await loadCareData();
        return { ok: true, appointment: data as Appointment };
      }

      setAppointments((prev) => {
        const next = editingId
          ? prev.map((a) => (a.id === editingId ? appt : a))
          : [...prev, appt];
        writeLocal(STORAGE_KEYS.appointments, next);
        return next;
      });

      return { ok: true, appointment: appt };
    },
    [appointments, loadCareData, userId]
  );

  const updateAppointmentStatus = useCallback(
    async (appointmentId: string, status: AppointmentStatus) => {
      if (isSupabaseConfigured && supabase && userId !== 'demo-clinic-user') {
        await supabase.from('appointments').update({ status }).eq('id', appointmentId);
      }
      setAppointments((prev) => {
        const next = prev.map((a) => (a.id === appointmentId ? { ...a, status } : a));
        writeLocal(STORAGE_KEYS.appointments, next);
        return next;
      });
    },
    [userId]
  );

  return {
    doctors,
    patients,
    appointments,
    loading,
    refreshCare: loadCareData,
    saveDoctor,
    deactivateDoctor,
    savePatient,
    deactivatePatient,
    saveAppointment,
    updateAppointmentStatus,
  };
}
