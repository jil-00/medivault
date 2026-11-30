import { doc, getDoc, setDoc } from 'firebase/firestore';
import { z } from 'zod';
import { db } from '../../../lib/firebase';
import { stripUndefined } from '../../../lib/utils';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

/**
 * A patient profile is stored at `patients/{hospitalId}__{authUid}`. The clinical
 * documents still join on the auth uid, while the composite key gives the same
 * person an independent profile in every hospital they visit.
 */
export const PatientProfileSchema = z.object({
  name: z.string().trim().min(2, 'Enter the patient name'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{10,15}$/, 'Enter a valid phone number'),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter the date of birth as YYYY-MM-DD')
    .optional()
    .or(z.literal('')),
  gender: z.enum(['female', 'male', 'other']).optional(),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']).optional(),
  address: z.string().trim().max(300).optional(),
  emergencyContactName: z.string().trim().max(80).optional(),
  emergencyContactPhone: z.string().trim().max(20).optional(),
  allergies: z.string().trim().max(300).optional(),
  abhaNumber: z
    .string()
    .trim()
    .regex(/^(\d{14})?$/, 'ABHA number is 14 digits')
    .optional()
    .or(z.literal('')),
});

export type PatientProfileInput = z.infer<typeof PatientProfileSchema>;

export interface PatientProfile extends PatientProfileInput {
  uid: string;
  hospitalId: string;
  email: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Canonical document id for a patient profile within one hospital. */
export function patientDocId(hospitalId: string, uid: string): string {
  return `${hospitalId}__${uid}`;
}

export async function fetchPatientProfile(
  hospitalId: string,
  uid: string
): Promise<PatientProfile | null> {
  if (isTestEnv) return null;

  try {
    const snap = await getDoc(doc(db, 'patients', patientDocId(hospitalId, uid)));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<PatientProfile>;
    // Never render a profile that belongs to another tenant.
    if (data.hospitalId && data.hospitalId !== hospitalId) return null;
    return {
      uid,
      hospitalId: data.hospitalId ?? hospitalId,
      name: data.name ?? 'Patient',
      phone: data.phone ?? '',
      dateOfBirth: data.dateOfBirth ?? '',
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      address: data.address,
      emergencyContactName: data.emergencyContactName,
      emergencyContactPhone: data.emergencyContactPhone,
      allergies: data.allergies,
      abhaNumber: data.abhaNumber,
      email: data.email ?? null,
      createdAt: data.createdAt ?? new Date().toISOString(),
      updatedAt: data.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    // Rules denial / offline: treat as "no profile yet" rather than leaking data.
    return null;
  }
}

export async function savePatientProfile(
  hospitalId: string,
  uid: string,
  email: string | null,
  input: PatientProfileInput
): Promise<PatientProfile> {
  const parsed = PatientProfileSchema.parse(input);
  const now = new Date().toISOString();

  const profile: PatientProfile = {
    ...parsed,
    uid,
    hospitalId,
    email,
    createdAt: now,
    updatedAt: now,
  };

  if (isTestEnv) return profile;

  await setDoc(
    doc(db, 'patients', patientDocId(hospitalId, uid)),
    stripUndefined({
      uid,
      hospitalId,
      email,
      ...parsed,
      dateOfBirth: parsed.dateOfBirth || null,
      abhaNumber: parsed.abhaNumber || null,
      updatedAt: now,
      createdAt: now,
    }),
    { merge: true }
  );

  return profile;
}

/**
 * Resolves display names for a set of patient uids so staff screens can show a
 * person instead of a Firebase id. Missing profiles fall back to a short id.
 */
export async function fetchPatientNames(
  hospitalId: string,
  uids: string[]
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = Array.from(new Set(uids.filter(Boolean)));
  if (isTestEnv || unique.length === 0) return names;

  const results = await Promise.all(
    unique.map(async (uid) => {
      try {
        const snap = await getDoc(doc(db, 'patients', patientDocId(hospitalId, uid)));
        if (!snap.exists()) return null;
        const data = snap.data() as { hospitalId?: string; name?: string };
        if (data.hospitalId && data.hospitalId !== hospitalId) return null;
        return { uid, name: data.name || null };
      } catch {
        return null;
      }
    })
  );

  for (const row of results) {
    if (row?.name) names.set(row.uid, row.name);
  }
  return names;
}

/** Human label used everywhere a patient id would otherwise leak into the UI. */
export function patientLabel(uid: string, names: Map<string, string>): string {
  return names.get(uid) ?? `Patient ${uid.slice(0, 8).toUpperCase()}`;
}
