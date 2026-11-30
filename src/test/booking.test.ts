import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateDoctorSlotsForNext30Days,
  fetchAvailableSlots,
  bookAppointmentAtomic,
  rescheduleAppointmentAtomic,
  cancelAppointmentWithPolicy,
  initializeDemoSlots,
  memorySlots,
  memoryAppointments,
} from '../features/appointments/services/bookingService';
import { saveDoctorLeaveDays } from '../features/admin/services/adminService';

describe('Slot Generation & Schedule Rules', () => {
  const hospitalId = 'hosp_apollo_01';
  const doctorId = 'doc_sharma_01';

  beforeEach(() => {
    initializeDemoSlots(hospitalId);
  });

  it('generates 30 days of slots sliced into 15-minute consultation intervals', async () => {
    const slots = await generateDoctorSlotsForNext30Days(hospitalId, doctorId, 30);
    expect(slots.length).toBeGreaterThan(0);

    // Verify 15-minute slot duration
    const sampleSlot = slots[0]!;
    const start = new Date(sampleSlot.startTime).getTime();
    const end = new Date(sampleSlot.endTime).getTime();
    expect((end - start) / (1000 * 60)).toBe(15);
  });

  it('strictly excludes doctor lunch and break windows (13:00 - 14:00 hospital time)', async () => {
    const slots = await generateDoctorSlotsForNext30Days(hospitalId, doctorId, 30);

    // Verify that NO slot starts between 13:00 and 13:59 in Asia/Kolkata
    const breakSlots = slots.filter((s) => {
      const timeStr = new Date(s.startTime).toLocaleTimeString('en-GB', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      });
      return timeStr >= '13:00' && timeStr < '14:00';
    });
    expect(breakSlots.length).toBe(0);
  });

  it('stores shift times as UTC instants: 09:00 IST is 03:30Z, not 09:00Z', async () => {
    const slots = await generateDoctorSlotsForNext30Days(hospitalId, doctorId, 30);
    const first = slots[0]!;

    expect(first.startTime).toMatch(/T03:30:00\.000Z$/);
    expect(
      new Date(first.startTime).toLocaleTimeString('en-GB', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      })
    ).toBe('09:00');
  });

  it('strictly excludes scheduled doctor leave days and blackout dates', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0] ?? '';
    await saveDoctorLeaveDays(hospitalId, doctorId, [tomorrow]);

    const slots = await generateDoctorSlotsForNext30Days(hospitalId, doctorId, 30);
    const slotsOnLeaveDay = slots.filter((s) => s.date === tomorrow);
    expect(slotsOnLeaveDay.length).toBe(0);
  });
});

describe('Concurrent Booking & Double-Booking Immunity', () => {
  const hospitalId = 'hosp_apollo_01';
  const doctorId = 'doc_sharma_01';
  const departmentId = 'dept_cardio_01';

  beforeEach(() => {
    initializeDemoSlots(hospitalId);
    memoryAppointments.length = 0;
  });

  it('proves only ONE booking succeeds when simultaneous concurrent requests hit the same slot', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0] ?? '';
    const availableSlots = await fetchAvailableSlots(hospitalId, doctorId, tomorrow);
    expect(availableSlots.length).toBeGreaterThan(0);

    const targetSlot = availableSlots[0]!;

    // Simulate two patients firing concurrent simultaneous booking requests at the EXACT same slot
    const [resultA, resultB] = await Promise.allSettled([
      bookAppointmentAtomic({
        hospitalId,
        slotId: targetSlot.id,
        doctorId,
        departmentId,
        patientId: 'patient_ananya_01',
        chiefComplaint: 'Chest tightness on exertion',
      }),
      bookAppointmentAtomic({
        hospitalId,
        slotId: targetSlot.id,
        doctorId,
        departmentId,
        patientId: 'patient_rohit_02',
        chiefComplaint: 'Annual cardiac screening',
      }),
    ]);

    // Exactly one must succeed, and exactly one must fail
    const successes = [resultA, resultB].filter((r) => r.status === 'fulfilled');
    const failures = [resultA, resultB].filter((r) => r.status === 'rejected');

    expect(successes.length).toBe(1);
    expect(failures.length).toBe(1);

    // Slot must now be marked as booked with currentBookings = 1
    const updatedSlot = memorySlots.find((s) => s.id === targetSlot.id);
    expect(updatedSlot?.status).toBe('booked');
    expect(updatedSlot?.currentBookings).toBe(1);

    // Any subsequent third attempt must also fail
    await expect(
      bookAppointmentAtomic({
        hospitalId,
        slotId: targetSlot.id,
        doctorId,
        departmentId,
        patientId: 'patient_kavita_03',
        chiefComplaint: 'Second opinion',
      })
    ).rejects.toThrow(/already booked|unavailable/i);
  });

  it('enforces active appointment limit (maximum 3 active bookings per patient)', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0] ?? '';
    const slots = await fetchAvailableSlots(hospitalId, doctorId, tomorrow);
    expect(slots.length).toBeGreaterThanOrEqual(4);

    const patientId = 'patient_active_tester';

    // Book 3 slots successfully
    await bookAppointmentAtomic({
      hospitalId,
      slotId: slots[0]!.id,
      doctorId,
      departmentId,
      patientId,
      chiefComplaint: 'Consult 1',
    });
    await bookAppointmentAtomic({
      hospitalId,
      slotId: slots[1]!.id,
      doctorId,
      departmentId,
      patientId,
      chiefComplaint: 'Consult 2',
    });
    await bookAppointmentAtomic({
      hospitalId,
      slotId: slots[2]!.id,
      doctorId,
      departmentId,
      patientId,
      chiefComplaint: 'Consult 3',
    });

    // Attempting a 4th booking must be rejected
    await expect(
      bookAppointmentAtomic({
        hospitalId,
        slotId: slots[3]!.id,
        doctorId,
        departmentId,
        patientId,
        chiefComplaint: 'Consult 4 (Should Fail)',
      })
    ).rejects.toThrow(/Active appointment limit reached/i);
  });
});

describe('Rescheduling & Cancellation Policy Enforcement', () => {
  const hospitalId = 'hosp_apollo_01';
  const doctorId = 'doc_sharma_01';
  const departmentId = 'dept_cardio_01';

  beforeEach(() => {
    initializeDemoSlots(hospitalId);
    memoryAppointments.length = 0;
  });

  it('reschedules an appointment atomically: frees old slot and books new slot', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0] ?? '';
    const slots = await fetchAvailableSlots(hospitalId, doctorId, tomorrow);
    const oldSlot = slots[0]!;
    const newSlot = slots[1]!;

    const appt = await bookAppointmentAtomic({
      hospitalId,
      slotId: oldSlot.id,
      doctorId,
      departmentId,
      patientId: 'patient_reschedule_test',
      chiefComplaint: 'General checkup',
    });

    expect(memorySlots.find((s) => s.id === oldSlot.id)?.status).toBe('booked');
    expect(memorySlots.find((s) => s.id === newSlot.id)?.status).toBe('available');

    // Reschedule
    const rescheduled = await rescheduleAppointmentAtomic(hospitalId, appt.id, newSlot.id);
    expect(rescheduled.slotId).toBe(newSlot.id);

    // Old slot is freed back to available
    expect(memorySlots.find((s) => s.id === oldSlot.id)?.status).toBe('available');
    expect(memorySlots.find((s) => s.id === oldSlot.id)?.currentBookings).toBe(0);

    // New slot is claimed
    expect(memorySlots.find((s) => s.id === newSlot.id)?.status).toBe('booked');
    expect(memorySlots.find((s) => s.id === newSlot.id)?.currentBookings).toBe(1);
  });

  it('rejects patient cancellation within 2 hours per hospital cancellation policy', async () => {
    // Appointment scheduled 1 hour in the future (< 2 hour cutoff)
    const nearFutureTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const appt = {
      id: 'apt_urgent_cutoff_test',
      hospitalId,
      appointmentNumber: 'APO-2026-URG',
      patientId: 'patient_cutoff_test',
      doctorId,
      departmentId,
      slotId: 'slot_urgent_123',
      appointmentDate: nearFutureTime,
      type: 'opd' as const,
      status: 'booked' as const,
      tokenNumber: 5,
      sequence: 0,
      chiefComplaint: 'Palpitations',
      paymentStatus: 'pending' as const,
      bookedBy: 'patient' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    memoryAppointments.push(appt);

    // Non-staff patient cancellation should be rejected
    await expect(
      cancelAppointmentWithPolicy(hospitalId, appt.id, 'Changed mind', false)
    ).rejects.toThrow(/Hospital policy prohibits cancellations within 2 hours/i);
  });

  it('allows cancellation when outside the 2-hour cutoff window and frees the slot', async () => {
    // Appointment scheduled 24 hours in the future (> 2 hour cutoff)
    const farFutureTime = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const slotId = 'slot_far_future_456';

    memorySlots.push({
      id: slotId,
      hospitalId,
      doctorId,
      scheduleId: 'sched_far',
      date: farFutureTime.split('T')[0] ?? '',
      startTime: farFutureTime,
      endTime: new Date(Date.now() + 24.25 * 60 * 60 * 1000).toISOString(),
      status: 'booked',
      currentBookings: 1,
      maxCapacity: 1,
      appointmentId: 'apt_far_future_test',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const appt = {
      id: 'apt_far_future_test',
      hospitalId,
      appointmentNumber: 'APO-2026-FAR',
      patientId: 'patient_far_test',
      doctorId,
      departmentId,
      slotId,
      appointmentDate: farFutureTime,
      type: 'opd' as const,
      status: 'booked' as const,
      tokenNumber: 6,
      sequence: 0,
      chiefComplaint: 'Annual cardiac consultation',
      paymentStatus: 'pending' as const,
      bookedBy: 'patient' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    memoryAppointments.push(appt);

    const cancelled = await cancelAppointmentWithPolicy(hospitalId, appt.id, 'Schedule conflict', false);
    expect(cancelled.status).toBe('cancelled');

    // Slot must be freed
    const freedSlot = memorySlots.find((s) => s.id === slotId);
    expect(freedSlot?.status).toBe('available');
    expect(freedSlot?.currentBookings).toBe(0);
  });
});
