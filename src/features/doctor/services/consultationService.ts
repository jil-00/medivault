import { collection, doc, getDocs, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { z } from 'zod';
import { db } from '../../../lib/firebase';
import { Appointment, Doctor } from '../../records/types/data-model';
import { INITIAL_DOCTORS } from '../../admin/services/adminService';
import { isTransientBackendError } from '../../../lib/errors';
import { stripUndefined } from '../../../lib/utils';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

export const ConsultationMedicationSchema = z.object({
  medicineName: z.string().trim().min(2, 'Medicine name is required'),
  dosage: z.string().trim().min(1, 'Dosage is required'),
  frequency: z.string().trim().min(1, 'Frequency is required'),
  duration: z.string().trim().min(1, 'Duration is required'),
  instructions: z.string().trim().optional(),
});

export const VitalsSchema = z.object({
  bloodPressure: z
    .string()
    .trim()
    .regex(/^\d{2,3}\/\d{2,3}$/, 'Blood pressure must look like 120/80')
    .optional(),
  heartRate: z.number().int().min(30).max(250).optional(),
  temperatureC: z.number().min(30).max(45).optional(),
  spo2: z.number().int().min(50).max(100).optional(),
  weightKg: z.number().min(1).max(400).optional(),
  heightCm: z.number().min(30).max(260).optional(),
});

export type Vitals = z.infer<typeof VitalsSchema>;

/** BMI from metric vitals, rounded to one decimal; undefined when either value is missing. */
export function calculateBmi(weightKg?: number, heightCm?: number): number | undefined {
  if (!weightKg || !heightCm) return undefined;
  const metres = heightCm / 100;
  const bmi = weightKg / (metres * metres);
  return Number.isFinite(bmi) ? Math.round(bmi * 10) / 10 : undefined;
}

export const ConsultationInputSchema = z.object({
  hospitalId: z.string().min(1),
  doctorId: z.string().min(1),
  appointmentId: z.string().min(1),
  patientId: z.string().min(1),
  diagnosis: z.string().trim().min(3, 'Diagnosis must be at least 3 characters'),
  clinicalNotes: z.string().trim().min(3, 'Clinical notes must be at least 3 characters'),
  advice: z.string().trim().optional(),
  vitals: VitalsSchema.optional(),
  medications: z
    .array(ConsultationMedicationSchema)
    .min(1, 'Add at least one prescribed medicine'),
});

export type ConsultationMedication = z.infer<typeof ConsultationMedicationSchema>;
export type ConsultationInput = z.infer<typeof ConsultationInputSchema>;

export interface SavedConsultation {
  visitId: string;
  prescriptionId: string;
}

/** In-memory mirror used by unit tests and when Firestore is unreachable. */
export const memoryConsultations: SavedConsultation[] = [];

/**
 * Finds the doctor profile that belongs to the signed-in staff account.
 * Matches on userId first, then on the account email.
 */
export async function resolveDoctorProfile(
  hospitalId: string,
  uid: string,
  email: string | null
): Promise<Doctor | null> {
  if (isTestEnv) {
    return (
      INITIAL_DOCTORS.find(
        (d) => d.hospitalId === hospitalId && (d.userId === uid || d.email === email)
      ) ?? null
    );
  }

  try {
    const byUid = await getDocs(
      query(
        collection(db, 'doctors'),
        where('hospitalId', '==', hospitalId),
        where('userId', '==', uid)
      )
    );
    if (!byUid.empty) return { id: byUid.docs[0]!.id, ...byUid.docs[0]!.data() } as Doctor;

    if (email) {
      const byEmail = await getDocs(
        query(
          collection(db, 'doctors'),
          where('hospitalId', '==', hospitalId),
          where('email', '==', email)
        )
      );
      if (!byEmail.empty) return { id: byEmail.docs[0]!.id, ...byEmail.docs[0]!.data() } as Doctor;
    }
  } catch {
    // Offline / rules denial: fall back to the seeded demo profile.
    const seeded = INITIAL_DOCTORS.find((d) => d.hospitalId === hospitalId);
    if (seeded) return seeded;
  }

  return null;
}

/** Appointments booked for this doctor, soonest first. */
export async function fetchDoctorAppointments(
  hospitalId: string,
  doctorId: string
): Promise<Appointment[]> {
  if (!isTestEnv) {
    try {
      const snap = await getDocs(
        query(
          collection(db, 'appointments'),
          where('hospitalId', '==', hospitalId),
          where('doctorId', '==', doctorId)
        )
      );
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Appointment))
        .sort(
          (a, b) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime()
        );
    } catch {
      // Fall through to an empty list rather than showing another tenant's data.
    }
  }

  return [];
}

export async function markAppointmentStatus(
  hospitalId: string,
  appointmentId: string,
  status: Appointment['status']
): Promise<void> {
  if (isTestEnv) return;

  await updateDoc(doc(db, 'appointments', appointmentId), {
    status,
    hospitalId,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Saves the consultation as a clinical visit plus a prescription document and
 * completes the appointment. Mirrored to memory when the backend is unavailable
 * in development so the doctor workflow can still be exercised.
 */
export async function saveConsultation(input: ConsultationInput): Promise<SavedConsultation> {
  const parsed = ConsultationInputSchema.parse(input);
  const now = new Date().toISOString();
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const visitId = `visit_${suffix}`;
  const prescriptionId = `presc_${suffix}`;

  const saved: SavedConsultation = { visitId, prescriptionId };

  if (isTestEnv) {
    memoryConsultations.push(saved);
    return saved;
  }

  const batch = writeBatch(db);

  batch.set(doc(db, 'visits', visitId), {
    id: visitId,
    hospitalId: parsed.hospitalId,
    appointmentId: parsed.appointmentId,
    patientId: parsed.patientId,
    doctorId: parsed.doctorId,
    visitDate: now,
    vitals: stripUndefined({
      ...parsed.vitals,
      bmi: calculateBmi(parsed.vitals?.weightKg, parsed.vitals?.heightCm),
    }),
    symptoms: [],
    diagnosis: parsed.diagnosis,
    clinicalNotes: parsed.clinicalNotes,
    status: 'completed',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'prescriptions', prescriptionId), {
    id: prescriptionId,
    hospitalId: parsed.hospitalId,
    visitId,
    appointmentId: parsed.appointmentId,
    patientId: parsed.patientId,
    doctorId: parsed.doctorId,
    issueDate: now,
    medications: parsed.medications,
    advice: parsed.advice || null,
    // Deterministic verification token so a printed copy can be checked later.
    qrCodeVerificationHash: `MV-${visitId}-${prescriptionId}`.slice(0, 64),
    createdAt: now,
    updatedAt: now,
  });

  batch.update(doc(db, 'appointments', parsed.appointmentId), {
    status: 'completed',
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    // Only an unreachable backend may fall back to a local record. A permission
    // or validation failure must surface: the prescription was NOT saved.
    if (isTransientBackendError(err) && import.meta.env.DEV) {
      memoryConsultations.push(saved);
      return saved;
    }
    throw err;
  }

  return saved;
}

/** Groups appointments into today, upcoming and finished buckets for the queue UI. */
export function groupAppointments(
  appointments: Appointment[],
  timeZone: string,
  now: Date = new Date()
): { today: Appointment[]; upcoming: Appointment[]; finished: Appointment[] } {
  const dayKey = (iso: string): string =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  const todayKey = dayKey(now.toISOString());

  const today: Appointment[] = [];
  const upcoming: Appointment[] = [];
  const finished: Appointment[] = [];

  for (const appointment of appointments) {
    if (appointment.status === 'completed' || appointment.status === 'cancelled') {
      finished.push(appointment);
    } else if (dayKey(appointment.appointmentDate) === todayKey) {
      today.push(appointment);
    } else {
      upcoming.push(appointment);
    }
  }

  return { today, upcoming, finished };
}
