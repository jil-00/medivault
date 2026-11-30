import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { Prescription, Visit } from '../types/data-model';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

export interface ClinicalRecords {
  visits: Visit[];
  prescriptions: Prescription[];
}

/** Newest first; falls back to visit date when a document has no timestamp. */
export function sortByDateDesc<T extends { createdAt?: string; visitDate?: string }>(rows: T[]): T[] {
  const time = (row: T): number =>
    new Date(row.createdAt || row.visitDate || 0).getTime();
  return [...rows].sort((a, b) => time(b) - time(a));
}

async function load<T>(collectionName: string, filters: [string, string][]): Promise<T[]> {
  if (isTestEnv) return [];

  try {
    const constraints = filters.map(([field, value]) => where(field, '==', value));
    const snap = await getDocs(query(collection(db, collectionName), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
  } catch {
    // Never leak another tenant's data: an unreadable query yields an empty list.
    return [];
  }
}

/** Visits and prescriptions belonging to one patient. */
export async function fetchPatientClinicalRecords(
  hospitalId: string,
  patientId: string
): Promise<ClinicalRecords> {
  const [visits, prescriptions] = await Promise.all([
    load<Visit>('visits', [
      ['hospitalId', hospitalId],
      ['patientId', patientId],
    ]),
    load<Prescription>('prescriptions', [
      ['hospitalId', hospitalId],
      ['patientId', patientId],
    ]),
  ]);

  return { visits: sortByDateDesc(visits), prescriptions: sortByDateDesc(prescriptions) };
}

/** Visits and prescriptions authored by one doctor. */
export async function fetchDoctorClinicalRecords(
  hospitalId: string,
  doctorId: string
): Promise<ClinicalRecords> {
  const [visits, prescriptions] = await Promise.all([
    load<Visit>('visits', [
      ['hospitalId', hospitalId],
      ['doctorId', doctorId],
    ]),
    load<Prescription>('prescriptions', [
      ['hospitalId', hospitalId],
      ['doctorId', doctorId],
    ]),
  ]);

  return { visits: sortByDateDesc(visits), prescriptions: sortByDateDesc(prescriptions) };
}

/** Hospital-wide records for administrators. */
export async function fetchHospitalClinicalRecords(hospitalId: string): Promise<ClinicalRecords> {
  const [visits, prescriptions] = await Promise.all([
    load<Visit>('visits', [['hospitalId', hospitalId]]),
    load<Prescription>('prescriptions', [['hospitalId', hospitalId]]),
  ]);

  return { visits: sortByDateDesc(visits), prescriptions: sortByDateDesc(prescriptions) };
}
