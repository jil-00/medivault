import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { Appointment, Rating } from '../../records/types/data-model';
import { stripUndefined } from '../../../lib/utils';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

export async function fetchPatientRatings(
  hospitalId: string,
  patientId: string
): Promise<Rating[]> {
  if (isTestEnv) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'ratings'),
        where('hospitalId', '==', hospitalId),
        where('patientId', '==', patientId)
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Rating));
  } catch {
    return [];
  }
}

export async function fetchCompletedAppointments(
  hospitalId: string,
  patientId: string
): Promise<Appointment[]> {
  if (isTestEnv) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'appointments'),
        where('hospitalId', '==', hospitalId),
        where('patientId', '==', patientId)
      )
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Appointment))
      .filter((a) => a.status === 'completed')
      .sort((a, b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime());
  } catch {
    return [];
  }
}

/** Appointments the patient can still review (completed, not rated yet). */
export function appointmentsAwaitingRating(
  appointments: Appointment[],
  ratings: Rating[]
): Appointment[] {
  const rated = new Set(ratings.map((r) => r.appointmentId));
  return appointments.filter((a) => !rated.has(a.id));
}

export function averageScore(ratings: Rating[]): number | null {
  if (ratings.length === 0) return null;
  const sum = ratings.reduce((total, r) => total + r.score, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}

export async function submitRating(
  hospitalId: string,
  appointment: Appointment,
  patientId: string,
  score: number,
  reviewText: string,
  isPublic: boolean
): Promise<Rating> {
  const now = new Date().toISOString();
  const rating: Omit<Rating, 'id'> = {
    hospitalId,
    appointmentId: appointment.id,
    patientId,
    doctorId: appointment.doctorId,
    score,
    reviewText: reviewText.trim() || undefined,
    isPublic,
    createdAt: now,
    updatedAt: now,
  };

  if (isTestEnv) return { id: `rating_${Date.now()}`, ...rating };

  const created = await addDoc(collection(db, 'ratings'), stripUndefined(rating));
  return { id: created.id, ...rating };
}
