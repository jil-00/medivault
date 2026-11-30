import { httpsCallable } from 'firebase/functions';
import { collection, doc, getDocs, setDoc, query, where } from 'firebase/firestore';
import { db, functions } from '../../../lib/firebase';
import { Department, Doctor, AuditLog } from '../../records/types/data-model';
import { Hospital } from '../../hospitals/schemas/hospital.schema';
import { DEMO_HOSPITALS } from '../../hospitals/data/demoHospitals';

// Initial Demo Departments
export const INITIAL_DEPARTMENTS: Department[] = [
  {
    id: 'dept_cardio_01',
    hospitalId: 'hosp_apollo_01',
    name: 'Cardiology',
    code: 'CARD',
    description: 'Comprehensive cardiovascular disease care and interventional diagnostics.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'dept_neuro_01',
    hospitalId: 'hosp_apollo_01',
    name: 'Neurology',
    code: 'NEUR',
    description: 'Brain, spinal cord, and peripheral nervous system care.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'dept_pedia_01',
    hospitalId: 'hosp_apollo_01',
    name: 'Pediatrics',
    code: 'PED',
    description: 'Child health, immunization, and adolescent medicine.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'dept_ortho_02',
    hospitalId: 'hosp_metro_02',
    name: 'Orthopedics',
    code: 'ORTH',
    description: 'Musculoskeletal trauma, joint replacement, and sports surgery.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'dept_ent_02',
    hospitalId: 'hosp_metro_02',
    name: 'ENT & Head-Neck',
    code: 'ENT',
    description: 'Ear, nose, and throat diagnostic evaluation.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

// Initial Demo Doctors
export const INITIAL_DOCTORS: Doctor[] = [
  {
    id: 'doc_sharma_01',
    hospitalId: 'hosp_apollo_01',
    userId: 'doctor_apollo_01_uid',
    name: 'Dr. Priya Sharma',
    email: 'dr.sharma@apollo.medivault.local',
    phone: '+91 98765 43211',
    departmentId: 'dept_cardio_01',
    specialization: 'Interventional Cardiology',
    qualifications: ['MBBS', 'MD (Medicine)', 'DM (Cardiology)'],
    registrationNumber: 'NMC-TS-2015-84920',
    consultationFee: 1200,
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    slotDurationMinutes: 15,
    roomNumber: 'OPD Chamber 104',
    bio: 'Senior Consultant Interventional Cardiologist with 14+ years experience.',
    avatarUrl: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=128&auto=format&fit=crop&q=80',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'doc_verma_01',
    hospitalId: 'hosp_apollo_01',
    userId: 'doctor_apollo_02_uid',
    name: 'Dr. Rajesh Verma',
    email: 'dr.verma@apollo.medivault.local',
    phone: '+91 98765 43212',
    departmentId: 'dept_neuro_01',
    specialization: 'Clinical Neurology & Epilepsy',
    qualifications: ['MBBS', 'MD', 'DM (Neurology)'],
    registrationNumber: 'NMC-TS-2012-44102',
    consultationFee: 1500,
    availableDays: ['Monday', 'Wednesday', 'Friday', 'Saturday'],
    slotDurationMinutes: 20,
    roomNumber: 'OPD Chamber 208',
    bio: 'Specialist in complex neurological disorders and EEG diagnostics.',
    avatarUrl: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=128&auto=format&fit=crop&q=80',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'doc_rao_02',
    hospitalId: 'hosp_metro_02',
    userId: 'doctor_metro_01_uid',
    name: 'Dr. Vikram Rao',
    email: 'dr.rao@metro.medivault.local',
    phone: '+91 98765 43213',
    departmentId: 'dept_ortho_02',
    specialization: 'Orthopedic Joint Reconstruction',
    qualifications: ['MBBS', 'MS (Orthopedics)', 'MCh'],
    registrationNumber: 'NMC-TS-2016-99211',
    consultationFee: 1000,
    availableDays: ['Tuesday', 'Thursday', 'Saturday'],
    slotDurationMinutes: 15,
    roomNumber: 'Chamber 12B',
    bio: 'Lead joint replacement surgeon specializing in arthroscopy.',
    avatarUrl: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=128&auto=format&fit=crop&q=80',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

// Initial Doctor Schedules (Weekly Shifts, Breaks, Leave Days)
export interface DoctorScheduleConfig {
  doctorId: string;
  hospitalId: string;
  dayOfWeek: number; // 0=Sun..6=Sat
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  breakStartTime?: string; // e.g. 13:00
  breakEndTime?: string;   // e.g. 14:00
  slotDurationMinutes: number;
  isAvailable: boolean;
  leaveDays?: string[]; // YYYY-MM-DD
}

export const INITIAL_SCHEDULES: DoctorScheduleConfig[] = [
  {
    doctorId: 'doc_sharma_01',
    hospitalId: 'hosp_apollo_01',
    dayOfWeek: 1, // Monday
    startTime: '09:00',
    endTime: '17:00',
    breakStartTime: '13:00',
    breakEndTime: '14:00',
    slotDurationMinutes: 15,
    isAvailable: true,
    leaveDays: ['2026-12-25', '2026-12-31'],
  },
  {
    doctorId: 'doc_sharma_01',
    hospitalId: 'hosp_apollo_01',
    dayOfWeek: 2, // Tuesday
    startTime: '09:00',
    endTime: '17:00',
    breakStartTime: '13:00',
    breakEndTime: '14:00',
    slotDurationMinutes: 15,
    isAvailable: true,
  },
  {
    doctorId: 'doc_sharma_01',
    hospitalId: 'hosp_apollo_01',
    dayOfWeek: 3, // Wednesday
    startTime: '09:00',
    endTime: '17:00',
    breakStartTime: '13:00',
    breakEndTime: '14:00',
    slotDurationMinutes: 15,
    isAvailable: true,
  },
  {
    doctorId: 'doc_sharma_01',
    hospitalId: 'hosp_apollo_01',
    dayOfWeek: 4, // Thursday
    startTime: '09:00',
    endTime: '17:00',
    breakStartTime: '13:00',
    breakEndTime: '14:00',
    slotDurationMinutes: 15,
    isAvailable: true,
  },
  {
    doctorId: 'doc_sharma_01',
    hospitalId: 'hosp_apollo_01',
    dayOfWeek: 5, // Friday
    startTime: '09:00',
    endTime: '17:00',
    breakStartTime: '13:00',
    breakEndTime: '14:00',
    slotDurationMinutes: 15,
    isAvailable: true,
  },
];

// In-memory tenant store for testing & live session mutations
let memoryDepartments = [...INITIAL_DEPARTMENTS];
let memoryDoctors = [...INITIAL_DOCTORS];
let memorySchedules = [...INITIAL_SCHEDULES];
const memoryAuditLogs: AuditLog[] = [
  {
    id: 'log_seed_01',
    hospitalId: 'hosp_apollo_01',
    actorUid: 'admin_apollo_01',
    actorEmail: 'admin@apollo.medivault.local',
    actorRole: 'hospitalAdmin',
    action: 'CREATE',
    resourceType: 'department',
    resourceId: 'dept_cardio_01',
    ipAddress: '127.0.0.1',
    userAgent: 'MediVault Admin Client',
    details: { name: 'Cardiology', code: 'CARD' },
    timestamp: '2026-11-29T08:00:00Z',
  },
  {
    id: 'log_seed_02',
    hospitalId: 'hosp_apollo_01',
    actorUid: 'admin_apollo_01',
    actorEmail: 'admin@apollo.medivault.local',
    actorRole: 'hospitalAdmin',
    action: 'CREATE',
    resourceType: 'doctor',
    resourceId: 'doc_sharma_01',
    ipAddress: '127.0.0.1',
    userAgent: 'MediVault Admin Client',
    details: { name: 'Dr. Priya Sharma', registrationNumber: 'NMC-TS-2015-84920' },
    timestamp: '2026-11-29T08:30:00Z',
  },
];

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

function withTimeout<T>(promise: Promise<T>, ms = 800): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms)
    ),
  ]);
}

/**
 * Executes Cloud Function `recordAuditLog` to write server-side audit logs.
 * Falls back to local in-memory audit trail when running without live function emulator.
 */
export async function writeServerAuditLog(params: {
  hospitalId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'VIEW_PHI' | 'LOGIN' | 'LOGOUT';
  resourceType: 'department' | 'doctor' | 'doctorSchedule' | 'hospitalSettings' | 'appointment' | 'visit';
  resourceId: string;
  details?: Record<string, unknown>;
  actorEmail?: string;
  actorRole?: 'patient' | 'doctor' | 'receptionist' | 'hospitalAdmin' | 'superAdmin';
}): Promise<string> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const timestamp = new Date().toISOString();

  const mockLog: AuditLog = {
    id: logId,
    hospitalId: params.hospitalId,
    actorUid: 'admin_active_session',
    actorEmail: params.actorEmail || 'admin@hospital.medivault.local',
    actorRole: params.actorRole || 'hospitalAdmin',
    action: params.action,
    resourceType: params.resourceType as AuditLog['resourceType'],
    resourceId: params.resourceId,
    ipAddress: '127.0.0.1',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'MediVault Node Runtime',
    details: params.details || {},
    timestamp,
  };

  if (isTestEnv) {
    memoryAuditLogs.unshift(mockLog);
    return logId;
  }

  try {
    const callRecordAuditLog = httpsCallable(functions, 'recordAuditLog');
    const result = await callRecordAuditLog({
      hospitalId: params.hospitalId,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: params.details || {},
    });
    const data = result.data as { success: boolean; logId: string };
    return data.logId || logId;
  } catch {
    // Local fallback for offline/emulator environments
    memoryAuditLogs.unshift(mockLog);
    return logId;
  }
}

// ============================================================================
// DEPARTMENT SERVICES
// ============================================================================

export async function fetchDepartments(hospitalId: string): Promise<Department[]> {
  if (isTestEnv) {
    return memoryDepartments.filter((d) => d.hospitalId === hospitalId);
  }

  try {
    const q = query(collection(db, 'departments'), where('hospitalId', '==', hospitalId));
    const snap = await withTimeout(getDocs(q), 800);
    if (!snap.empty) {
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Department));
    }
  } catch {
    // Fall back to memory store
  }
  return memoryDepartments.filter((d) => d.hospitalId === hospitalId);
}

export async function saveDepartment(
  dept: Omit<Department, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<Department> {
  const isUpdate = Boolean(dept.id);
  const id = dept.id || `dept_${Date.now()}`;
  const now = new Date().toISOString();

  const fullDept: Department = {
    id,
    hospitalId: dept.hospitalId,
    name: dept.name,
    code: dept.code.toUpperCase(),
    description: dept.description,
    headDoctorId: dept.headDoctorId,
    isActive: dept.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };

  if (isUpdate) {
    memoryDepartments = memoryDepartments.map((d) => (d.id === id ? fullDept : d));
  } else {
    memoryDepartments.push(fullDept);
  }

  if (!isTestEnv) {
    try {
      await setDoc(doc(db, 'departments', id), fullDept, { merge: true });
    } catch {
      // Persisted in memory
    }
  }

  await writeServerAuditLog({
    hospitalId: fullDept.hospitalId,
    action: isUpdate ? 'UPDATE' : 'CREATE',
    resourceType: 'department',
    resourceId: id,
    details: { name: fullDept.name, code: fullDept.code, isActive: fullDept.isActive },
  });

  return fullDept;
}

// ============================================================================
// DOCTOR SERVICES
// ============================================================================

export async function fetchDoctors(hospitalId: string): Promise<Doctor[]> {
  if (isTestEnv) {
    return memoryDoctors.filter((d) => d.hospitalId === hospitalId);
  }

  try {
    const q = query(collection(db, 'doctors'), where('hospitalId', '==', hospitalId));
    const snap = await withTimeout(getDocs(q), 800);
    if (!snap.empty) {
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Doctor));
    }
  } catch {
    // Fall back to memory store
  }
  return memoryDoctors.filter((d) => d.hospitalId === hospitalId);
}

export async function saveDoctor(
  doctor: Omit<Doctor, 'id' | 'createdAt' | 'updatedAt' | 'userId'> & { id?: string; userId?: string }
): Promise<Doctor> {
  const isUpdate = Boolean(doctor.id);
  const id = doctor.id || `doc_${Date.now()}`;
  const now = new Date().toISOString();
  // Editing a doctor must never rotate the auth uid their account is bound to.
  const existingUserId = memoryDoctors.find((d) => d.id === id)?.userId;

  const fullDoctor: Doctor = {
    id,
    hospitalId: doctor.hospitalId,
    userId: doctor.userId || existingUserId || `uid_${id}`,
    languages: doctor.languages,
    name: doctor.name,
    email: doctor.email,
    phone: doctor.phone,
    departmentId: doctor.departmentId,
    specialization: doctor.specialization,
    qualifications: doctor.qualifications,
    registrationNumber: doctor.registrationNumber,
    consultationFee: doctor.consultationFee,
    availableDays: doctor.availableDays,
    slotDurationMinutes: doctor.slotDurationMinutes || 15,
    roomNumber: doctor.roomNumber,
    bio: doctor.bio,
    avatarUrl: doctor.avatarUrl,
    isActive: doctor.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };

  if (isUpdate) {
    memoryDoctors = memoryDoctors.map((d) => (d.id === id ? fullDoctor : d));
  } else {
    memoryDoctors.push(fullDoctor);
  }

  if (!isTestEnv) {
    try {
      await setDoc(doc(db, 'doctors', id), fullDoctor, { merge: true });
    } catch {
      // Persisted in memory
    }
  }

  await writeServerAuditLog({
    hospitalId: fullDoctor.hospitalId,
    action: isUpdate ? 'UPDATE' : 'CREATE',
    resourceType: 'doctor',
    resourceId: id,
    details: {
      name: fullDoctor.name,
      registrationNumber: fullDoctor.registrationNumber,
      specialization: fullDoctor.specialization,
      fee: fullDoctor.consultationFee,
      slotLength: fullDoctor.slotDurationMinutes,
    },
  });

  return fullDoctor;
}

// ============================================================================
// DOCTOR SCHEDULE, BREAK & LEAVE SERVICES
// ============================================================================

export async function fetchDoctorSchedules(hospitalId: string, doctorId: string): Promise<DoctorScheduleConfig[]> {
  if (!isTestEnv) {
    try {
      const q = query(
        collection(db, 'doctorSchedules'),
        where('hospitalId', '==', hospitalId),
        where('doctorId', '==', doctorId)
      );
      const snap = await withTimeout(getDocs(q), 1500);
      if (!snap.empty) {
        const schedules = snap.docs.map((d) => d.data() as DoctorScheduleConfig);
        // Keep the in-memory copy warm so slot generation works offline too.
        for (const schedule of schedules) {
          const idx = memorySchedules.findIndex(
            (s) =>
              s.hospitalId === schedule.hospitalId &&
              s.doctorId === schedule.doctorId &&
              s.dayOfWeek === schedule.dayOfWeek
          );
          if (idx >= 0) memorySchedules[idx] = schedule;
          else memorySchedules.push(schedule);
        }
        return schedules;
      }
    } catch {
      // Fall back to the in-memory store when Firestore is unreachable.
    }
  }

  return memorySchedules.filter((s) => s.hospitalId === hospitalId && s.doctorId === doctorId);
}

export async function saveDoctorSchedule(config: DoctorScheduleConfig): Promise<void> {
  const existingIdx = memorySchedules.findIndex(
    (s) =>
      s.hospitalId === config.hospitalId &&
      s.doctorId === config.doctorId &&
      s.dayOfWeek === config.dayOfWeek
  );

  if (existingIdx >= 0) {
    memorySchedules[existingIdx] = config;
  } else {
    memorySchedules.push(config);
  }

  const scheduleId = `sched_${config.doctorId}_${config.dayOfWeek}`;
  if (!isTestEnv) {
    try {
      await setDoc(
        doc(db, 'doctorSchedules', scheduleId),
        {
          id: scheduleId,
          hospitalId: config.hospitalId,
          doctorId: config.doctorId,
          dayOfWeek: config.dayOfWeek,
          startTime: config.startTime,
          endTime: config.endTime,
          breakStartTime: config.breakStartTime,
          breakEndTime: config.breakEndTime,
          slotDurationMinutes: config.slotDurationMinutes,
          isAvailable: config.isAvailable,
          leaveDays: config.leaveDays || [],
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // In-memory fallback
    }
  }

  await writeServerAuditLog({
    hospitalId: config.hospitalId,
    action: 'UPDATE',
    resourceType: 'doctorSchedule',
    resourceId: scheduleId,
    details: {
      doctorId: config.doctorId,
      dayOfWeek: config.dayOfWeek,
      hours: `${config.startTime}-${config.endTime}`,
      break: `${config.breakStartTime || 'none'}-${config.breakEndTime || 'none'}`,
    },
  });
}

export async function saveDoctorLeaveDays(
  hospitalId: string,
  doctorId: string,
  leaveDays: string[]
): Promise<void> {
  memorySchedules = memorySchedules.map((s) => {
    if (s.hospitalId === hospitalId && s.doctorId === doctorId) {
      return { ...s, leaveDays };
    }
    return s;
  });

  await writeServerAuditLog({
    hospitalId,
    action: 'UPDATE',
    resourceType: 'doctorSchedule',
    resourceId: `leave_${doctorId}`,
    details: { doctorId, leaveDays },
  });
}

// ============================================================================
// HOSPITAL SETTINGS SERVICES (BRANDING, TIMEZONE, CANCELLATION, REMINDERS)
// ============================================================================

export async function updateHospitalSettings(
  hospitalId: string,
  updates: Partial<Hospital>
): Promise<Hospital> {
  const target = DEMO_HOSPITALS.find((h) => h.id === hospitalId);
  if (!target) {
    throw new Error(`Hospital tenant ${hospitalId} not found.`);
  }

  const updated: Hospital = {
    ...target,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  // Mutate in-memory demo array
  const idx = DEMO_HOSPITALS.findIndex((h) => h.id === hospitalId);
  if (idx >= 0) {
    DEMO_HOSPITALS[idx] = updated;
  }

  if (!isTestEnv) {
    try {
      await setDoc(doc(db, 'hospitals', hospitalId), updated, { merge: true });
    } catch {
      // In-memory fallback
    }
  }

  await writeServerAuditLog({
    hospitalId,
    action: 'UPDATE',
    resourceType: 'hospitalSettings',
    resourceId: hospitalId,
    details: {
      name: updated.name,
      primaryColor: updated.primaryColor,
      timezone: updated.timezone,
      cancellationCutoff: updated.cancellationPolicy?.cutoffHours,
      reminders: updated.reminderSettings?.channels,
    },
  });

  return updated;
}

// ============================================================================
// AUDIT LOGS QUERY SERVICE
// ============================================================================

export async function fetchAuditLogs(hospitalId: string): Promise<AuditLog[]> {
  if (isTestEnv) {
    return memoryAuditLogs
      .filter((l) => l.hospitalId === hospitalId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  try {
    const q = query(collection(db, 'auditLogs'), where('hospitalId', '==', hospitalId));
    const snap = await withTimeout(getDocs(q), 800);
    if (!snap.empty) {
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as AuditLog))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }
  } catch {
    // In-memory fallback
  }
  return memoryAuditLogs
    .filter((l) => l.hospitalId === hospitalId)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}
