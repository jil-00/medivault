import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../../../lib/firebase';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

export type DocumentCategory = 'prescription' | 'labReport' | 'discharge' | 'scan' | 'other';

export interface PatientDocument {
  id: string;
  hospitalId: string;
  patientId: string;
  name: string;
  category: DocumentCategory;
  storagePath: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
}

export interface ShareLink {
  token: string;
  hospitalId: string;
  documentId: string;
  documentName: string;
  url: string;
  expiresAt: string;
  /** Numeric expiry so Firestore rules can compare it to request.time. */
  expiresAtMs: number;
  createdBy: string;
  createdAt: string;
}

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export function isAllowedDocument(file: File): boolean {
  const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
  return allowed.includes(file.type) && file.size > 0 && file.size <= MAX_DOCUMENT_BYTES;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function uploadPatientDocument(
  hospitalId: string,
  patientId: string,
  uploadedBy: string,
  category: DocumentCategory,
  file: File
): Promise<PatientDocument> {
  const safeName = file.name.replace(/[^\w.-]+/g, '_');
  const storagePath = `records/${hospitalId}/${patientId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, file, { contentType: file.type });
  const url = await getDownloadURL(storageRef);

  const now = new Date().toISOString();
  const record: Omit<PatientDocument, 'id'> = {
    hospitalId,
    patientId,
    name: file.name,
    category,
    storagePath,
    url,
    mimeType: file.type,
    sizeBytes: file.size,
    uploadedBy,
    createdAt: now,
  };

  const created = await addDoc(collection(db, 'documents'), record);
  return { id: created.id, ...record };
}

export async function fetchPatientDocuments(
  hospitalId: string,
  patientId: string
): Promise<PatientDocument[]> {
  if (isTestEnv) return [];

  try {
    const snap = await getDocs(
      query(
        collection(db, 'documents'),
        where('hospitalId', '==', hospitalId),
        where('patientId', '==', patientId)
      )
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as PatientDocument))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    return [];
  }
}

export async function createShareLink(
  documentRecord: PatientDocument,
  createdBy: string,
  hoursValid = 24
): Promise<ShareLink> {
  const token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + hoursValid * 60 * 60 * 1000).toISOString();

  const link: ShareLink = {
    token,
    hospitalId: documentRecord.hospitalId,
    documentId: documentRecord.id,
    documentName: documentRecord.name,
    url: documentRecord.url,
    expiresAt,
    expiresAtMs: new Date(expiresAt).getTime(),
    createdBy,
    createdAt: now.toISOString(),
  };

  if (isTestEnv) return link;

  await addDoc(collection(db, 'shareTokens'), link);
  return link;
}

export function isShareLinkExpired(link: Pick<ShareLink, 'expiresAt'>, now = new Date()): boolean {
  return new Date(link.expiresAt).getTime() <= now.getTime();
}

export function shareUrl(token: string, origin?: string): string {
  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/share/${token}`;
}

/**
 * Reads a capability link. A token reveals exactly one document URL and expires,
 * so a shared copy of a medical record never grants access to the rest of the chart.
 */
export async function resolveShareLink(token: string): Promise<ShareLink | null> {
  if (isTestEnv || !token) return null;

  try {
    const snap = await getDoc(doc(db, 'shareTokens', token));
    if (!snap.exists()) return null;
    const data = snap.data() as ShareLink;
    if (isShareLinkExpired(data)) return null;
    return data;
  } catch {
    return null;
  }
}
