import { collection, doc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { Appointment, Doctor } from '../../records/types/data-model';
import { fetchDoctors } from '../../admin/services/adminService';
import { bookAppointmentAtomic, fetchAvailableSlots } from '../../appointments/services/bookingService';
import { Slot } from '../../records/types/data-model';
import { writeServerAuditLog } from '../../admin/services/adminService';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

/** Local calendar date (YYYY-MM-DD) for an instant in the hospital timezone. */
export function localDateKey(instant: Date | string, timeZone: string): string {
  const date = typeof instant === 'string' ? new Date(instant) : instant;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Next queue token for a day: one past the highest token already issued. */
export function nextTokenNumber(appointments: Appointment[]): number {
  const issued = appointments
    .map((a) => a.tokenNumber ?? 0)
    .filter((n) => Number.isFinite(n) && n > 0);
  return issued.length === 0 ? 1 : Math.max(...issued) + 1;
}

export function sortByQueuePosition(appointments: Appointment[]): Appointment[] {
  return [...appointments].sort((a, b) => {
    const ta = a.tokenNumber ?? Number.MAX_SAFE_INTEGER;
    const tb = b.tokenNumber ?? Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime();
  });
}

/** Every appointment scheduled today at this hospital, in any queue-relevant state. */
export async function fetchTodayAppointments(
  hospitalId: string,
  timeZone: string
): Promise<Appointment[]> {
  if (isTestEnv) return [];

  try {
    const snap = await getDocs(
      query(
        collection(db, 'appointments'),
        where('hospitalId', '==', hospitalId),
        where('status', 'in', ['booked', 'checkedIn', 'inConsultation', 'completed', 'noShow'])
      )
    );
    const today = localDateKey(new Date(), timeZone);
    return sortByQueuePosition(
      snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Appointment))
        .filter((a) => localDateKey(a.appointmentDate, timeZone) === today)
    );
  } catch {
    // Rules denial or offline: an empty desk is safer than another tenant's list.
    return [];
  }
}

export async function checkInAppointment(
  hospitalId: string,
  appointment: Appointment,
  tokenNumber: number
): Promise<void> {
  const now = new Date().toISOString();

  if (isTestEnv) return;

  await updateDoc(doc(db, 'appointments', appointment.id), {
    status: 'checkedIn',
    tokenNumber,
    checkedInAt: now,
    updatedAt: now,
  });

  await writeServerAuditLog({
    hospitalId,
    action: 'UPDATE',
    resourceType: 'appointment',
    resourceId: appointment.id,
    details: { status: 'checkedIn', tokenNumber },
    actorRole: 'receptionist',
  });
}

export async function markNoShow(hospitalId: string, appointment: Appointment): Promise<void> {
  if (isTestEnv) return;
  await updateDoc(doc(db, 'appointments', appointment.id), {
    status: 'noShow',
    updatedAt: new Date().toISOString(),
  });
  await writeServerAuditLog({
    hospitalId,
    action: 'UPDATE',
    resourceType: 'appointment',
    resourceId: appointment.id,
    details: { status: 'noShow' },
    actorRole: 'receptionist',
  });
}

export interface WalkInInput {
  name: string;
  phone: string;
  doctorId: string;
  departmentId: string;
  slot: Slot;
  chiefComplaint: string;
}

/**
 * Registers a walk-in patient who has no app account, then books the chosen slot
 * through the same atomic callable the patient app uses.
 */
export async function registerWalkIn(
  hospitalId: string,
  input: WalkInInput
): Promise<{ patientId: string; appointment: Appointment }> {
  const patientId = `walkin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  if (!isTestEnv) {
    await setDoc(doc(db, 'patients', `${hospitalId}__${patientId}`), {
      uid: patientId,
      hospitalId,
      name: input.name,
      phone: input.phone,
      isWalkIn: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  const appointment = await bookAppointmentAtomic({
    hospitalId,
    slotId: input.slot.id,
    doctorId: input.doctorId,
    patientId,
    departmentId: input.departmentId,
    chiefComplaint: input.chiefComplaint,
    bookedBy: 'receptionist',
    idempotencyKey: `walkin_${patientId}_${input.slot.id}`,
  });

  return { patientId, appointment };
}

export async function fetchReceptionDoctors(hospitalId: string): Promise<Doctor[]> {
  return fetchDoctors(hospitalId);
}

export async function fetchOpenSlots(
  hospitalId: string,
  doctorId: string,
  date: string
): Promise<Slot[]> {
  const slots = await fetchAvailableSlots(hospitalId, doctorId, date);
  return slots.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
}
