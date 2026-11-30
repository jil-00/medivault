import { httpsCallable } from 'firebase/functions';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db, functions } from '../../../lib/firebase';
import { Slot, Appointment, Doctor } from '../../records/types/data-model';
import { DEMO_HOSPITALS } from '../../hospitals/data/demoHospitals';
import {
  formatDateInTimeZone,
  getDayOfWeekInTimeZone,
  zonedTimeToUtc,
} from '../../../lib/timezone';
import { isTransientBackendError } from '../../../lib/errors';
import {
  fetchDoctorSchedules,
  fetchDoctors,
  type DoctorScheduleConfig,
} from '../../admin/services/adminService';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime(totalMins: number): string {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

function hospitalTimeZone(hospitalId: string): string {
  return DEMO_HOSPITALS.find((h) => h.id === hospitalId)?.timezone ?? 'Asia/Kolkata';
}

// In-memory slot & appointment storage for local/offline simulation and concurrency testing
export let memorySlots: Slot[] = [];
export const memoryAppointments: Appointment[] = [];

// Initialize demo slots for the next 7 days for Dr. Priya Sharma and Dr. Rajesh Verma
export function initializeDemoSlots(hospitalId = 'hosp_apollo_01'): void {
  const doctors = [
    { id: 'doc_sharma_01', duration: 15, fee: 1200 },
    { id: 'doc_verma_01', duration: 20, fee: 1500 },
  ];

  const now = new Date();
  const generated: Slot[] = [];
  const timeZone = hospitalTimeZone(hospitalId);

  doctors.forEach((docInfo) => {
    for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
      const target = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000);
      const dayOfWeek = getDayOfWeekInTimeZone(target, timeZone);
      if (dayOfWeek === 0) continue; // Closed Sunday

      const dateStr = formatDateInTimeZone(target, timeZone);

      // Operating shift: 09:00 - 17:00 with lunch break: 13:00 - 14:00
      const startMins = 9 * 60;
      const endMins = 17 * 60;
      const breakStart = 13 * 60;
      const breakEnd = 14 * 60;

      for (let cur = startMins; cur + docInfo.duration <= endMins; cur += docInfo.duration) {
        if (cur >= breakStart && cur < breakEnd) continue;

        const startStr = minutesToTime(cur);
        const endStr = minutesToTime(cur + docInfo.duration);
        const slotId = `slot_${hospitalId}_${docInfo.id}_${dateStr}_${startStr.replace(':', '')}`;

        generated.push({
          id: slotId,
          hospitalId,
          doctorId: docInfo.id,
          scheduleId: `sched_${docInfo.id}_${dayOfWeek}`,
          date: dateStr,
          startTime: zonedTimeToUtc(dateStr, startStr, timeZone).toISOString(),
          endTime: zonedTimeToUtc(dateStr, endStr, timeZone).toISOString(),
          status: 'available',
          currentBookings: 0,
          maxCapacity: 1,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        });
      }
    }
  });

  memorySlots = generated;
}

// Initialize on module load
initializeDemoSlots();

// ============================================================================
// 1. GENERATE SLOTS FOR NEXT 30 DAYS
// ============================================================================
export async function generateDoctorSlotsForNext30Days(
  hospitalId: string,
  doctorId: string,
  daysAhead = 30
): Promise<Slot[]> {
  const doctors = await fetchDoctors(hospitalId);
  const doctor = doctors.find((d) => d.id === doctorId);
  if (!doctor) throw new Error(`Doctor ${doctorId} not found.`);

  const schedules = await fetchDoctorSchedules(hospitalId, doctorId);
  const schedMap = new Map<number, DoctorScheduleConfig>();
  let leaveDays: string[] = [];

  schedules.forEach((s) => {
    schedMap.set(s.dayOfWeek, s);
    if (s.leaveDays) {
      leaveDays = Array.from(new Set([...leaveDays, ...s.leaveDays]));
    }
  });

  const now = new Date();
  const duration = doctor.slotDurationMinutes || 15;
  const newSlots: Slot[] = [];
  const timeZone = hospitalTimeZone(hospitalId);

  for (let i = 0; i < daysAhead; i++) {
    const target = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const dateStr = formatDateInTimeZone(target, timeZone);
    const dayOfWeek = getDayOfWeekInTimeZone(target, timeZone);

    // Skip doctor leave days
    if (leaveDays.includes(dateStr)) continue;

    // Skip non-operational days
    const daySched = schedMap.get(dayOfWeek);
    if (!daySched || !daySched.isAvailable) continue;

    const startMins = timeToMinutes(daySched.startTime || '09:00');
    const endMins = timeToMinutes(daySched.endTime || '17:00');
    const breakStart = daySched.breakStartTime ? timeToMinutes(daySched.breakStartTime) : -1;
    const breakEnd = daySched.breakEndTime ? timeToMinutes(daySched.breakEndTime) : -1;

    for (let cur = startMins; cur + duration <= endMins; cur += duration) {
      // Skip break window
      if (breakStart >= 0 && breakEnd >= 0 && cur >= breakStart && cur < breakEnd) {
        continue;
      }

      const startStr = minutesToTime(cur);
      const endStr = minutesToTime(cur + duration);
      const slotId = `slot_${hospitalId}_${doctorId}_${dateStr}_${startStr.replace(':', '')}`;

      const slot: Slot = {
        id: slotId,
        hospitalId,
        doctorId,
        scheduleId: `sched_${doctorId}_${dayOfWeek}`,
        date: dateStr,
        startTime: zonedTimeToUtc(dateStr, startStr, timeZone).toISOString(),
        endTime: zonedTimeToUtc(dateStr, endStr, timeZone).toISOString(),
        status: 'available',
        currentBookings: 0,
        maxCapacity: 1,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      newSlots.push(slot);
    }
  }

  // Update memory store (preserving existing booked slots)
  const existingBooked = memorySlots.filter((s) => s.doctorId === doctorId && s.status === 'booked');
  const bookedIds = new Set(existingBooked.map((s) => s.id));
  const merged = newSlots.map((s) => (bookedIds.has(s.id) ? existingBooked.find((b) => b.id === s.id)! : s));

  memorySlots = [...memorySlots.filter((s) => s.doctorId !== doctorId), ...merged];

  if (!isTestEnv) {
    try {
      const callGen = httpsCallable(functions, 'generateDoctorSlots');
      await callGen({ hospitalId, doctorId, daysAhead });
    } catch {
      // Fallback in memory
    }
  }

  return merged;
}

// ============================================================================
// 2. FETCH AVAILABLE SLOTS FOR A DOCTOR ON A DATE
// ============================================================================
export async function fetchAvailableSlots(
  hospitalId: string,
  doctorId: string,
  date: string
): Promise<Slot[]> {
  if (isTestEnv) {
    return memorySlots.filter(
      (s) => s.hospitalId === hospitalId && s.doctorId === doctorId && s.date === date && s.status === 'available'
    );
  }

  try {
    const q = query(
      collection(db, 'slots'),
      where('hospitalId', '==', hospitalId),
      where('doctorId', '==', doctorId),
      where('date', '==', date),
      where('status', '==', 'available')
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Slot));
    }
  } catch {
    // Fall back to memory slots
  }

  return memorySlots.filter(
    (s) => s.hospitalId === hospitalId && s.doctorId === doctorId && s.date === date && s.status === 'available'
  );
}

// ============================================================================
// 3. ATOMIC BOOKING WITH CONCURRENCY IMMUNITY (TRANSACTIONAL)
// ============================================================================
export interface BookAppointmentInput {
  hospitalId: string;
  slotId: string;
  doctorId: string;
  patientId: string;
  departmentId: string;
  chiefComplaint: string;
  familyMemberId?: string;
  bookedBy?: 'patient' | 'receptionist';
  idempotencyKey?: string;
  followUpId?: string;
}

interface BookAppointmentResponse {
  appointmentId: string;
  appointmentNumber: string;
  bookingReference?: string;
  appointmentDate: string;
  sequence?: number;
}

interface RescheduleAppointmentRequest {
  hospitalId: string;
  appointmentId: string;
  newSlotId: string;
}

interface CancelAppointmentRequest {
  hospitalId: string;
  appointmentId: string;
  cancellationReason: string;
}

// Mutex lock for local concurrent transaction simulation
const localSlotLocks = new Set<string>();

export async function bookAppointmentAtomic(input: BookAppointmentInput): Promise<Appointment> {
  const {
    hospitalId,
    slotId,
    doctorId,
    patientId,
    departmentId,
    chiefComplaint,
    familyMemberId,
    idempotencyKey,
    followUpId,
  } = input;

  // 0. Idempotency Check (Prevent duplicate booking under network retries / double-submit)
  if (idempotencyKey) {
    const existing = memoryAppointments.find(
      (a) => a.hospitalId === hospitalId && a.idempotencyKey === idempotencyKey
    );
    if (existing) {
      return existing;
    }
  }

  // 1. Active Appointment Limit Enforcement: Maximum 3 active bookings per patient
  const activeBookings = memoryAppointments.filter(
    (a) =>
      a.hospitalId === hospitalId &&
      a.patientId === patientId &&
      (a.status === 'booked' || a.status === 'checkedIn')
  );

  if (activeBookings.length >= 3) {
    throw new Error('Active appointment limit reached (maximum 3 active bookings per patient).');
  }

  // In non-test production environment, invoke server-side Cloud Function transaction
  if (!isTestEnv) {
    try {
      const bookFn = httpsCallable<BookAppointmentInput, BookAppointmentResponse>(
        functions,
        'bookAppointment'
      );
      const response = await bookFn(input);
      const data = response.data;
      const serverAppt: Appointment = {
        id: data.appointmentId,
        hospitalId,
        appointmentNumber: data.appointmentNumber,
        bookingReference: data.bookingReference || data.appointmentNumber,
        patientId,
        familyMemberId,
        doctorId,
        departmentId,
        slotId,
        appointmentDate: data.appointmentDate,
        type: followUpId ? 'followUp' : 'opd',
        status: 'booked',
        sequence: data.sequence || 0,
        idempotencyKey,
        followUpId,
        chiefComplaint,
        paymentStatus: 'pending',
        bookedBy: input.bookedBy || 'patient',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      memoryAppointments.push(serverAppt);
      return serverAppt;
    } catch (err) {
      // Development only: keep the UI usable when emulators are not running.
      // In production a booking MUST be confirmed by the server, never faked locally.
      if (!isTransientBackendError(err) || !import.meta.env.DEV) {
        throw err;
      }
    }
  }

  // 2. Local Atomic Slot Check & Locking
  if (localSlotLocks.has(slotId)) {
    throw new Error('Slot is currently being booked by another patient (concurrency conflict).');
  }
  localSlotLocks.add(slotId);

  try {
    const slotIdx = memorySlots.findIndex((s) => s.id === slotId);
    if (slotIdx === -1) {
      throw new Error(`Slot ${slotId} not found.`);
    }

    const slot = memorySlots[slotIdx];
    if (!slot) {
      throw new Error(`Slot ${slotId} not found.`);
    }

    // STRICT DOUBLE-BOOKING CHECK
    if (slot.status !== 'available' || slot.currentBookings >= 1) {
      throw new Error('Slot is already booked or unavailable.');
    }

    const apptId = `apt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const nowUtc = new Date().toISOString();
    const appointmentNumber = `APO-${slot.date.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

    // Rule: Do not generate a queue token at booking; tokens are issued at check-in (Step 11).
    // Return a short server-generated booking reference instead.
    const newAppointment: Appointment = {
      id: apptId,
      hospitalId,
      appointmentNumber,
      bookingReference: appointmentNumber,
      patientId,
      familyMemberId,
      doctorId,
      departmentId,
      slotId,
      appointmentDate: slot.startTime,
      type: followUpId ? 'followUp' : 'opd',
      status: 'booked',
      sequence: 0,
      idempotencyKey,
      followUpId,
      chiefComplaint,
      paymentStatus: 'pending',
      bookedBy: input.bookedBy || 'patient',
      createdAt: nowUtc,
      updatedAt: nowUtc,
    };

    // Atomically claim slot
    const updatedSlot: Slot = {
      ...slot,
      status: 'booked',
      currentBookings: 1,
      appointmentId: apptId,
      updatedAt: nowUtc,
    };
    memorySlots[slotIdx] = updatedSlot;

    memoryAppointments.push(newAppointment);

    return newAppointment;
  } finally {
    localSlotLocks.delete(slotId);
  }
}

// ============================================================================
// 4. ATOMIC RESCHEDULING (RELEASE OLD SLOT & CLAIM NEW SLOT)
// ============================================================================
export async function rescheduleAppointmentAtomic(
  hospitalId: string,
  appointmentId: string,
  newSlotId: string
): Promise<Appointment> {
  if (!isTestEnv) {
    try {
      const rescheduleFn = httpsCallable<RescheduleAppointmentRequest, unknown>(
        functions,
        'rescheduleAppointment'
      );
      await rescheduleFn({ hospitalId, appointmentId, newSlotId });
    } catch (err) {
      if (!isTransientBackendError(err) || !import.meta.env.DEV) {
        throw err;
      }
    }
  }

  const apptIdx = memoryAppointments.findIndex(
    (a) => a.id === appointmentId && a.hospitalId === hospitalId
  );
  if (apptIdx === -1) throw new Error('Appointment not found.');

  const appt = memoryAppointments[apptIdx];
  if (!appt) throw new Error('Appointment not found.');
  if (appt.status !== 'booked') throw new Error('Only booked appointments can be rescheduled.');

  const newSlotIdx = memorySlots.findIndex((s) => s.id === newSlotId);
  if (newSlotIdx === -1) throw new Error('Target slot not found.');

  const newSlot = memorySlots[newSlotIdx];
  if (!newSlot) throw new Error('Target slot not found.');
  if (newSlot.status !== 'available' || newSlot.currentBookings >= 1) {
    throw new Error('Target slot is already booked.');
  }

  const nowUtc = new Date().toISOString();

  // Free old slot
  const oldSlotIdx = memorySlots.findIndex((s) => s.id === appt.slotId);
  if (oldSlotIdx !== -1) {
    const oldSlot = memorySlots[oldSlotIdx];
    if (oldSlot) {
      memorySlots[oldSlotIdx] = {
        ...oldSlot,
        status: 'available',
        currentBookings: 0,
        appointmentId: undefined,
        updatedAt: nowUtc,
      };
    }
  }

  // Claim new slot
  memorySlots[newSlotIdx] = {
    ...newSlot,
    status: 'booked',
    currentBookings: 1,
    appointmentId: appt.id,
    updatedAt: nowUtc,
  };

  // Update appointment & increment sequence
  const updatedAppt: Appointment = {
    ...appt,
    slotId: newSlotId,
    appointmentDate: newSlot.startTime,
    sequence: (appt.sequence || 0) + 1,
    updatedAt: nowUtc,
  };

  memoryAppointments[apptIdx] = updatedAppt;
  return updatedAppt;
}

// ============================================================================
// 5. CANCELLATION WITH HOSPITAL CUTOFF POLICY ENFORCEMENT
// ============================================================================
export async function cancelAppointmentWithPolicy(
  hospitalId: string,
  appointmentId: string,
  cancellationReason = 'Cancelled by patient',
  isStaff = false,
  callerUid?: string
): Promise<Appointment> {
  const apptIdx = memoryAppointments.findIndex(
    (a) => a.id === appointmentId && a.hospitalId === hospitalId
  );
  if (apptIdx === -1) throw new Error('Appointment not found.');

  const appt = memoryAppointments[apptIdx];
  if (!appt) throw new Error('Appointment not found.');

  // Patient authorization check
  if (!isStaff && callerUid && appt.patientId !== callerUid) {
    throw new Error('Cannot cancel an appointment belonging to another patient.');
  }

  if (appt.status !== 'booked') throw new Error('Only scheduled appointments can be cancelled.');

  // Fetch Hospital Cancellation Policy (e.g. 2-hour cutoff)
  const hospital = DEMO_HOSPITALS.find((h) => h.id === hospitalId);
  const cutoffHours = hospital?.cancellationPolicy?.cutoffHours ?? 2;

  // Time difference in hours
  const apptTime = new Date(appt.appointmentDate).getTime();
  const nowTime = Date.now();
  const hoursRemaining = (apptTime - nowTime) / (1000 * 60 * 60);

  if (hoursRemaining < cutoffHours && !isStaff) {
    throw new Error(
      `Cancellation denied: Hospital policy prohibits cancellations within ${cutoffHours} hours of appointment.`
    );
  }

  if (!isTestEnv) {
    try {
      const cancelFn = httpsCallable<CancelAppointmentRequest, unknown>(
        functions,
        'cancelAppointment'
      );
      await cancelFn({ hospitalId, appointmentId, cancellationReason });
    } catch (err) {
      if (!isTransientBackendError(err) || !import.meta.env.DEV) {
        throw err;
      }
    }
  }

  const nowUtc = new Date().toISOString();

  // Free booked slot
  const slotIdx = memorySlots.findIndex((s) => s.id === appt.slotId);
  if (slotIdx !== -1) {
    const targetSlot = memorySlots[slotIdx];
    if (targetSlot) {
      memorySlots[slotIdx] = {
        ...targetSlot,
        status: 'available',
        currentBookings: 0,
        appointmentId: undefined,
        updatedAt: nowUtc,
      };
    }
  }

  // Mark appointment cancelled
  const updatedAppt: Appointment = {
    ...appt,
    status: 'cancelled',
    cancellationReason,
    updatedAt: nowUtc,
  };

  memoryAppointments[apptIdx] = updatedAppt;
  return updatedAppt;
}

// ============================================================================
// 6. FETCH PATIENT APPOINTMENTS & "MY DOCTORS"
// ============================================================================
export async function fetchPatientAppointments(
  hospitalId: string,
  patientId: string
): Promise<Appointment[]> {
  if (!isTestEnv) {
    try {
      const q = query(
        collection(db, 'appointments'),
        where('hospitalId', '==', hospitalId),
        where('patientId', '==', patientId)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        return snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Appointment))
          .sort((a, b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime());
      }
    } catch {
      // fallback to memory
    }
  }

  return memoryAppointments
    .filter((a) => a.hospitalId === hospitalId && a.patientId === patientId)
    .sort((a, b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime());
}

/**
 * Fetch doctors who previously treated this patient OR their family dependents.
 * Strictly scoped to the current hospitalId.
 */
export async function fetchMyDoctors(
  hospitalId: string,
  patientId: string,
  familyMemberIds: string[] = []
): Promise<Doctor[]> {
  const allAppts = memoryAppointments.filter((a) => {
    if (a.hospitalId !== hospitalId) return false;
    if (a.patientId === patientId) return true;
    if (a.familyMemberId && familyMemberIds.includes(a.familyMemberId)) return true;
    return false;
  });

  const doctorIds = Array.from(new Set(allAppts.map((a) => a.doctorId)));
  const allDoctors = await fetchDoctors(hospitalId);
  return allDoctors.filter((doc) => doctorIds.includes(doc.id));
}
