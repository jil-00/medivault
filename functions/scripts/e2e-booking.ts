/**
 * End-to-end booking test against the REAL `bookAppointment` Cloud Function
 * running in the Firebase emulators (Auth + Firestore + Functions).
 *
 * It seeds a doctor/schedule/slot, signs in a real patient through the Auth
 * emulator, then books over the callable HTTP protocol — exactly the path the
 * browser uses. Run with emulators up:
 *
 *   npx tsx functions/scripts/e2e-booking.ts
 */
import * as admin from 'firebase-admin';
import { toUserMessage } from '../../src/lib/errors';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'medivault-67af4';
const HOSPITAL_ID = 'hosp_apollo_01';
const DOCTOR_ID = 'doc_sharma_01';
const DEPARTMENT_ID = 'dept_cardio_01';
const TIME_ZONE = 'Asia/Kolkata';
const REGION = 'asia-south1';
// Each run uses its own patient + idempotency keys so repeats stay independent.
const RUN_ID = Date.now().toString(36);
const PATIENT_ID = `patient_e2e_${RUN_ID}`;

process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST =
  process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const FUNCTIONS_HOST = process.env.FUNCTIONS_EMULATOR_HOST || '127.0.0.1:5001';

admin.initializeApp({ projectId: PROJECT_ID });
const db = admin.firestore();
const auth = admin.auth();

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail?: unknown): void {
  if (condition) {
    passed++;
    console.log(`  ✅ ${label}`);
  } else {
    failed++;
    console.log(`  ❌ ${label}${detail === undefined ? '' : ` -> ${JSON.stringify(detail)}`}`);
  }
}

function offsetMs(instant: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (t: string): number => Number(parts.find((p) => p.type === t)?.value ?? 0);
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

function toUtcIso(dateStr: string, timeStr: string): string {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [h, mi] = timeStr.split(':').map(Number);
  const naive = Date.UTC(y ?? 0, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0);
  return new Date(naive - offsetMs(new Date(naive))).toISOString();
}

function localDate(instant: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? '01';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

interface CallableError {
  status?: string;
  message?: string;
}

interface CallableResult {
  httpStatus: number;
  result?: Record<string, unknown>;
  error?: CallableError;
  raw: string;
}

async function callBooking(
  data: Record<string, unknown>,
  token: string | null
): Promise<CallableResult> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(
    `http://${FUNCTIONS_HOST}/${PROJECT_ID}/${REGION}/bookAppointment`,
    { method: 'POST', headers, body: JSON.stringify({ data }) }
  );
  const raw = await res.text();
  let parsed: { result?: Record<string, unknown>; error?: CallableError } = {};
  try {
    parsed = JSON.parse(raw) as typeof parsed;
  } catch {
    // Non-JSON response (emulator not ready / crashed)
  }
  return { httpStatus: res.status, result: parsed.result, error: parsed.error, raw };
}

async function seed(): Promise<{ slots: { id: string; startTime: string }[]; dateStr: string }> {
  await db
    .collection('hospitals')
    .doc(HOSPITAL_ID)
    .set(
      {
        id: HOSPITAL_ID,
        name: 'Apollo General Hospital',
        slug: 'apollo-general',
        timezone: TIME_ZONE,
        cancellationPolicy: { cutoffHours: 2 },
      },
      { merge: true }
    );

  await db
    .collection('doctors')
    .doc(DOCTOR_ID)
    .set(
      {
        id: DOCTOR_ID,
        hospitalId: HOSPITAL_ID,
        name: 'Dr. Priya Sharma',
        departmentId: DEPARTMENT_ID,
        slotDurationMinutes: 15,
        consultationFee: 1200,
        isActive: true,
      },
      { merge: true }
    );

  // A week out in hospital-local time: keeps demo slots for tomorrow untouched.
  const dateStr = localDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  const dayOfWeek = new Date(`${dateStr}T12:00:00Z`).getUTCDay();

  await db
    .collection('doctorSchedules')
    .doc(`sched_${DOCTOR_ID}_${dayOfWeek}`)
    .set(
      {
        id: `sched_${DOCTOR_ID}_${dayOfWeek}`,
        hospitalId: HOSPITAL_ID,
        doctorId: DOCTOR_ID,
        dayOfWeek,
        startTime: '09:00',
        endTime: '17:00',
        breakStartTime: '13:00',
        breakEndTime: '14:00',
        slotDurationMinutes: 15,
        isAvailable: true,
        leaveDays: [],
      },
      { merge: true }
    );

  const slots: { id: string; startTime: string }[] = [];
  const batch = db.batch();
  for (const start of ['09:00', '09:15', '09:30', '09:45', '10:00']) {
    const id = `slot_${HOSPITAL_ID}_${DOCTOR_ID}_${dateStr}_${start.replace(':', '')}`;
    const startTime = toUtcIso(dateStr, start);
    const [h, m] = start.split(':').map(Number);
    const endTime = toUtcIso(dateStr, `${String(h).padStart(2, '0')}:${String((m ?? 0) + 15).padStart(2, '0')}`);
    batch.set(db.collection('slots').doc(id), {
      id,
      hospitalId: HOSPITAL_ID,
      doctorId: DOCTOR_ID,
      scheduleId: `sched_${DOCTOR_ID}_${dayOfWeek}`,
      date: dateStr,
      startTime,
      endTime,
      status: 'available',
      currentBookings: 0,
      maxCapacity: 1,
      updatedAt: new Date().toISOString(),
    });
    slots.push({ id, startTime });
  }
  await batch.commit();

  return { slots, dateStr };
}

async function signInPatient(): Promise<{ idToken: string; uid: string }> {
  const email = 'patient.e2e@medivault.local';
  let user: admin.auth.UserRecord;
  try {
    user = await auth.getUserByEmail(email);
  } catch {
    user = await auth.createUser({ email, password: 'password123', emailVerified: true });
  }

  await auth.setCustomUserClaims(user.uid, {
    role: 'patient',
    hospitalId: HOSPITAL_ID,
    patientId: PATIENT_ID,
  });

  // Custom claims only reach the ID token on a fresh sign-in.
  const customToken = await auth.createCustomToken(user.uid);
  const res = await fetch(
    `http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake-api-key`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: customToken, returnSecureToken: true }),
    }
  );
  if (!res.ok) throw new Error(`Auth emulator sign-in failed: ${res.status} ${await res.text()}`);
  const body = (await res.json()) as { idToken?: string; localId?: string };
  if (!body.idToken) throw new Error('Auth emulator returned no idToken.');
  return { idToken: body.idToken, uid: body.localId || user.uid };
}

async function main(): Promise<void> {
  console.log('\n=== MediVault booking end-to-end test (real Cloud Function) ===\n');

  const seeded = await seed();
  console.log(`Seeded ${seeded.slots.length} slots for ${seeded.dateStr} (Asia/Kolkata).`);
  console.log(`First slot stored as ${seeded.slots[0]?.startTime} (expect 09:00 IST = 03:30Z).`);

  const { idToken, uid } = await signInPatient();
  console.log(`Signed in patient uid=${uid} with role=patient via Auth emulator.\n`);

  const base = {
    hospitalId: HOSPITAL_ID,
    doctorId: DOCTOR_ID,
    departmentId: DEPARTMENT_ID,
    patientId: PATIENT_ID,
    chiefComplaint: 'Chest tightness on exertion (e2e)',
  };
  const idem = (suffix: string): string => `e2e-${RUN_ID}-${suffix}`;

  // 1. Happy path
  const first = await callBooking(
    { ...base, slotId: seeded.slots[0]!.id, idempotencyKey: idem('idem-1') },
    idToken
  );
  console.log('1) Book an available slot');
  check('call succeeded (HTTP 200, no error)', !first.error && first.httpStatus === 200, first);
  const appointmentId = String(first.result?.appointmentId ?? '');
  check('appointmentId returned', appointmentId.length > 0, first.result);
  check(
    'booking reference looks like APO-YYYYMMDD-NNN',
    /^APO-\d{8}-\d{3}$/.test(String(first.result?.appointmentNumber ?? '')),
    first.result?.appointmentNumber
  );
  check(
    'appointmentDate is the real UTC instant of 09:00 IST (T03:30Z)',
    String(first.result?.appointmentDate ?? '').endsWith('T03:30:00.000Z'),
    first.result?.appointmentDate
  );

  const slotAfter = await db.collection('slots').doc(seeded.slots[0]!.id).get();
  check('slot doc is now booked with currentBookings=1', slotAfter.data()?.status === 'booked' && slotAfter.data()?.currentBookings === 1, slotAfter.data());
  const apptDoc = await db.collection('appointments').doc(appointmentId).get();
  check('appointment doc persisted in Firestore', apptDoc.exists);

  // 2. Idempotent replay
  const replay = await callBooking(
    { ...base, slotId: seeded.slots[0]!.id, idempotencyKey: idem('idem-1') },
    idToken
  );
  console.log('\n2) Same idempotency key (network retry / double click)');
  check(
    'replay returns the SAME appointment, no duplicate',
    replay.result?.appointmentId === appointmentId,
    replay.result
  );

  // 3. Double booking the same slot
  const second = await callBooking(
    { ...base, slotId: seeded.slots[0]!.id, idempotencyKey: idem('idem-2') },
    idToken
  );
  console.log('\n3) A second patient tries the already-booked slot');
  check('call rejected', Boolean(second.error), second);
  check('error status is ALREADY_EXISTS', second.error?.status === 'ALREADY_EXISTS', second.error);
  const friendly = toUserMessage(
    { code: 'already-exists', message: second.error?.message ?? '' },
    'Booking failed.'
  );
  check('user-facing message is human, not raw "internal"', /already (been )?booked|choose another|unavailable/i.test(friendly), friendly);

  // 4. Concurrent race on one fresh slot
  console.log('\n4) Two simultaneous requests for the same free slot');
  const race = await Promise.all([
    callBooking({ ...base, slotId: seeded.slots[1]!.id, idempotencyKey: idem('race-a') }, idToken),
    callBooking({ ...base, slotId: seeded.slots[1]!.id, idempotencyKey: idem('race-b') }, idToken),
  ]);
  const wins = race.filter((r) => !r.error);
  const losses = race.filter((r) => r.error);
  check('exactly one booking succeeds', wins.length === 1 && losses.length === 1, race.map((r) => r.error ?? r.result));
  check('the loser gets ALREADY_EXISTS', losses[0]?.error?.status === 'ALREADY_EXISTS', losses[0]?.error);
  const raceSlot = await db.collection('slots').doc(seeded.slots[1]!.id).get();
  check('slot has exactly one booking', raceSlot.data()?.currentBookings === 1, raceSlot.data());

  // 5. Unauthenticated caller
  const anon = await callBooking({ ...base, slotId: seeded.slots[2]!.id }, null);
  console.log('\n5) Caller without a session');
  check('call rejected', Boolean(anon.error), anon);
  check('status is UNAUTHENTICATED', anon.error?.status === 'UNAUTHENTICATED', anon.error);
  const anonMessage = toUserMessage(
    { code: 'unauthenticated', message: anon.error?.message ?? '' },
    'Booking failed.'
  );
  check('user is told to sign in again', /sign in again/i.test(anonMessage), anonMessage);

  // 6. Confirm no raw "internal" leaked anywhere
  const rawTexts = [first.raw, second.raw, anon.raw, ...race.map((r) => r.raw)].join(' ');
  check('no raw "internal" error anywhere in responses', !/"message"\s*:\s*"internal"/i.test(rawTexts));

  console.log(`\n=== ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('\n❌ e2e booking test crashed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
