import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { FamilyMember } from '../../records/types/data-model';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

// In-memory fallback store for offline tests and development
export const memoryFamilyMembers: FamilyMember[] = [
  {
    id: 'fam_ananya_mother',
    hospitalId: 'hosp_apollo_01',
    primaryPatientId: 'pat_demo_guest',
    name: 'Savitri Sharma',
    relationship: 'parent',
    dateOfBirth: '1962-04-12',
    gender: 'female',
    phone: '+91 9848011223',
    consentGranted: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'fam_ananya_child',
    hospitalId: 'hosp_apollo_01',
    primaryPatientId: 'pat_demo_guest',
    name: 'Aarav Sharma',
    relationship: 'child',
    dateOfBirth: '2016-08-20',
    gender: 'male',
    consentGranted: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

async function withTimeout<T>(promise: Promise<T>, fallback: T, ms = 2500): Promise<T> {
  if (isTestEnv) return fallback;
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

/**
 * Fetch all family members / dependents for the primary patient in the tenant hospital.
 */
export async function fetchFamilyMembers(
  hospitalId: string,
  primaryPatientId: string
): Promise<FamilyMember[]> {
  try {
    const q = query(
      collection(db, 'familyMembers'),
      where('hospitalId', '==', hospitalId),
      where('primaryPatientId', '==', primaryPatientId)
    );
    const snap = await withTimeout(getDocs(q).catch(() => null), null);
    if (!snap) {
      return memoryFamilyMembers.filter(
        (f) => f.hospitalId === hospitalId && f.primaryPatientId === primaryPatientId
      );
    }

    const list: FamilyMember[] = [];
    snap.forEach((docSnap) => {
      list.push(docSnap.data() as FamilyMember);
    });
    return list;
  } catch {
    return memoryFamilyMembers.filter(
      (f) => f.hospitalId === hospitalId && f.primaryPatientId === primaryPatientId
    );
  }
}

export interface CreateFamilyMemberInput {
  hospitalId: string;
  primaryPatientId: string;
  name: string;
  relationship: 'spouse' | 'child' | 'parent' | 'sibling' | 'other';
  dateOfBirth: string;
  gender: 'male' | 'female' | 'other';
  phone?: string;
  abhaNumber?: string;
  consentGranted: boolean;
}

/**
 * Add a new family member dependent.
 */
export async function addFamilyMember(input: CreateFamilyMemberInput): Promise<FamilyMember> {
  const id = `fam_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();

  const newMember: FamilyMember = {
    ...input,
    id,
    createdAt: now,
    updatedAt: now,
  };

  if (!isTestEnv) {
    try {
      const memberRef = doc(db, 'familyMembers', id);
      await withTimeout(setDoc(memberRef, newMember), null);
    } catch {
      // Keep in-memory store in sync
    }
  }

  // Always keep in-memory store in sync
  memoryFamilyMembers.push(newMember);
  return newMember;
}

/**
 * Delete a family member dependent.
 */
export async function deleteFamilyMember(
  hospitalId: string,
  memberId: string,
  primaryPatientId: string
): Promise<void> {
  if (!isTestEnv) {
    try {
      const memberRef = doc(db, 'familyMembers', memberId);
      await withTimeout(deleteDoc(memberRef), null);
    } catch {
      // Keep in-memory store in sync
    }
  }

  const idx = memoryFamilyMembers.findIndex(
    (f) => f.id === memberId && f.hospitalId === hospitalId && f.primaryPatientId === primaryPatientId
  );
  if (idx !== -1) {
    memoryFamilyMembers.splice(idx, 1);
  }
}
