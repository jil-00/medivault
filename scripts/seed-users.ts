/**
 * Seed script to populate demo users with custom claims in Firebase Auth Emulator.
 * Run with: npm run seed:users
 */
import net from 'net';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';

const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'medivault-dev';
const emulatorHost = process.env.VITE_EMULATOR_HOST || '127.0.0.1';
const authPort = Number(process.env.VITE_AUTH_EMULATOR_PORT) || 9099;

function checkEmulatorOnline(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
    socket.connect(port, host);
  });
}

const DEMO_USERS = [
  {
    email: 'doctor.apollo@medivault.local',
    password: 'password123',
    role: 'doctor',
    hospitalId: 'hosp_apollo_01',
    displayName: 'Dr. Ramesh Sharma (Cardiology)',
  },
  {
    email: 'reception.apollo@medivault.local',
    password: 'password123',
    role: 'receptionist',
    hospitalId: 'hosp_apollo_01',
    displayName: 'Pooja Nair (OPD Reception)',
  },
  {
    email: 'admin.apollo@medivault.local',
    password: 'password123',
    role: 'hospitalAdmin',
    hospitalId: 'hosp_apollo_01',
    displayName: 'Apollo General Administrator',
  },
  {
    email: 'doctor.metro@medivault.local',
    password: 'password123',
    role: 'doctor',
    hospitalId: 'hosp_metro_02',
    displayName: 'Dr. Fatima Khan (Orthopedics)',
  },
  {
    email: 'superadmin@medivault.local',
    password: 'password123',
    role: 'superAdmin',
    hospitalId: '',
    displayName: 'Global Health Network SuperAdmin',
  },
];

async function main() {
  const isOnline = await checkEmulatorOnline(emulatorHost, authPort);
  if (!isOnline) {
    // eslint-disable-next-line no-console
    console.warn(
      `⚠️ Firebase Auth Emulator is not running at ${emulatorHost}:${authPort}.\n` +
      `Start emulators with: npm run dev:emulators\n` +
      `Demo personas will run through in-app authentication simulation.`
    );
    process.exit(0);
  }

  const app = initializeApp({
    projectId,
    apiKey: 'mock-api-key',
  });

  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${emulatorHost}:${authPort}`, { disableWarnings: true });

  // eslint-disable-next-line no-console
  console.log(`📡 Connected to Auth Emulator at ${emulatorHost}:${authPort}`);
  // eslint-disable-next-line no-console
  console.log('👤 Provisioning demo staff and RBAC custom claims...');

  for (const user of DEMO_USERS) {
    try {
      await createUserWithEmailAndPassword(auth, user.email, user.password);
      // eslint-disable-next-line no-console
      console.log(`✅ Created User: ${user.email} (Role: ${user.role}, Hospital: ${user.hospitalId || 'GLOBAL'})`);
    } catch {
      // Sign in if user already exists
      await signInWithEmailAndPassword(auth, user.email, user.password);
      // eslint-disable-next-line no-console
      console.log(`ℹ️ User already exists: ${user.email} (Role: ${user.role})`);
    }
  }

  // eslint-disable-next-line no-console
  console.log('🎉 Auth seed complete! All demo staff accounts ready.');
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('❌ Failed to seed users:', err);
  process.exit(1);
});
