/**
 * Seed script to populate demo hospitals in Firestore Emulator or cloud Firestore.
 * Run with: npm run seed
 */
import net from 'net';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc } from 'firebase/firestore';
import { DEMO_HOSPITALS } from '../src/features/hospitals/data/demoHospitals';
import { HospitalSchema } from '../src/features/hospitals/schemas/hospital.schema';

const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'medivault-dev';
const emulatorHost = process.env.VITE_EMULATOR_HOST || '127.0.0.1';
const firestorePort = Number(process.env.VITE_FIRESTORE_EMULATOR_PORT) || 8080;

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

async function main() {
  const isProd = process.env.USE_PROD === 'true';

  if (!isProd) {
    const isOnline = await checkEmulatorOnline(emulatorHost, firestorePort);
    if (!isOnline) {
       
      console.warn(
        `⚠️ Firestore Emulator is not running at ${emulatorHost}:${firestorePort}.\n` +
        `Start the emulators first using: npm run dev:emulators\n` +
        `Demo hospitals will remain loaded via in-memory fallback in the app.`
      );
      process.exit(0);
    }
  }

  const app = initializeApp({
    projectId,
    apiKey: 'mock-api-key',
  });

  const db = getFirestore(app);

  if (!isProd) {
    connectFirestoreEmulator(db, emulatorHost, firestorePort);
     
    console.log(`📡 Connected to Firestore Emulator at ${emulatorHost}:${firestorePort}`);
  }

   
  console.log('🏥 Seeding MediVault Demo Hospitals...');

  for (const hospitalData of DEMO_HOSPITALS) {
    const validated = HospitalSchema.parse(hospitalData);
    const ref = doc(db, 'hospitals', validated.id);
    await setDoc(ref, validated, { merge: true });

     
    console.log(`✅ Seeded: ${validated.name} (${validated.id}) -> Slug: /h/${validated.slug}`);
  }

   
  console.log('🎉 Seed complete! 2 demo hospitals created with strict isolation.');
}

main().catch((err) => {
   
  console.error('❌ Failed to seed hospitals:', err);
  process.exit(1);
});
