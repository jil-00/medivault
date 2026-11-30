/**
 * Seeds the emulator with real clinical data for the booking flow:
 * hospital settings, departments, doctors, weekly schedules and 30 days of
 * appointment slots stored as correct UTC instants (Asia/Kolkata).
 *
 * Also creates the demo patient auth account used by the local demo login.
 *
 * Run with emulators up:  npx tsx functions/scripts/seed-clinical.ts
 */
import * as admin from 'firebase-admin';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'medivault-67af4';
const HOSPITAL_ID = 'hosp_apollo_01';
const TIME_ZONE = 'Asia/Kolkata';
const DAYS_AHEAD = 30;
const WRITE_CHUNK = 400;

process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST =
  process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';

admin.initializeApp({ projectId: PROJECT_ID });
const db = admin.firestore();

interface SeedDoctor {
  id: string;
  name: string;
  departmentId: string;
  specialization: string;
  qualifications: string[];
  registrationNumber: string;
  consultationFee: number;
  slotDurationMinutes: number;
  roomNumber: string;
  avatarUrl: string;
  /** 1 = Monday ... 6 = Saturday */
  availableDays: number[];
}

const DEPARTMENTS = [
  {
    id: 'dept_cardio_01',
    name: 'Cardiology',
    code: 'CARD',
    description: 'Comprehensive cardiovascular disease care and interventional diagnostics.',
  },
  {
    id: 'dept_neuro_01',
    name: 'Neurology',
    code: 'NEUR',
    description: 'Brain, spinal cord, and peripheral nervous system care.',
  },
  {
    id: 'dept_pedia_01',
    name: 'Pediatrics',
    code: 'PED',
    description: 'Child health, immunization, and adolescent medicine.',
  },
];

const DOCTORS: SeedDoctor[] = [
  {
    id: 'doc_sharma_01',
    name: 'Dr. Priya Sharma',
    departmentId: 'dept_cardio_01',
    specialization: 'Interventional Cardiology',
    qualifications: ['MBBS', 'MD (Medicine)', 'DM (Cardiology)'],
    registrationNumber: 'NMC-TS-2015-84920',
    consultationFee: 1200,
    slotDurationMinutes: 15,
    roomNumber: 'OPD Chamber 104',
    avatarUrl:
      'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=128&auto=format&fit=crop&q=80',
    availableDays: [1, 2, 3, 4, 5],
  },
  {
    id: 'doc_verma_01',
    name: 'Dr. Rajesh Verma',
    departmentId: 'dept_neuro_01',
    specialization: 'Clinical Neurology & Epilepsy',
    qualifications: ['MBBS', 'MD', 'DM (Neurology)'],
    registrationNumber: 'NMC-TS-2012-44102',
    consultationFee: 1500,
    slotDurationMinutes: 20,
    roomNumber: 'OPD Chamber 208',
    avatarUrl:
      'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=128&auto=format&fit=crop&q=80',
    availableDays: [1, 3, 5, 6],
  },
];

const SHIFT_START = '09:00';
const SHIFT_END = '17:00';
const BREAK_START = '13:00';
const BREAK_END = '14:00';

function timeZoneOffsetMs(instant: Date): number {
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
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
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

/** 09:00 Asia/Kolkata -> 03:30Z, never 09:00Z. */
function zonedTimeToUtcIso(dateStr: string, timeStr: string): string {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [h, mi] = timeStr.split(':').map(Number);
  const naiveUtc = Date.UTC(y ?? 0, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0);
  return new Date(naiveUtc - timeZoneOffsetMs(new Date(naiveUtc))).toISOString();
}

function localDateStr(instant: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '01';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const toMinutes = (t: string): number => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
const toTime = (mins: number): string =>
  `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

interface PendingWrite {
  ref: admin.firestore.DocumentReference;
  data: admin.firestore.DocumentData;
}

async function commitAll(writes: PendingWrite[]): Promise<void> {
  for (let i = 0; i < writes.length; i += WRITE_CHUNK) {
    const batch = db.batch();
    for (const write of writes.slice(i, i + WRITE_CHUNK)) {
      batch.set(write.ref, write.data, { merge: true });
    }
    await batch.commit();
  }
}

async function seedHospitalAndStaff(): Promise<void> {
  const now = new Date().toISOString();
  const writes: PendingWrite[] = [];

  writes.push({
    ref: db.collection('hospitals').doc(HOSPITAL_ID),
    data: {
      id: HOSPITAL_ID,
      name: 'Apollo General Hospital',
      slug: 'apollo-general',
      timezone: TIME_ZONE,
      cancellationPolicy: { cutoffHours: 2 },
      updatedAt: now,
    },
  });

  for (const dept of DEPARTMENTS) {
    writes.push({
      ref: db.collection('departments').doc(dept.id),
      data: {
        ...dept,
        hospitalId: HOSPITAL_ID,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });
  }

  for (const doctor of DOCTORS) {
    const { availableDays, ...rest } = doctor;
    writes.push({
      ref: db.collection('doctors').doc(doctor.id),
      data: {
        ...rest,
        hospitalId: HOSPITAL_ID,
        userId: `uid_${doctor.id}`,
        email: `${doctor.id}@apollo.medivault.local`,
        phone: '+91 98765 43210',
        availableDays: availableDays.map(
          (d) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d]
        ),
        bio: `Senior consultant in ${doctor.specialization}.`,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });

    for (const dayOfWeek of availableDays) {
      const scheduleId = `sched_${doctor.id}_${dayOfWeek}`;
      writes.push({
        ref: db.collection('doctorSchedules').doc(scheduleId),
        data: {
          id: scheduleId,
          hospitalId: HOSPITAL_ID,
          doctorId: doctor.id,
          dayOfWeek,
          startTime: SHIFT_START,
          endTime: SHIFT_END,
          breakStartTime: BREAK_START,
          breakEndTime: BREAK_END,
          slotDurationMinutes: doctor.slotDurationMinutes,
          isAvailable: true,
          leaveDays: [],
          updatedAt: now,
        },
      });
    }
  }

  await commitAll(writes);
  console.log(
    `Seeded hospital, ${DEPARTMENTS.length} departments, ${DOCTORS.length} doctors, ` +
      `${DOCTORS.reduce((n, d) => n + d.availableDays.length, 0)} weekly schedules.`
  );
}

async function seedSlots(): Promise<number> {
  const now = new Date();
  const today = localDateStr(now);
  const writes: PendingWrite[] = [];
  let count = 0;

  // Never reopen a slot that is already booked by a real appointment.
  const bookedSnap = await db
    .collection('slots')
    .where('hospitalId', '==', HOSPITAL_ID)
    .where('status', '==', 'booked')
    .get();
  const bookedSlotIds = new Set(bookedSnap.docs.map((d) => d.id));

  for (const doctor of DOCTORS) {
    for (let offset = 0; offset < DAYS_AHEAD; offset++) {
      const day = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
      const dateStr = localDateStr(day);
      if (dateStr < today) continue;
      const dayOfWeek = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
      if (!doctor.availableDays.includes(dayOfWeek)) continue;

      const startMins = toMinutes(SHIFT_START);
      const endMins = toMinutes(SHIFT_END);
      const breakStart = toMinutes(BREAK_START);
      const breakEnd = toMinutes(BREAK_END);

      for (let cur = startMins; cur + doctor.slotDurationMinutes <= endMins; cur += doctor.slotDurationMinutes) {
        if (cur >= breakStart && cur < breakEnd) continue;

        const startStr = toTime(cur);
        const endStr = toTime(cur + doctor.slotDurationMinutes);
        const slotId = `slot_${HOSPITAL_ID}_${doctor.id}_${dateStr}_${startStr.replace(':', '')}`;
        if (bookedSlotIds.has(slotId)) continue;
        const startTime = zonedTimeToUtcIso(dateStr, startStr);

        // Slots earlier today are already in the past — keep them but mark them so.
        const isPast = new Date(startTime).getTime() < now.getTime();

        writes.push({
          ref: db.collection('slots').doc(slotId),
          data: {
            id: slotId,
            hospitalId: HOSPITAL_ID,
            doctorId: doctor.id,
            scheduleId: `sched_${doctor.id}_${dayOfWeek}`,
            date: dateStr,
            startTime,
            endTime: zonedTimeToUtcIso(dateStr, endStr),
            status: isPast ? 'unavailable' : 'available',
            currentBookings: 0,
            maxCapacity: 1,
            updatedAt: now.toISOString(),
          },
        });
        count++;
      }
    }
  }

  await commitAll(writes);

  // Denormalized next availability, used by the doctor cards.
  for (const doctor of DOCTORS) {
    const snap = await db
      .collection('slots')
      .where('hospitalId', '==', HOSPITAL_ID)
      .where('doctorId', '==', doctor.id)
      .where('status', '==', 'available')
      .orderBy('startTime', 'asc')
      .limit(1)
      .get();
    const nextAvailableAt = snap.empty ? null : (snap.docs[0]?.data().startTime as string);
    await db.collection('doctors').doc(doctor.id).set({ nextAvailableAt }, { merge: true });
  }

  return count;
}

async function seedDemoPatient(): Promise<void> {
  const email = 'patient.demo@medivault.local';
  const password = 'patient123';
  let user: admin.auth.UserRecord;

  try {
    user = await admin.auth().getUserByEmail(email);
    await admin.auth().updateUser(user.uid, { password, displayName: 'Ananya Reddy' });
  } catch {
    user = await admin.auth().createUser({
      email,
      password,
      displayName: 'Ananya Reddy',
      emailVerified: true,
    });
  }

  // The patient identity is the Firebase Auth uid everywhere: appointments.patientId,
  // visits.patientId, prescriptions.patientId. Profiles are keyed per hospital
  // (`patients/{hospitalId}__{uid}`) so the same person never overwrites a second
  // hospital's profile.
  await admin.auth().setCustomUserClaims(user.uid, {
    role: 'patient',
    hospitalId: HOSPITAL_ID,
    patientId: user.uid,
  });

  const now = new Date().toISOString();
  await db.collection('patients').doc(`${HOSPITAL_ID}__${user.uid}`).set(
    {
      uid: user.uid,
      hospitalId: HOSPITAL_ID,
      name: 'Ananya Reddy',
      phone: '+919876543210',
      email,
      gender: 'female',
      bloodGroup: 'O+',
      dateOfBirth: '1995-06-15',
      address: 'Flat 4B, Jubilee Hills, Hyderabad',
      emergencyContactName: 'Ravi Reddy',
      emergencyContactPhone: '+919876543211',
      allergies: '',
      updatedAt: now,
      createdAt: now,
    },
    { merge: true }
  );
  await db.collection('users').doc(user.uid).set(
    {
      uid: user.uid,
      hospitalId: HOSPITAL_ID,
      role: 'patient',
      patientId: user.uid,
      displayName: 'Ananya Reddy',
      updatedAt: now,
    },
    { merge: true }
  );

  console.log(`Demo patient ready: ${email} (uid=${user.uid})`);
}

/** Doctor account that the staff login signs into (real claims, not a simulated role). */
async function seedDoctorAccount(): Promise<void> {
  const email = 'doctor.apollo@medivault.local';
  const password = 'password123';
  let user: admin.auth.UserRecord;

  try {
    user = await admin.auth().getUserByEmail(email);
    await admin.auth().updateUser(user.uid, { password, displayName: 'Dr. Priya Sharma' });
  } catch {
    user = await admin.auth().createUser({
      email,
      password,
      displayName: 'Dr. Priya Sharma',
      emailVerified: true,
    });
  }

  await admin.auth().setCustomUserClaims(user.uid, {
    role: 'doctor',
    hospitalId: HOSPITAL_ID,
    doctorId: 'doc_sharma_01',
  });

  const now = new Date().toISOString();
  await db.collection('doctors').doc('doc_sharma_01').set(
    { userId: user.uid, email, updatedAt: now },
    { merge: true }
  );
  await db.collection('users').doc(user.uid).set(
    {
      uid: user.uid,
      hospitalId: HOSPITAL_ID,
      role: 'doctor',
      doctorId: 'doc_sharma_01',
      displayName: 'Dr. Priya Sharma',
      updatedAt: now,
    },
    { merge: true }
  );

  console.log(`Doctor account ready: ${email} (uid=${user.uid}, doctorId=doc_sharma_01)`);
}

/**
 * Receptionist and hospital-admin accounts behind the demo persona buttons.
 * They carry real custom claims so the Firestore rules and callables treat them
 * as staff, instead of a client-side simulated role.
 */
async function seedStaffAccounts(): Promise<void> {
  const accounts: Array<{ email: string; role: 'receptionist' | 'hospitalAdmin'; displayName: string }> = [
    {
      email: 'reception.apollo@medivault.local',
      role: 'receptionist',
      displayName: 'Pooja Nair (OPD Reception)',
    },
    {
      email: 'admin.apollo@medivault.local',
      role: 'hospitalAdmin',
      displayName: 'Apollo General Administrator',
    },
  ];

  const now = new Date().toISOString();

  for (const account of accounts) {
    let user: admin.auth.UserRecord;
    try {
      user = await admin.auth().getUserByEmail(account.email);
      await admin.auth().updateUser(user.uid, {
        password: 'password123',
        displayName: account.displayName,
      });
    } catch {
      user = await admin.auth().createUser({
        email: account.email,
        password: 'password123',
        displayName: account.displayName,
        emailVerified: true,
      });
    }

    await admin.auth().setCustomUserClaims(user.uid, {
      role: account.role,
      hospitalId: HOSPITAL_ID,
    });

    await db.collection('users').doc(user.uid).set(
      {
        uid: user.uid,
        hospitalId: HOSPITAL_ID,
        role: account.role,
        displayName: account.displayName,
        updatedAt: now,
      },
      { merge: true }
    );

    console.log(`Staff account ready: ${account.email} (role=${account.role}, uid=${user.uid})`);
  }
}

async function main(): Promise<void> {
  console.log(`\nSeeding clinical data into project ${PROJECT_ID} (emulators)...\n`);
  await seedHospitalAndStaff();
  const slotCount = await seedSlots();
  console.log(`Seeded ${slotCount} slots for the next ${DAYS_AHEAD} days (UTC-correct).`);
  await seedDemoPatient();
  await seedDoctorAccount();
  await seedStaffAccounts();
  console.log('\nDone.\n');
}

main().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
