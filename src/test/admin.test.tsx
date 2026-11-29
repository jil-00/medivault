import { describe, it, expect } from 'vitest';
import {
  fetchDepartments,
  saveDepartment,
  fetchDoctors,
  saveDoctor,
  fetchDoctorSchedules,
  saveDoctorSchedule,
  saveDoctorLeaveDays,
  updateHospitalSettings,
  fetchAuditLogs,
} from '../features/admin/services/adminService';
import { DepartmentSchema, DoctorSchema } from '../features/records/types/data-model';
import { CancellationPolicySchema, ReminderSettingsSchema } from '../features/hospitals/schemas/hospital.schema';

describe('Hospital Admin: Departments & Doctors Management', () => {
  const hospitalId = 'hosp_apollo_01';

  it('fetches existing departments for tenant hospital', async () => {
    const depts = await fetchDepartments(hospitalId);
    expect(depts.length).toBeGreaterThan(0);
    const cardio = depts.find((d) => d.code === 'CARD');
    expect(cardio).toBeDefined();
    expect(cardio?.name).toBe('Cardiology');
    expect(cardio?.hospitalId).toBe(hospitalId);
  });

  it('creates a new department and logs audit entry', async () => {
    const newDept = await saveDepartment({
      hospitalId,
      name: 'Oncology',
      code: 'ONCO',
      description: 'Medical and surgical oncology therapies.',
      isActive: true,
    });

    expect(newDept.id).toBeDefined();
    expect(newDept.code).toBe('ONCO');
    expect(DepartmentSchema.safeParse(newDept).success).toBe(true);

    // Verify it appears in department listing
    const depts = await fetchDepartments(hospitalId);
    expect(depts.some((d) => d.code === 'ONCO')).toBe(true);

    // Verify audit log
    const logs = await fetchAuditLogs(hospitalId);
    expect(logs.some((l) => l.action === 'CREATE' && l.resourceType === 'department')).toBe(true);
  });

  it('adds a credentialed doctor with specialization, NMC registration, fee, and slot duration', async () => {
    const newDoctor = await saveDoctor({
      hospitalId,
      name: 'Dr. Anita Desai',
      email: 'dr.anita@apollo.medivault.local',
      phone: '+91 98765 11223',
      departmentId: 'dept_cardio_01',
      specialization: 'Pediatric Cardiology',
      qualifications: ['MBBS', 'MD (Pediatrics)', 'FNB (Pediatric Cardiology)'],
      registrationNumber: 'NMC-TS-2018-77192',
      consultationFee: 1100,
      availableDays: ['Monday', 'Wednesday', 'Friday'],
      slotDurationMinutes: 20,
      roomNumber: 'OPD Chamber 108',
      isActive: true,
    });

    expect(newDoctor.id).toBeDefined();
    expect(newDoctor.registrationNumber).toBe('NMC-TS-2018-77192');
    expect(newDoctor.slotDurationMinutes).toBe(20);
    expect(DoctorSchema.safeParse(newDoctor).success).toBe(true);

    const docList = await fetchDoctors(hospitalId);
    expect(docList.some((d) => d.id === newDoctor.id)).toBe(true);

    // Verify audit log
    const logs = await fetchAuditLogs(hospitalId);
    expect(logs.some((l) => l.action === 'CREATE' && l.resourceType === 'doctor')).toBe(true);
  });
});

describe('Hospital Admin: Schedules, Breaks & Leave Days', () => {
  const hospitalId = 'hosp_apollo_01';
  const doctorId = 'doc_sharma_01';

  it('configures weekly working shift and lunch break for a doctor', async () => {
    await saveDoctorSchedule({
      hospitalId,
      doctorId,
      dayOfWeek: 1, // Monday
      startTime: '08:30',
      endTime: '16:30',
      breakStartTime: '12:30',
      breakEndTime: '13:30',
      slotDurationMinutes: 15,
      isAvailable: true,
    });

    const schedules = await fetchDoctorSchedules(hospitalId, doctorId);
    const monday = schedules.find((s) => s.dayOfWeek === 1);
    expect(monday).toBeDefined();
    expect(monday?.startTime).toBe('08:30');
    expect(monday?.breakStartTime).toBe('12:30');
    expect(monday?.breakEndTime).toBe('13:30');
  });

  it('registers leave days / blackout dates for a doctor', async () => {
    const leaveDates = ['2026-12-24', '2026-12-25', '2026-12-26'];
    await saveDoctorLeaveDays(hospitalId, doctorId, leaveDates);

    const schedules = await fetchDoctorSchedules(hospitalId, doctorId);
    expect(schedules[0]?.leaveDays).toEqual(leaveDates);

    // Verify audit log
    const logs = await fetchAuditLogs(hospitalId);
    expect(logs.some((l) => l.action === 'UPDATE' && l.resourceType === 'doctorSchedule')).toBe(true);
  });
});

describe('Hospital Admin: Tenant Settings, Cancellation Policy & Reminders', () => {
  const hospitalId = 'hosp_apollo_01';

  it('validates 2-hour cancellation policy schema and reminder channels', () => {
    const policy = {
      cutoffHours: 2, // No cancelling within 2 hours
      refundPercentage: 100,
      allowSelfCancellation: true,
      notes: 'No cancellations allowed within 2 hours of scheduled consultation.',
    };
    expect(CancellationPolicySchema.safeParse(policy).success).toBe(true);

    const reminders = {
      channels: ['sms', 'whatsapp'] as const,
      leadTimeHours: [24, 2],
      enabled: true,
    };
    expect(ReminderSettingsSchema.safeParse(reminders).success).toBe(true);
  });

  it('updates hospital branding, timezone, cancellation policy, and reminder settings', async () => {
    const updated = await updateHospitalSettings(hospitalId, {
      name: 'Apollo Health City Main Campus',
      timezone: 'Asia/Kolkata',
      primaryColor: '#0d9488',
      cancellationPolicy: {
        cutoffHours: 2,
        refundPercentage: 90,
        allowSelfCancellation: true,
        notes: 'Strict 2-hour cancellation window applies.',
      },
      reminderSettings: {
        channels: ['sms', 'whatsapp', 'push'],
        leadTimeHours: [24, 2],
        enabled: true,
      },
    });

    expect(updated.name).toBe('Apollo Health City Main Campus');
    expect(updated.cancellationPolicy?.cutoffHours).toBe(2);
    expect(updated.cancellationPolicy?.refundPercentage).toBe(90);
    expect(updated.reminderSettings?.channels).toContain('whatsapp');

    // Verify audit log
    const logs = await fetchAuditLogs(hospitalId);
    expect(logs.some((l) => l.action === 'UPDATE' && l.resourceType === 'hospitalSettings')).toBe(true);
  });
});
