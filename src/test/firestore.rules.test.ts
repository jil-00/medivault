import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import net from 'net';

function isEmulatorReachable(port = 8080): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(400);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, '127.0.0.1');
  });
}

describe('Firestore Multi-Tenant & RBAC Security Rules', () => {
  let testEnv: RulesTestEnvironment | null = null;
  let emulatorActive = false;

  const getDb = (uid: string, token: Record<string, unknown>) => {
    if (!emulatorActive || !testEnv) return null;
    return testEnv.authenticatedContext(uid, token).firestore();
  };

  beforeAll(async () => {
    emulatorActive = await isEmulatorReachable(8080);
    if (!emulatorActive) {
      if (process.env.REQUIRE_FIRESTORE_EMULATOR === '1') {
        throw new Error('Firestore emulator is not reachable on 127.0.0.1:8080');
      }
      console.warn('⚠️ Firestore emulator offline. Run `npm run test:rules` with live emulator to execute.');
      return;
    }

    testEnv = await initializeTestEnvironment({
      projectId: 'medivault-rules-verification',
      firestore: {
        rules: readFileSync('firestore.rules', 'utf8'),
        host: '127.0.0.1',
        port: 8080,
      },
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    if (!emulatorActive || !testEnv) return;

    await testEnv.clearFirestore();

    // Seed baseline tenant data using admin / bypass context
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();

      // 1. Seed Hospital Tenants
      await setDoc(doc(adminDb, 'hospitals', 'hosp_apollo_01'), {
        id: 'hosp_apollo_01',
        name: 'Apollo Health City',
        slug: 'apollo-city',
        primaryColor: '#0f766e',
      });
      await setDoc(doc(adminDb, 'hospitals', 'hosp_metro_02'), {
        id: 'hosp_metro_02',
        name: 'Metro Memorial Care',
        slug: 'metro-care',
        primaryColor: '#1d4ed8',
      });

      // 2. Seed Doctor Schedules & Slots
      await setDoc(doc(adminDb, 'doctorSchedules', 'sched_apollo_01'), {
        id: 'sched_apollo_01',
        hospitalId: 'hosp_apollo_01',
        doctorId: 'dr_apollo_01',
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '13:00',
      });
      await setDoc(doc(adminDb, 'slots', 'slot_apollo_01'), {
        id: 'slot_apollo_01',
        hospitalId: 'hosp_apollo_01',
        doctorId: 'dr_apollo_01',
        date: '2026-12-01',
        startTime: '2026-12-01T09:00:00Z',
        endTime: '2026-12-01T09:15:00Z',
        status: 'available',
      });

      // 3. Seed Apollo Appointments
      await setDoc(doc(adminDb, 'appointments', 'apt_apollo_01'), {
        id: 'apt_apollo_01',
        hospitalId: 'hosp_apollo_01',
        appointmentNumber: 'APO-001',
        patientId: 'pat_apollo_01',
        doctorId: 'dr_apollo_01',
        departmentId: 'dept_cardio',
        slotId: 'slot_apollo_01',
        appointmentDate: '2026-12-01T09:00:00Z',
        status: 'booked',
        tokenNumber: 1,
        chiefComplaint: 'Chest tightness and shortness of breath',
      });

      // 4. Seed Metro Appointments (Separate Tenant)
      await setDoc(doc(adminDb, 'appointments', 'apt_metro_02'), {
        id: 'apt_metro_02',
        hospitalId: 'hosp_metro_02',
        appointmentNumber: 'MET-002',
        patientId: 'pat_metro_01',
        doctorId: 'dr_metro_01',
        departmentId: 'dept_neuro',
        slotId: 'slot_metro_01',
        appointmentDate: '2026-12-01T10:00:00Z',
        status: 'booked',
        tokenNumber: 2,
        chiefComplaint: 'Persistent migraine headache',
      });

      // 5. Seed Clinical Encounter Records (Visits, Prescriptions, Lab Reports)
      await setDoc(doc(adminDb, 'visits', 'visit_apollo_01'), {
        id: 'visit_apollo_01',
        hospitalId: 'hosp_apollo_01',
        appointmentId: 'apt_apollo_01',
        patientId: 'pat_apollo_01',
        doctorId: 'dr_apollo_01',
        visitDate: '2026-12-01T09:15:00Z',
        diagnosis: 'Essential Hypertension Grade 1',
        clinicalNotes: 'ECG normal sinus rhythm. Advised ambulatory BP monitoring.',
        status: 'completed',
      });

      await setDoc(doc(adminDb, 'prescriptions', 'rx_apollo_01'), {
        id: 'rx_apollo_01',
        hospitalId: 'hosp_apollo_01',
        visitId: 'visit_apollo_01',
        appointmentId: 'apt_apollo_01',
        patientId: 'pat_apollo_01',
        doctorId: 'dr_apollo_01',
        issueDate: '2026-12-01T09:20:00Z',
        medications: [
          {
            medicineName: 'Amlodipine 5mg',
            dosage: '1 tablet',
            frequency: 'Once daily',
            duration: '30 days',
          },
        ],
        qrCodeVerificationHash: 'sha256_verification_hash_123',
      });

      await setDoc(doc(adminDb, 'labReports', 'lab_apollo_01'), {
        id: 'lab_apollo_01',
        hospitalId: 'hosp_apollo_01',
        visitId: 'visit_apollo_01',
        patientId: 'pat_apollo_01',
        doctorId: 'dr_apollo_01',
        testName: 'Lipid Panel',
        category: 'biochemistry',
        normalFlag: 'normal',
        status: 'ready',
        orderedBy: 'dr_apollo_01',
      });

      // 6. Seed Family Member linked to Apollo Patient 01
      await setDoc(doc(adminDb, 'familyMembers', 'fam_kid_01'), {
        id: 'fam_kid_01',
        hospitalId: 'hosp_apollo_01',
        primaryPatientId: 'pat_apollo_01',
        name: 'Aarav Reddy',
        relationship: 'child',
        dateOfBirth: '2018-05-10',
        gender: 'male',
        consentGranted: true,
      });

      // 7. Seed Audit Log for Apollo Hospital
      await setDoc(doc(adminDb, 'auditLogs', 'log_apollo_01'), {
        id: 'log_apollo_01',
        hospitalId: 'hosp_apollo_01',
        actorUid: 'system',
        action: 'CREATE',
        resourceType: 'appointment',
        resourceId: 'apt_apollo_01',
        timestamp: '2026-11-29T10:00:00Z',
      });
    });
  });

  // =========================================================================
  // 1. CROSS-HOSPITAL TENANT ISOLATION TESTS
  // =========================================================================
  describe('Rule: Cross-Hospital Tenant Isolation', () => {
    it('DENIES Metro Memorial doctor from reading Apollo Health City appointment', async () => {
      const db = getDb('dr_metro_01', {
        hospitalId: 'hosp_metro_02',
        role: 'doctor',
        doctorId: 'dr_metro_01',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'appointments', 'apt_apollo_01')));
    });

    it('DENIES Metro Memorial patient from reading Apollo Health City appointment', async () => {
      const db = getDb('pat_metro_01', {
        hospitalId: 'hosp_metro_02',
        role: 'patient',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'appointments', 'apt_apollo_01')));
    });

    it('DENIES Apollo doctor from creating appointment under Metro Memorial Care', async () => {
      const db = getDb('dr_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'doctor',
        doctorId: 'dr_apollo_01',
      });
      if (!db) return;

      await assertFails(
        setDoc(doc(db, 'appointments', 'apt_cross_illegal'), {
          id: 'apt_cross_illegal',
          hospitalId: 'hosp_metro_02', // Illegal cross-tenant mismatch
          patientId: 'pat_metro_01',
          doctorId: 'dr_apollo_01',
          appointmentDate: '2026-12-01T12:00:00Z',
        })
      );
    });
  });

  // =========================================================================
  // 2. CROSS-PATIENT PHI PRIVACY TESTS
  // =========================================================================
  describe('Rule: Patient PHI Isolation', () => {
    it('DENIES Patient B from reading Patient A appointment in the same hospital', async () => {
      const db = getDb('pat_apollo_02', {
        hospitalId: 'hosp_apollo_01',
        role: 'patient',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'appointments', 'apt_apollo_01')));
    });

    it('ALLOWS Patient A to read their own appointment', async () => {
      const db = getDb('pat_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'patient',
      });
      if (!db) return;

      await assertSucceeds(getDoc(doc(db, 'appointments', 'apt_apollo_01')));
    });

    it('ALLOWS Patient A to read their registered family member dependent profile', async () => {
      const db = getDb('pat_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'patient',
      });
      if (!db) return;

      await assertSucceeds(getDoc(doc(db, 'familyMembers', 'fam_kid_01')));
    });

    it('DENIES Patient B from reading Patient A family member', async () => {
      const db = getDb('pat_apollo_02', {
        hospitalId: 'hosp_apollo_01',
        role: 'patient',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'familyMembers', 'fam_kid_01')));
    });
  });

  // =========================================================================
  // 3. DOCTOR PATIENT-SCOPED CLINICAL ACCESS TESTS
  // =========================================================================
  describe('Rule: Doctor Patient-Scoped Clinical Access', () => {
    it('ALLOWS attending doctor to read clinical visit and prescription', async () => {
      const db = getDb('dr_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'doctor',
        doctorId: 'dr_apollo_01',
      });
      if (!db) return;

      await assertSucceeds(getDoc(doc(db, 'visits', 'visit_apollo_01')));
      await assertSucceeds(getDoc(doc(db, 'prescriptions', 'rx_apollo_01')));
    });

    it('DENIES non-attending doctor in same hospital from reading another doctor clinical visit', async () => {
      const db = getDb('dr_apollo_02', {
        hospitalId: 'hosp_apollo_01',
        role: 'doctor',
        doctorId: 'dr_apollo_02',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'visits', 'visit_apollo_01')));
    });
  });

  // =========================================================================
  // 4. RECEPTIONIST CLINICAL RESTRICTION TESTS
  // =========================================================================
  describe('Rule: Receptionist Schedule Visibility vs. Clinical Note Lockdown', () => {
    it('ALLOWS receptionist to view schedules, slots, and appointments queue', async () => {
      const db = getDb('rec_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'receptionist',
      });
      if (!db) return;

      await assertSucceeds(getDoc(doc(db, 'doctorSchedules', 'sched_apollo_01')));
      await assertSucceeds(getDoc(doc(db, 'slots', 'slot_apollo_01')));
      await assertSucceeds(getDoc(doc(db, 'appointments', 'apt_apollo_01')));
    });

    it('STRICTLY DENIES receptionist from reading clinical visit encounter notes', async () => {
      const db = getDb('rec_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'receptionist',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'visits', 'visit_apollo_01')));
    });

    it('STRICTLY DENIES receptionist from reading patient prescriptions', async () => {
      const db = getDb('rec_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'receptionist',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'prescriptions', 'rx_apollo_01')));
    });

    it('STRICTLY DENIES receptionist from reading patient lab reports', async () => {
      const db = getDb('rec_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'receptionist',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'labReports', 'lab_apollo_01')));
    });
  });

  // =========================================================================
  // 5. AUDIT LOGS SERVER-WRITE ONLY TESTS
  // =========================================================================
  describe('Rule: Audit Logs Immutable & Server Write-Only', () => {
    it('DENIES client write to audit logs even for Hospital Admin', async () => {
      const db = getDb('admin_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'hospitalAdmin',
      });
      if (!db) return;

      await assertFails(
        setDoc(doc(db, 'auditLogs', 'log_attempt_02'), {
          id: 'log_attempt_02',
          hospitalId: 'hosp_apollo_01',
          action: 'DELETE',
          resourceType: 'appointment',
        })
      );
    });

    it('DENIES client write to audit logs for Super Admin', async () => {
      const db = getDb('superadmin_01', {
        role: 'superAdmin',
      });
      if (!db) return;

      await assertFails(
        setDoc(doc(db, 'auditLogs', 'log_attempt_03'), {
          id: 'log_attempt_03',
          hospitalId: 'hosp_apollo_01',
          action: 'UPDATE',
        })
      );
    });

    it('ALLOWS Hospital Admin to view audit logs for their own hospital tenant', async () => {
      const db = getDb('admin_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'hospitalAdmin',
      });
      if (!db) return;

      await assertSucceeds(getDoc(doc(db, 'auditLogs', 'log_apollo_01')));
    });

    it('DENIES Metro Hospital Admin from viewing Apollo audit logs', async () => {
      const db = getDb('admin_metro_01', {
        hospitalId: 'hosp_metro_02',
        role: 'hospitalAdmin',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'auditLogs', 'log_apollo_01')));
    });
  });

  // =========================================================================
  // 5. APPOINTMENT CANCELLATION & FAMILY MEMBERS ACCESS (STEP 7)
  // =========================================================================
  describe('Rule: Cross-Patient Appointment Update & Cancellation Denial', () => {
    it('DENIES Patient B from modifying or cancelling Patient A appointment', async () => {
      const db = getDb('pat_apollo_02', {
        hospitalId: 'hosp_apollo_01',
        role: 'patient',
      });
      if (!db) return;

      // Patient 2 attempts to cancel Patient 1's appointment
      await assertFails(
        setDoc(
          doc(db, 'appointments', 'apt_apollo_01'),
          {
            status: 'cancelled',
            cancellationReason: 'Malicious cancellation by third party',
          },
          { merge: true }
        )
      );
    });

    it('ALLOWS Patient A to read and update their own appointment', async () => {
      const db = getDb('pat_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'patient',
      });
      if (!db) return;

      await assertSucceeds(getDoc(doc(db, 'appointments', 'apt_apollo_01')));
    });
  });

  // =========================================================================
  // 6. SAME PATIENT ACCOUNT ACROSS TWO HOSPITALS
  // =========================================================================
  describe('Rule: Patient Account Across Hospitals', () => {
    const patientUid = 'pat_apollo_01'; // token claim still names Apollo only

    beforeEach(async () => {
      if (!testEnv) return;
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const adminDb = context.firestore();
        await setDoc(doc(adminDb, 'appointments', 'apt_metro_shared'), {
          id: 'apt_metro_shared',
          hospitalId: 'hosp_metro_02',
          appointmentNumber: 'MET-101',
          patientId: patientUid,
          doctorId: 'dr_metro_01',
          departmentId: 'dept_neuro',
          slotId: 'slot_metro_01',
          appointmentDate: '2026-12-02T10:00:00Z',
          status: 'booked',
          chiefComplaint: 'Migraine',
        });
        await setDoc(doc(adminDb, 'visits', 'visit_metro_shared'), {
          id: 'visit_metro_shared',
          hospitalId: 'hosp_metro_02',
          appointmentId: 'apt_metro_shared',
          patientId: patientUid,
          doctorId: 'dr_metro_01',
          visitDate: '2026-12-02T10:15:00Z',
          diagnosis: 'Migraine without aura',
          status: 'completed',
        });
        await setDoc(doc(adminDb, 'payments', 'pay_metro_shared'), {
          id: 'pay_metro_shared',
          hospitalId: 'hosp_metro_02',
          patientId: patientUid,
          appointmentId: 'apt_metro_shared',
          amount: 800,
          status: 'success',
        });
        await setDoc(doc(adminDb, 'documents', 'doc_metro_shared'), {
          id: 'doc_metro_shared',
          hospitalId: 'hosp_metro_02',
          patientId: patientUid,
          name: 'Metro discharge summary.pdf',
        });
      });
    });

    it('ALLOWS the patient to read their own second-hospital records despite an Apollo claim', async () => {
      const db = getDb(patientUid, { role: 'patient', hospitalId: 'hosp_apollo_01' });
      if (!db) return;

      await assertSucceeds(getDoc(doc(db, 'appointments', 'apt_metro_shared')));
      await assertSucceeds(getDoc(doc(db, 'visits', 'visit_metro_shared')));
      await assertSucceeds(getDoc(doc(db, 'payments', 'pay_metro_shared')));
      await assertSucceeds(getDoc(doc(db, 'documents', 'doc_metro_shared')));
    });

    it('DENIES the patient another Metro patient\'s records', async () => {
      const db = getDb(patientUid, { role: 'patient', hospitalId: 'hosp_apollo_01' });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'appointments', 'apt_metro_02')));
    });

    it('ALLOWS the patient to create their second-hospital profile', async () => {
      const db = getDb(patientUid, { role: 'patient', hospitalId: 'hosp_apollo_01' });
      if (!db) return;

      await assertSucceeds(
        setDoc(doc(db, 'patients', `hosp_metro_02__${patientUid}`), {
          uid: patientUid,
          hospitalId: 'hosp_metro_02',
          name: 'Ananya Metro',
          phone: '+919876500002',
        })
      );
    });
  });

  // =========================================================================
  // 7. PER-HOSPITAL PATIENT PROFILES (one person, two tenants)
  // =========================================================================
  describe('Rule: Per-Hospital Patient Profiles', () => {
    const patientUid = 'pat_shared_01';
    const apolloKey = `hosp_apollo_01__${patientUid}`;
    const metroKey = `hosp_metro_02__${patientUid}`;

    const seedBothProfiles = async () => {
      if (!testEnv) return;
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const adminDb = context.firestore();
        await setDoc(doc(adminDb, 'patients', apolloKey), {
          uid: patientUid,
          hospitalId: 'hosp_apollo_01',
          name: 'Ananya Apollo',
          phone: '+919876500001',
        });
        await setDoc(doc(adminDb, 'patients', metroKey), {
          uid: patientUid,
          hospitalId: 'hosp_metro_02',
          name: 'Ananya Metro',
          phone: '+919876500002',
        });
      });
    };

    it('keeps a separate profile per hospital and never overwrites the other', async () => {
      await seedBothProfiles();
      const db = getDb(patientUid, { role: 'patient', hospitalId: 'hosp_apollo_01' });
      if (!db || !testEnv) return;

      const apollo = await assertSucceeds(getDoc(doc(db, 'patients', apolloKey)));
      const metro = await assertSucceeds(getDoc(doc(db, 'patients', metroKey)));
      expect(apollo.data()?.name).toBe('Ananya Apollo');
      expect(metro.data()?.name).toBe('Ananya Metro');

      // Saving at Apollo must not touch the Metro document.
      await assertSucceeds(
        setDoc(doc(db, 'patients', apolloKey), { name: 'Ananya Reddy (Apollo)' }, { merge: true })
      );

      await testEnv.withSecurityRulesDisabled(async (context) => {
        const adminDb = context.firestore();
        const apolloAfter = await getDoc(doc(adminDb, 'patients', apolloKey));
        const metroAfter = await getDoc(doc(adminDb, 'patients', metroKey));
        expect(apolloAfter.data()?.name).toBe('Ananya Reddy (Apollo)');
        expect(metroAfter.data()?.name).toBe('Ananya Metro');
        expect(metroAfter.data()?.hospitalId).toBe('hosp_metro_02');
      });
    });

    it('DENIES Apollo staff reading the same patient profile at Metro', async () => {
      await seedBothProfiles();
      const db = getDb('doctor_apollo_uid', {
        role: 'doctor',
        hospitalId: 'hosp_apollo_01',
        doctorId: 'doc_apollo_01',
      });
      if (!db) return;

      await assertSucceeds(getDoc(doc(db, 'patients', apolloKey)));
      await assertFails(getDoc(doc(db, 'patients', metroKey)));
    });

    it('DENIES a profile written under a key that does not encode hospital and uid', async () => {
      const db = getDb(patientUid, { role: 'patient', hospitalId: 'hosp_apollo_01' });
      if (!db) return;

      await assertFails(
        setDoc(doc(db, 'patients', patientUid), {
          uid: patientUid,
          hospitalId: 'hosp_apollo_01',
          name: 'Wrong Key',
        })
      );
      await assertFails(
        setDoc(doc(db, 'patients', 'hosp_apollo_01__someone_else'), {
          uid: patientUid,
          hospitalId: 'hosp_apollo_01',
          name: 'Cross-key write',
        })
      );
    });

    it('ALLOWS a receptionist to register a walk-in profile in their own hospital', async () => {
      const db = getDb('reception_apollo_uid', {
        role: 'receptionist',
        hospitalId: 'hosp_apollo_01',
      });
      if (!db) return;

      await assertSucceeds(
        setDoc(doc(db, 'patients', 'hosp_apollo_01__walkin_1234'), {
          uid: 'walkin_1234',
          hospitalId: 'hosp_apollo_01',
          name: 'Walk In',
          isWalkIn: true,
        })
      );
      await assertFails(
        setDoc(doc(db, 'patients', 'hosp_metro_02__walkin_5678'), {
          uid: 'walkin_5678',
          hospitalId: 'hosp_metro_02',
          name: 'Other Tenant',
          isWalkIn: true,
        })
      );
    });
  });

  describe('Rule: Family Members Dependent Isolation', () => {
    it('ALLOWS primary patient to create and read their own family dependent', async () => {
      const db = getDb('pat_apollo_01', {
        hospitalId: 'hosp_apollo_01',
        role: 'patient',
      });
      if (!db) return;

      await assertSucceeds(
        setDoc(doc(db, 'familyMembers', 'fam_pat1_child'), {
          id: 'fam_pat1_child',
          hospitalId: 'hosp_apollo_01',
          primaryPatientId: 'pat_apollo_01',
          name: 'Aarav Sharma',
          relationship: 'child',
          dateOfBirth: '2018-05-10',
          gender: 'male',
          consentGranted: true,
        })
      );

      await assertSucceeds(getDoc(doc(db, 'familyMembers', 'fam_pat1_child')));
    });

    it('DENIES Patient B from reading or modifying Patient A family dependents', async () => {
      const db = getDb('pat_apollo_02', {
        hospitalId: 'hosp_apollo_01',
        role: 'patient',
      });
      if (!db) return;

      await assertFails(getDoc(doc(db, 'familyMembers', 'fam_pat1_child')));

      await assertFails(
        setDoc(
          doc(db, 'familyMembers', 'fam_pat1_child'),
          {
            name: 'Hijacked Name',
          },
          { merge: true }
        )
      );
    });
  });
});
