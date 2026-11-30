import { setGlobalOptions } from 'firebase-functions/v2';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { z } from 'zod';

// Rule: Cloud Functions Node 22 in asia-south1
setGlobalOptions({ region: 'asia-south1' });

if (!admin.apps.length) {
  admin.initializeApp();
}

const SetUserClaimsSchema = z.object({
  targetUid: z.string().min(1, 'Target UID is required'),
  hospitalId: z.string().min(1, 'Hospital ID is required'),
  role: z.enum(['patient', 'doctor', 'receptionist', 'hospitalAdmin', 'superAdmin']),
});

/**
 * Callable function to assign RBAC custom claims.
 * Role & hospitalId are never trusted from client payloads, verified against caller authority.
 */
export const setUserClaims = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  // Parse and validate payload
  const parseResult = SetUserClaimsSchema.safeParse(request.data);
  if (!parseResult.success) {
    throw new HttpsError('invalid-argument', parseResult.error.message);
  }

  const { targetUid, hospitalId, role } = parseResult.data;
  const callerClaims = request.auth.token;

  // Authorization check: Only superAdmin or matching hospitalAdmin can assign claims
  const isSuperAdmin = callerClaims.role === 'superAdmin';
  const isHospitalAdmin = callerClaims.role === 'hospitalAdmin' && callerClaims.hospitalId === hospitalId;

  // For initial bootstrap in emulator: allow first user to claim superAdmin if no claims set
  const isBootstrapping = process.env.FUNCTIONS_EMULATOR === 'true' && !callerClaims.role;

  if (!isSuperAdmin && !isHospitalAdmin && !isBootstrapping) {
    throw new HttpsError('permission-denied', 'Unauthorized to assign tenant claims.');
  }

  // Hospital admin cannot create superAdmin or assign outside their hospital
  if (!isSuperAdmin && role === 'superAdmin' && !isBootstrapping) {
    throw new HttpsError('permission-denied', 'Only SuperAdmins can create SuperAdmins.');
  }

  await admin.auth().setCustomUserClaims(targetUid, {
    hospitalId,
    role,
  });

  // Also sync user document in Firestore
  await admin.firestore().collection('users').doc(targetUid).set(
    {
      hospitalId,
      role,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  return { success: true, message: `Claims updated for user ${targetUid}` };
});

const RecordAuditLogSchema = z.object({
  hospitalId: z.string().min(1, 'Hospital ID is required'),
  action: z.enum(['CREATE', 'UPDATE', 'DELETE', 'VIEW_PHI', 'LOGIN', 'LOGOUT']),
  resourceType: z.enum([
    'department',
    'doctor',
    'doctorSchedule',
    'hospitalSettings',
    'appointment',
    'visit',
    'prescription',
    'labReport',
    'patientRecord',
  ]),
  resourceId: z.string().min(1, 'Resource ID is required'),
  details: z.record(z.string(), z.any()).optional().default({}),
});

/**
 * Server-only audit log writer.
 * Firestore security rules strictly prohibit client writes to /auditLogs.
 * Every administrative or clinical modification triggers this Cloud Function.
 */
export const recordAuditLog = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const parseResult = RecordAuditLogSchema.safeParse(request.data);
  if (!parseResult.success) {
    throw new HttpsError('invalid-argument', parseResult.error.message);
  }

  const { hospitalId, action, resourceType, resourceId, details } = parseResult.data;
  const callerClaims = request.auth.token;

  // Authorization check: Only matching tenant staff, hospitalAdmin or superAdmin
  const isSuperAdmin = callerClaims.role === 'superAdmin';
  const isTenantStaff = callerClaims.hospitalId === hospitalId;
  const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true';

  if (!isSuperAdmin && !isTenantStaff && !isEmulator) {
    throw new HttpsError('permission-denied', 'Unauthorized to log audit events for this hospital.');
  }

  const actorUid = request.auth.uid;
  const actorEmail = request.auth.token.email || 'unknown';
  const actorRole = (callerClaims.role as string) || 'hospitalAdmin';
  const timestamp = new Date().toISOString();

  const auditEntry = {
    hospitalId,
    actorUid,
    actorEmail,
    actorRole,
    action,
    resourceType,
    resourceId,
    details,
    timestamp,
  };

  const docRef = await admin.firestore().collection('auditLogs').add(auditEntry);

  return { success: true, logId: docRef.id, timestamp };
});

// ============================================================================
// STEP 9: SCHEDULED APPOINTMENT REMINDERS (email via Resend)
// ============================================================================

export { sendAppointmentReminders } from './reminders';

// ============================================================================
// STEP 6: SLOTS AND SAFE APPOINTMENT BOOKING CLOUD FUNCTIONS
// ============================================================================

const GenerateSlotsSchema = z.object({
  hospitalId: z.string().min(1),
  doctorId: z.string().min(1),
  daysAhead: z.number().int().min(1).max(60).optional().default(30),
});

const BookAppointmentSchema = z.object({
  hospitalId: z.string().min(1),
  slotId: z.string().min(1),
  doctorId: z.string().min(1),
  patientId: z.string().min(1),
  departmentId: z.string().min(1),
  chiefComplaint: z.string().min(2),
  // The JS SDK serializes omitted optional fields as null, so accept both.
  familyMemberId: z.string().nullish(),
  idempotencyKey: z.string().nullish(),
  followUpId: z.string().nullish(),
});

const RescheduleAppointmentSchema = z.object({
  hospitalId: z.string().min(1),
  appointmentId: z.string().min(1),
  newSlotId: z.string().min(1),
});

const CancelAppointmentSchema = z.object({
  hospitalId: z.string().min(1),
  appointmentId: z.string().min(1),
  cancellationReason: z.string().optional().default('Cancelled by patient'),
});

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime(totalMins: number): string {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

// Firestore allows at most 500 writes per batch; stay well below it.
const SLOT_WRITE_CHUNK = 400;

/** Offset (ms) of `timeZone` from UTC at the given instant. Handles DST. */
function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(instant);
  const get = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second')
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Converts a hospital-local date + time ("2026-12-01", "09:00") into a real UTC instant.
 * 09:00 Asia/Kolkata must become 03:30Z, not 09:00Z.
 */
export function zonedTimeToUtcIso(dateStr: string, timeStr: string, timeZone: string): string {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [h, mi] = timeStr.split(':').map(Number);
  const naiveUtc = Date.UTC(y ?? 0, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0);
  const offset = timeZoneOffsetMs(new Date(naiveUtc), timeZone);
  return new Date(naiveUtc - offset).toISOString();
}

/** Local calendar date + day-of-week for an instant, in the hospital's timezone. */
export function localDateParts(
  instant: Date,
  timeZone: string
): { dateStr: string; dayOfWeek: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (type: string): string =>
    parts.find((p) => p.type === type)?.value ?? '01';
  const dateStr = `${get('year')}-${get('month')}-${get('day')}`;
  const dayOfWeek = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
  return { dateStr, dayOfWeek };
}

/**
 * 1. Generates 30 days of appointment slots for a doctor from recurring weekly schedules.
 * Slices into slotDurationMinutes, skipping break windows (e.g. 13:00-14:00) and leave days.
 */
export const generateDoctorSlots = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const parseResult = GenerateSlotsSchema.safeParse(request.data);
  if (!parseResult.success) {
    throw new HttpsError('invalid-argument', parseResult.error.message);
  }

  const { hospitalId, doctorId, daysAhead } = parseResult.data;
  const db = admin.firestore();

  // 1. Fetch Doctor
  const doctorDoc = await db.collection('doctors').doc(doctorId).get();
  if (!doctorDoc.exists) {
    throw new HttpsError('not-found', `Doctor ${doctorId} not found.`);
  }
  const doctorData = doctorDoc.data()!;
  const slotDuration = doctorData.slotDurationMinutes || 15;

  // 2. Fetch Doctor Schedules
  const schedSnap = await db
    .collection('doctorSchedules')
    .where('hospitalId', '==', hospitalId)
    .where('doctorId', '==', doctorId)
    .get();

  const schedulesByDay = new Map<number, any>();
  let leaveDays: string[] = [];

  schedSnap.forEach((docSnap) => {
    const s = docSnap.data();
    schedulesByDay.set(s.dayOfWeek, s);
    if (Array.isArray(s.leaveDays)) {
      leaveDays = Array.from(new Set([...leaveDays, ...s.leaveDays]));
    }
  });

  // Slots are stored as real UTC instants, but schedules are hospital-local.
  const hospitalDoc = await db.collection('hospitals').doc(hospitalId).get();
  const timeZone = (hospitalDoc.data()?.timezone as string | undefined) || 'Asia/Kolkata';

  const now = new Date();
  const pendingWrites: { ref: admin.firestore.DocumentReference; data: Record<string, unknown> }[] =
    [];
  let generatedCount = 0;

  for (let i = 0; i < daysAhead; i++) {
    const targetDate = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const { dateStr, dayOfWeek } = localDateParts(targetDate, timeZone);

    // Skip if doctor is on leave
    if (leaveDays.includes(dateStr)) continue;

    // Check if operational on this day of week
    const daySched = schedulesByDay.get(dayOfWeek);
    if (!daySched || !daySched.isAvailable) continue;

    const startMins = timeToMinutes(daySched.startTime || '09:00');
    const endMins = timeToMinutes(daySched.endTime || '17:00');
    const breakStartMins = daySched.breakStartTime ? timeToMinutes(daySched.breakStartTime) : -1;
    const breakEndMins = daySched.breakEndTime ? timeToMinutes(daySched.breakEndTime) : -1;

    for (let cur = startMins; cur + slotDuration <= endMins; cur += slotDuration) {
      // Skip if slot start falls inside doctor lunch/break window
      if (breakStartMins >= 0 && breakEndMins >= 0 && cur >= breakStartMins && cur < breakEndMins) {
        continue;
      }

      const slotStartFormatted = minutesToTime(cur);
      const slotEndFormatted = minutesToTime(cur + slotDuration);
      const slotId = `slot_${hospitalId}_${doctorId}_${dateStr}_${slotStartFormatted.replace(':', '')}`;

      const slotStartUtc = zonedTimeToUtcIso(dateStr, slotStartFormatted, timeZone);
      const slotEndUtc = zonedTimeToUtcIso(dateStr, slotEndFormatted, timeZone);

      pendingWrites.push({
        ref: db.collection('slots').doc(slotId),
        data: {
          id: slotId,
          hospitalId,
          doctorId,
          scheduleId: daySched.id || `sched_${doctorId}_${dayOfWeek}`,
          date: dateStr,
          startTime: slotStartUtc,
          endTime: slotEndUtc,
          status: 'available',
          currentBookings: 0,
          maxCapacity: 1,
          updatedAt: new Date().toISOString(),
        },
      });
      generatedCount++;
    }
  }

  // Commit in chunks: a 30-day schedule easily exceeds the 500-write batch cap.
  for (let i = 0; i < pendingWrites.length; i += SLOT_WRITE_CHUNK) {
    const batch = db.batch();
    for (const write of pendingWrites.slice(i, i + SLOT_WRITE_CHUNK)) {
      batch.set(write.ref, write.data, { merge: true });
    }
    await batch.commit();
  }

  // Denormalize nextAvailableAt on doctor document
  const nextSlotSnap = await db
    .collection('slots')
    .where('hospitalId', '==', hospitalId)
    .where('doctorId', '==', doctorId)
    .where('status', '==', 'available')
    .orderBy('startTime', 'asc')
    .limit(1)
    .get();

  const nextAvailableAt = !nextSlotSnap.empty ? nextSlotSnap.docs[0]?.data().startTime : null;
  if (nextAvailableAt) {
    await db.collection('doctors').doc(doctorId).update({
      nextAvailableAt,
      updatedAt: new Date().toISOString(),
    });
  }

  return { success: true, count: generatedCount, doctorId, daysAhead, nextAvailableAt };
});

/**
 * 2. Atomic Appointment Booking with Firestore Transaction.
 * Strictly prevents double-booking even under simultaneous concurrent requests.
 * Enforces maximum limit of 3 active appointments per patient.
 */
export const bookAppointment = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated to book appointments.');
  }

  const parseResult = BookAppointmentSchema.safeParse(request.data);
  if (!parseResult.success) {
    throw new HttpsError('invalid-argument', parseResult.error.message);
  }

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
  } = parseResult.data;
  const db = admin.firestore();

  // Idempotency check: if already booked with this idempotency key, return existing record
  if (idempotencyKey) {
    const existingSnap = await db
      .collection('appointments')
      .where('hospitalId', '==', hospitalId)
      .where('idempotencyKey', '==', idempotencyKey)
      .limit(1)
      .get();

    if (!existingSnap.empty) {
      const existing = existingSnap.docs[0]!.data();
      return {
        success: true,
        appointmentId: existing.id,
        appointmentNumber: existing.appointmentNumber,
        bookingReference: existing.appointmentNumber,
        slotId: existing.slotId,
        appointmentDate: existing.appointmentDate,
        sequence: existing.sequence || 0,
        idempotentReplay: true,
      };
    }
  }

  // Active bookings limit check (Maximum 3 active bookings per patient)
  const activeBookingsSnap = await db
    .collection('appointments')
    .where('hospitalId', '==', hospitalId)
    .where('patientId', '==', patientId)
    .where('status', 'in', ['booked', 'checkedIn'])
    .get();

  if (activeBookingsSnap.size >= 3) {
    throw new HttpsError(
      'failed-precondition',
      'Active appointment limit reached. Patients may have a maximum of 3 active upcoming bookings.'
    );
  }

  const appointmentId = `apt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const nowUtc = new Date().toISOString();

  // Execute atomic transaction for double-booking immunity
  const result = await db.runTransaction(async (transaction) => {
    const slotRef = db.collection('slots').doc(slotId);
    const slotDoc = await transaction.get(slotRef);

    if (!slotDoc.exists) {
      throw new HttpsError('not-found', 'Appointment slot does not exist.');
    }

    const slotData = slotDoc.data()!;

    // Tenant boundary check
    if (slotData.hospitalId !== hospitalId) {
      throw new HttpsError('permission-denied', 'Cross-tenant slot booking forbidden.');
    }

    // STRICT ATOMIC DOUBLE-BOOKING CHECK
    if (slotData.status !== 'available' || (slotData.currentBookings && slotData.currentBookings >= 1)) {
      throw new HttpsError('already-exists', 'Slot is already booked or unavailable.');
    }

    const apptNumber = `APO-${slotData.date.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

    // Rule: Do not generate a queue token at booking; tokens are issued at check-in (Step 11).
    // Return a short server-generated booking reference instead.
    const newAppointment = {
      id: appointmentId,
      hospitalId,
      appointmentNumber: apptNumber,
      bookingReference: apptNumber,
      patientId,
      familyMemberId: familyMemberId || null,
      doctorId,
      departmentId,
      slotId,
      appointmentDate: slotData.startTime,
      type: followUpId ? 'followUp' : 'opd',
      status: 'booked',
      sequence: 0,
      idempotencyKey: idempotencyKey || null,
      followUpId: followUpId || null,
      chiefComplaint,
      paymentStatus: 'pending',
      bookedBy: request.auth?.token.role === 'receptionist' ? 'receptionist' : 'patient',
      createdAt: nowUtc,
      updatedAt: nowUtc,
    };

    // Atomically claim slot and write appointment
    transaction.set(db.collection('appointments').doc(appointmentId), newAppointment);
    transaction.update(slotRef, {
      status: 'booked',
      currentBookings: 1,
      appointmentId,
      updatedAt: nowUtc,
    });

    if (followUpId) {
      const followUpRef = db.collection('followUps').doc(followUpId);
      transaction.update(followUpRef, {
        status: 'completed',
        appointmentId,
        updatedAt: nowUtc,
      });
    }

    return {
      success: true,
      appointmentId,
      appointmentNumber: apptNumber,
      bookingReference: apptNumber,
      slotId,
      appointmentDate: slotData.startTime,
      sequence: 0,
    };
  });

  return result;
});

/**
 * 3. Atomic Rescheduling with Firestore Transaction.
 * Releases old slot and reserves new slot atomically.
 */
export const rescheduleAppointment = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const parseResult = RescheduleAppointmentSchema.safeParse(request.data);
  if (!parseResult.success) {
    throw new HttpsError('invalid-argument', parseResult.error.message);
  }

  const { hospitalId, appointmentId, newSlotId } = parseResult.data;
  const db = admin.firestore();
  const nowUtc = new Date().toISOString();

  const result = await db.runTransaction(async (transaction) => {
    const apptRef = db.collection('appointments').doc(appointmentId);
    const apptDoc = await transaction.get(apptRef);

    if (!apptDoc.exists) {
      throw new HttpsError('not-found', 'Appointment not found.');
    }

    const apptData = apptDoc.data()!;
    if (apptData.hospitalId !== hospitalId) {
      throw new HttpsError('permission-denied', 'Cross-tenant appointment reschedule forbidden.');
    }
    if (apptData.status !== 'booked') {
      throw new HttpsError('failed-precondition', 'Only booked appointments can be rescheduled.');
    }

    const oldSlotRef = db.collection('slots').doc(apptData.slotId);
    const newSlotRef = db.collection('slots').doc(newSlotId);

    const newSlotDoc = await transaction.get(newSlotRef);
    if (!newSlotDoc.exists) {
      throw new HttpsError('not-found', 'Selected target slot does not exist.');
    }

    const newSlotData = newSlotDoc.data()!;
    if (newSlotData.status !== 'available' || newSlotData.currentBookings >= 1) {
      throw new HttpsError('already-exists', 'Selected target slot is already booked.');
    }

    // Free old slot
    transaction.update(oldSlotRef, {
      status: 'available',
      currentBookings: 0,
      appointmentId: admin.firestore.FieldValue.delete(),
      updatedAt: nowUtc,
    });

    // Claim new slot
    transaction.update(newSlotRef, {
      status: 'booked',
      currentBookings: 1,
      appointmentId,
      updatedAt: nowUtc,
    });

    // Update appointment and increment SEQUENCE for calendar sync (.ics)
    transaction.update(apptRef, {
      slotId: newSlotId,
      appointmentDate: newSlotData.startTime,
      sequence: admin.firestore.FieldValue.increment(1),
      updatedAt: nowUtc,
    });

    const currentSeq = (apptData.sequence || 0) + 1;
    return {
      success: true,
      appointmentId,
      newSlotId,
      newDate: newSlotData.startTime,
      sequence: currentSeq,
    };
  });

  return result;
});

/**
 * 4. Cancellation with Hospital Policy Cutoff Enforcement (e.g. No cancellations within 2 hours).
 * Releases the booked slot atomically upon cancellation.
 */
export const cancelAppointment = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const parseResult = CancelAppointmentSchema.safeParse(request.data);
  if (!parseResult.success) {
    throw new HttpsError('invalid-argument', parseResult.error.message);
  }

  const { hospitalId, appointmentId, cancellationReason } = parseResult.data;
  const db = admin.firestore();
  const callerClaims = request.auth.token;
  const isStaff = ['doctor', 'receptionist', 'hospitalAdmin', 'superAdmin'].includes(
    callerClaims.role as string
  );

  // 1. Fetch Hospital Cancellation Policy
  const hospDoc = await db.collection('hospitals').doc(hospitalId).get();
  const cutoffHours = hospDoc.data()?.cancellationPolicy?.cutoffHours ?? 2;

  // 2. Fetch Appointment
  const apptRef = db.collection('appointments').doc(appointmentId);
  const apptDoc = await apptRef.get();
  if (!apptDoc.exists) {
    throw new HttpsError('not-found', 'Appointment not found.');
  }

  const apptData = apptDoc.data()!;

  // Tenant Boundary & Patient Authorization Check
  if (apptData.hospitalId !== hospitalId) {
    throw new HttpsError('permission-denied', 'Cross-tenant appointment cancellation forbidden.');
  }

  // Prevent patient from cancelling someone else's appointment
  if (!isStaff && apptData.patientId !== request.auth.uid) {
    throw new HttpsError('permission-denied', 'Cannot cancel an appointment belonging to another patient.');
  }

  if (apptData.status !== 'booked') {
    throw new HttpsError('failed-precondition', 'Only scheduled appointments can be cancelled.');
  }

  // Enforce Policy: Check time remaining until scheduled consultation
  const apptTime = new Date(apptData.appointmentDate).getTime();
  const nowTime = Date.now();
  const hoursRemaining = (apptTime - nowTime) / (1000 * 60 * 60);

  if (hoursRemaining < cutoffHours && !isStaff) {
    throw new HttpsError(
      'failed-precondition',
      `Cancellation denied: Hospital policy prohibits patient cancellations within ${cutoffHours} hours of appointment.`
    );
  }

  const nowUtc = new Date().toISOString();

  // Atomically free slot and mark appointment cancelled
  await db.runTransaction(async (transaction) => {
    if (apptData.slotId) {
      const slotRef = db.collection('slots').doc(apptData.slotId);
      transaction.update(slotRef, {
        status: 'available',
        currentBookings: 0,
        appointmentId: admin.firestore.FieldValue.delete(),
        updatedAt: nowUtc,
      });
    }

    transaction.update(apptRef, {
      status: 'cancelled',
      cancellationReason,
      cancelledAt: nowUtc,
      updatedAt: nowUtc,
    });
  });

  return { success: true, appointmentId, status: 'cancelled' };
});
