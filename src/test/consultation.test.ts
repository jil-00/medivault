import { describe, it, expect, beforeEach } from 'vitest';
import {
  ConsultationInputSchema,
  groupAppointments,
  memoryConsultations,
  resolveDoctorProfile,
  saveConsultation,
} from '../features/doctor/services/consultationService';
import { Appointment } from '../features/records/types/data-model';

function makeAppointment(overrides: Partial<Appointment>): Appointment {
  return {
    id: 'apt_test',
    hospitalId: 'hosp_apollo_01',
    appointmentNumber: 'APO-20261201-100',
    patientId: 'patient_test',
    doctorId: 'doc_sharma_01',
    departmentId: 'dept_cardio_01',
    slotId: 'slot_test',
    appointmentDate: '2026-12-01T03:45:00.000Z',
    type: 'opd',
    status: 'booked',
    sequence: 0,
    chiefComplaint: 'Chest tightness',
    paymentStatus: 'pending',
    bookedBy: 'patient',
    createdAt: '2026-11-30T00:00:00.000Z',
    updatedAt: '2026-11-30T00:00:00.000Z',
    ...overrides,
  };
}

describe('Doctor consultation validation', () => {
  it('accepts a complete consultation with at least one medicine', () => {
    const result = ConsultationInputSchema.safeParse({
      hospitalId: 'hosp_apollo_01',
      doctorId: 'doc_sharma_01',
      appointmentId: 'apt_test',
      patientId: 'patient_test',
      diagnosis: 'Stable angina',
      clinicalNotes: 'BP 130/85, ECG shows no acute changes.',
      advice: 'Low salt diet, review in 2 weeks',
      medications: [
        {
          medicineName: 'Atorvastatin',
          dosage: '10 mg',
          frequency: '0-0-1',
          duration: '30 days',
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects a prescription with no medicines', () => {
    const result = ConsultationInputSchema.safeParse({
      hospitalId: 'hosp_apollo_01',
      doctorId: 'doc_sharma_01',
      appointmentId: 'apt_test',
      patientId: 'patient_test',
      diagnosis: 'Stable angina',
      clinicalNotes: 'BP 130/85',
      medications: [],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toMatch(/at least one prescribed medicine/i);
    }
  });

  it('rejects a too-short diagnosis', () => {
    const result = ConsultationInputSchema.safeParse({
      hospitalId: 'hosp_apollo_01',
      doctorId: 'doc_sharma_01',
      appointmentId: 'apt_test',
      patientId: 'patient_test',
      diagnosis: 'ok',
      clinicalNotes: 'BP 130/85',
      medications: [{ medicineName: 'Aspirin', dosage: '75 mg', frequency: '1-0-0', duration: '30 days' }],
    });
    expect(result.success).toBe(false);
  });
});

describe('Saving a consultation', () => {
  beforeEach(() => {
    memoryConsultations.length = 0;
  });

  it('creates a visit and prescription record', async () => {
    const saved = await saveConsultation({
      hospitalId: 'hosp_apollo_01',
      doctorId: 'doc_sharma_01',
      appointmentId: 'apt_test',
      patientId: 'patient_test',
      diagnosis: 'Stable angina',
      clinicalNotes: 'BP 130/85, no acute ECG changes.',
      medications: [
        { medicineName: 'Aspirin', dosage: '75 mg', frequency: '1-0-0', duration: '30 days' },
      ],
    });

    expect(saved.visitId).toMatch(/^visit_/);
    expect(saved.prescriptionId).toMatch(/^presc_/);
    expect(memoryConsultations).toHaveLength(1);
  });
});

describe('Doctor queue grouping', () => {
  it('separates today, upcoming and finished appointments in hospital time', () => {
    const now = new Date('2026-12-01T02:00:00.000Z'); // 07:30 IST
    const grouped = groupAppointments(
      [
        makeAppointment({ id: 'today', appointmentDate: '2026-12-01T03:45:00.000Z' }),
        makeAppointment({ id: 'later', appointmentDate: '2026-12-03T03:45:00.000Z' }),
        makeAppointment({ id: 'done', status: 'completed' }),
        makeAppointment({ id: 'cancelled', status: 'cancelled' }),
      ],
      'Asia/Kolkata',
      now
    );

    expect(grouped.today.map((a) => a.id)).toEqual(['today']);
    expect(grouped.upcoming.map((a) => a.id)).toEqual(['later']);
    expect(grouped.finished.map((a) => a.id).sort()).toEqual(['cancelled', 'done']);
  });
});

describe('Doctor profile resolution', () => {
  it('finds the doctor profile linked to the signed-in account email', async () => {
    const doctor = await resolveDoctorProfile(
      'hosp_apollo_01',
      'uid_unknown',
      'dr.sharma@apollo.medivault.local'
    );
    expect(doctor?.id).toBe('doc_sharma_01');
  });

  it('returns null for an account with no doctor profile', async () => {
    const doctor = await resolveDoctorProfile('hosp_metro_02', 'uid_unknown', 'nobody@example.com');
    expect(doctor).toBeNull();
  });
});
