import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { Appointment, Doctor, Payment } from '../../records/types/data-model';
import { fetchDoctors } from '../../admin/services/adminService';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

export interface AnalyticsSnapshot {
  appointments: Appointment[];
  payments: Payment[];
  doctors: Doctor[];
}

export function countByStatus(appointments: Appointment[]): Record<string, number> {
  return appointments.reduce<Record<string, number>>((acc, appointment) => {
    acc[appointment.status] = (acc[appointment.status] ?? 0) + 1;
    return acc;
  }, {});
}

export function completedRate(appointments: Appointment[]): number {
  if (appointments.length === 0) return 0;
  const completed = appointments.filter((a) => a.status === 'completed').length;
  return Math.round((completed / appointments.length) * 100);
}

export function revenueByDay(payments: Payment[], days = 7, now = new Date()): { day: string; total: number }[] {
  const buckets: { day: string; total: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    buckets.push({ day: date.toISOString().slice(5, 10), total: 0 });
  }
  const index = new Map(buckets.map((b, i) => [b.day, i]));

  for (const payment of payments) {
    if (payment.status !== 'success' || !payment.paidAt) continue;
    const key = payment.paidAt.slice(5, 10);
    const position = index.get(key);
    if (position !== undefined) buckets[position]!.total += payment.amount;
  }
  return buckets;
}

export function topDoctors(
  appointments: Appointment[],
  doctors: Doctor[],
  limit = 3
): { doctorId: string; name: string; consultations: number }[] {
  const totals = new Map<string, number>();
  for (const appointment of appointments) {
    if (appointment.status !== 'completed') continue;
    totals.set(appointment.doctorId, (totals.get(appointment.doctorId) ?? 0) + 1);
  }
  const nameById = new Map(doctors.map((d) => [d.id, d.name]));
  return Array.from(totals.entries())
    .map(([doctorId, consultations]) => ({
      doctorId,
      name: nameById.get(doctorId) ?? doctorId,
      consultations,
    }))
    .sort((a, b) => b.consultations - a.consultations)
    .slice(0, limit);
}

export async function fetchAnalyticsSnapshot(hospitalId: string): Promise<AnalyticsSnapshot> {
  if (isTestEnv) return { appointments: [], payments: [], doctors: [] };

  const [appointments, payments, doctors] = await Promise.all([
    safeLoad<Appointment>('appointments', hospitalId),
    safeLoad<Payment>('payments', hospitalId),
    fetchDoctors(hospitalId),
  ]);
  return { appointments, payments, doctors };
}

async function safeLoad<T>(collectionName: string, hospitalId: string): Promise<T[]> {
  try {
    const snap = await getDocs(
      query(collection(db, collectionName), where('hospitalId', '==', hospitalId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
  } catch {
    return [];
  }
}
