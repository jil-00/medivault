import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { z } from 'zod';
import { db, storage } from '../../../lib/firebase';
import { LabReport } from '../types/data-model';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

export const LabResultSchema = z.object({
  testName: z.string().trim().min(1, 'Test name is required'),
  value: z.string().trim().min(1, 'Result value is required'),
  unit: z.string().trim().default(''),
  referenceRange: z.string().trim().default(''),
  isAbnormal: z.boolean().default(false),
});

export const LabReportInputSchema = z.object({
  testName: z.string().trim().min(2, 'Enter the test name'),
  category: z.enum(['pathology', 'radiology', 'biochemistry', 'microbiology']),
  status: z.enum(['ordered', 'sampleCollected', 'inAnalysis', 'ready', 'cancelled']).default('ordered'),
  normalFlag: z.enum(['normal', 'abnormal', 'critical']).default('normal'),
  results: z.array(LabResultSchema).default([]),
});

export type LabReportInput = z.infer<typeof LabReportInputSchema>;

export async function fetchPatientLabReports(
  hospitalId: string,
  patientId: string
): Promise<LabReport[]> {
  return fetchReports(hospitalId, 'patientId', patientId);
}

export async function fetchDoctorLabReports(
  hospitalId: string,
  doctorId: string
): Promise<LabReport[]> {
  return fetchReports(hospitalId, 'doctorId', doctorId);
}

export async function fetchHospitalLabReports(hospitalId: string): Promise<LabReport[]> {
  return fetchReports(hospitalId, null, null);
}

async function fetchReports(
  hospitalId: string,
  field: 'patientId' | 'doctorId' | null,
  value: string | null
): Promise<LabReport[]> {
  if (isTestEnv) return [];

  try {
    const constraints = [where('hospitalId', '==', hospitalId)];
    if (field && value) constraints.push(where(field, '==', value));
    const snap = await getDocs(query(collection(db, 'labReports'), ...constraints));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as LabReport))
      .sort((a, b) => new Date(b.orderedDate).getTime() - new Date(a.orderedDate).getTime());
  } catch {
    return [];
  }
}

export async function createLabReport(
  hospitalId: string,
  patientId: string,
  doctorId: string,
  orderedBy: string,
  input: LabReportInput
): Promise<LabReport> {
  const parsed = LabReportInputSchema.parse(input);
  const now = new Date().toISOString();

  const report: LabReport = {
    id: `lab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    hospitalId,
    patientId,
    doctorId,
    testName: parsed.testName,
    category: parsed.category,
    orderedDate: now,
    status: parsed.status,
    results: parsed.results,
    normalFlag: parsed.normalFlag,
    orderedBy,
    createdAt: now,
    updatedAt: now,
  };

  if (isTestEnv) return report;

  const created = await addDoc(collection(db, 'labReports'), report);
  return { ...report, id: created.id };
}

export async function updateLabReportStatus(
  reportId: string,
  status: LabReport['status'],
  extra: Partial<Pick<LabReport, 'normalFlag' | 'verifiedBy'>> = {}
): Promise<void> {
  if (isTestEnv) return;
  await updateDoc(doc(db, 'labReports', reportId), {
    status,
    ...(status === 'ready' ? { resultDate: new Date().toISOString() } : {}),
    ...extra,
    updatedAt: new Date().toISOString(),
  });
}

/** Uploads a scanned report PDF/image and links it to the lab report document. */
export async function attachLabReportFile(
  hospitalId: string,
  patientId: string,
  reportId: string,
  file: File
): Promise<string> {
  const path = `labReports/${hospitalId}/${patientId}/${Date.now()}_${file.name}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type || 'application/pdf' });
  const url = await getDownloadURL(storageRef);
  await updateDoc(doc(db, 'labReports', reportId), {
    reportFileUrl: url,
    status: 'ready',
    resultDate: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  return url;
}
