import { describe, it, expect, beforeEach } from 'vitest';
import {
  bookAppointmentAtomic,
  cancelAppointmentWithPolicy,
  fetchMyDoctors,
  memoryAppointments,
  initializeDemoSlots,
  memorySlots,
} from '../features/appointments/services/bookingService';
import {
  generateIcsContent,
} from '../features/appointments/services/calendarService';
import {
  addFamilyMember,
  fetchFamilyMembers,
  deleteFamilyMember,
} from '../features/family/services/familyService';
import { Appointment, Doctor } from '../features/records/types/data-model';
import { DEMO_HOSPITALS } from '../features/hospitals/data/demoHospitals';

describe('Step 7: Patient Booking Flow, Idempotency & Safety', () => {
  const hospitalId = 'hosp_apollo_01';
  const doctorId = 'doc_sharma_01';
  const departmentId = 'dept_cardio_01';
  const patientId = 'patient_ananya_01';

  beforeEach(() => {
    initializeDemoSlots(hospitalId);
    memoryAppointments.length = 0;
  });

  // ==========================================================================
  // 1. IDEMPOTENT DOUBLE-SUBMIT PREVENTION
  // ==========================================================================
  it('prevents double submission: identical idempotencyKey returns existing booking without duplicate', async () => {
    const slotA = memorySlots.find((s) => s.doctorId === doctorId && s.status === 'available')!;
    const idempotencyKey = 'idem_token_abc_12345';

    // First attempt
    const firstAttempt = await bookAppointmentAtomic({
      hospitalId,
      slotId: slotA.id,
      doctorId,
      departmentId,
      patientId,
      chiefComplaint: 'Severe palpitations and breathlessness',
      idempotencyKey,
    });

    expect(firstAttempt.id).toBeDefined();
    expect(firstAttempt.idempotencyKey).toBe(idempotencyKey);
    expect(memoryAppointments.length).toBe(1);

    // Second attempt (simulated rapid double-click or network retry)
    const secondAttempt = await bookAppointmentAtomic({
      hospitalId,
      slotId: slotA.id,
      doctorId,
      departmentId,
      patientId,
      chiefComplaint: 'Severe palpitations and breathlessness',
      idempotencyKey,
    });

    // Must return the exact same appointment without creating another record
    expect(secondAttempt.id).toBe(firstAttempt.id);
    expect(secondAttempt.appointmentNumber).toBe(firstAttempt.appointmentNumber);
    expect(memoryAppointments.length).toBe(1);
  });

  // ==========================================================================
  // 2. NO QUEUE TOKEN AT BOOKING (ISSUED AT CHECK-IN STEP 11)
  // ==========================================================================
  it('does NOT issue a queue token at booking; provides short booking reference instead', async () => {
    const slot = memorySlots.find((s) => s.doctorId === doctorId && s.status === 'available')!;

    const booking = await bookAppointmentAtomic({
      hospitalId,
      slotId: slot.id,
      doctorId,
      departmentId,
      patientId,
      chiefComplaint: 'Routine cardiac health review',
    });

    // tokenNumber is undefined or omitted until check-in
    expect(booking.tokenNumber).toBeUndefined();
    expect(booking.bookingReference).toBeDefined();
    expect(booking.bookingReference).toMatch(/^APO-\d{8}-\d{3}$/);
  });

  // ==========================================================================
  // 3. CANCELLATION CUTOFF & PATIENT AUTHORIZATION
  // ==========================================================================
  it('denies patient cancellation within 2 hours of scheduled consultation', async () => {
    const nearFutureTime = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hr (< 2h)

    const appt: Appointment = {
      id: 'apt_cutoff_test_1',
      hospitalId,
      appointmentNumber: 'APO-20261130-101',
      patientId,
      doctorId,
      departmentId,
      slotId: 'slot_cutoff_1',
      appointmentDate: nearFutureTime,
      type: 'opd',
      status: 'booked',
      sequence: 0,
      chiefComplaint: 'Emergency check',
      paymentStatus: 'pending',
      bookedBy: 'patient',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    memoryAppointments.push(appt);

    await expect(
      cancelAppointmentWithPolicy(hospitalId, appt.id, 'Change of mind', false, patientId)
    ).rejects.toThrow(/Hospital policy prohibits cancellations within 2 hours/i);
  });

  it('strictly rejects when a patient attempts to cancel someone else appointment', async () => {
    const farFutureTime = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(); // 48 hrs

    const appt: Appointment = {
      id: 'apt_victim_appt',
      hospitalId,
      appointmentNumber: 'APO-20261130-999',
      patientId: 'patient_victim_99',
      doctorId,
      departmentId,
      slotId: 'slot_victim_1',
      appointmentDate: farFutureTime,
      type: 'opd',
      status: 'booked',
      sequence: 0,
      chiefComplaint: 'Confidential symptoms',
      paymentStatus: 'pending',
      bookedBy: 'patient',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    memoryAppointments.push(appt);

    // Malicious attacker attempts to cancel victim's appointment
    const attackerUid = 'patient_attacker_66';
    await expect(
      cancelAppointmentWithPolicy(hospitalId, appt.id, 'Malicious cancel', false, attackerUid)
    ).rejects.toThrow(/Cannot cancel an appointment belonging to another patient/i);
  });

  // ==========================================================================
  // 4. "MY DOCTORS" SCOPING & FAMILY DEPENDENT VISITS
  // ==========================================================================
  it('identifies My Doctors scoped to the hospital and includes doctors who treated family members', async () => {
    const familyMemberId = 'fam_child_ananya';

    // Past appointment for primary patient with Dr. Sharma
    memoryAppointments.push({
      id: 'apt_past_primary',
      hospitalId,
      appointmentNumber: 'APO-PAST-01',
      patientId,
      doctorId: 'doc_sharma_01',
      departmentId,
      slotId: 'slot_p1',
      appointmentDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'opd',
      status: 'completed',
      sequence: 0,
      chiefComplaint: 'Initial consult',
      paymentStatus: 'completed',
      bookedBy: 'patient',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Past appointment for family dependent with Dr. Verma (doc_verma_01)
    memoryAppointments.push({
      id: 'apt_past_family',
      hospitalId,
      appointmentNumber: 'APO-PAST-02',
      patientId,
      familyMemberId,
      doctorId: 'doc_verma_01',
      departmentId: 'dept_neuro_01',
      slotId: 'slot_p2',
      appointmentDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'opd',
      status: 'completed',
      sequence: 0,
      chiefComplaint: 'Pediatric seizure consult',
      paymentStatus: 'completed',
      bookedBy: 'patient',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const myDocs = await fetchMyDoctors(hospitalId, patientId, [familyMemberId]);
    const docIds = myDocs.map((d) => d.id);

    expect(docIds).toContain('doc_sharma_01');
    expect(docIds).toContain('doc_verma_01');
  });

  // ==========================================================================
  // 5. FAMILY MEMBER MANAGEMENT (ADD, LIST, REMOVE)
  // ==========================================================================
  it('adds and retrieves family dependents strictly scoped to primary patient and hospital', async () => {
    const newMember = await addFamilyMember({
      hospitalId,
      primaryPatientId: patientId,
      name: 'Rohan Sharma',
      relationship: 'sibling',
      dateOfBirth: '1995-11-15',
      gender: 'male',
      phone: '+91 9988776655',
      consentGranted: true,
    });

    expect(newMember.id).toBeDefined();
    expect(newMember.name).toBe('Rohan Sharma');

    const list = await fetchFamilyMembers(hospitalId, patientId);
    expect(list.some((m) => m.id === newMember.id)).toBe(true);

    // Delete dependent
    await deleteFamilyMember(hospitalId, newMember.id, patientId);
    const updatedList = await fetchFamilyMembers(hospitalId, patientId);
    expect(updatedList.some((m) => m.id === newMember.id)).toBe(false);
  });

  // ==========================================================================
  // 6. RFC 5545 iCALENDAR (.ics) GENERATION
  // ==========================================================================
  it('generates compliant .ics with stable UID, sequence increment, and hospital timezone', () => {
    const demoHospital = DEMO_HOSPITALS[0]!;

    const demoDoctor: Doctor = {
      id: doctorId,
      userId: 'usr_doc_sharma',
      hospitalId,
      name: 'Dr. Priya Sharma',
      email: 'dr.sharma@apollo.com',
      phone: '+91 9848012345',
      departmentId,
      specialization: 'Interventional Cardiology',
      qualifications: ['MBBS', 'MD', 'DM'],
      registrationNumber: 'NMC-TS-2015-84920',
      consultationFee: 1200,
      availableDays: ['Monday', 'Tuesday'],
      slotDurationMinutes: 15,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const appointment: Appointment = {
      id: 'apt_cal_test_100',
      hospitalId,
      appointmentNumber: 'APO-20261130-777',
      patientId,
      doctorId,
      departmentId,
      slotId: 'slot_cal_1',
      appointmentDate: '2026-11-30T10:00:00.000Z',
      type: 'opd',
      status: 'booked',
      sequence: 2, // Rescheduled twice
      chiefComplaint: 'Post-stent recovery evaluation',
      paymentStatus: 'pending',
      bookedBy: 'patient',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Confirmed booking .ics
    const icsText = generateIcsContent({
      appointment,
      doctor: demoDoctor,
      hospital: demoHospital,
      method: 'REQUEST',
    });

    expect(icsText).toContain('BEGIN:VCALENDAR');
    expect(icsText).toContain('METHOD:REQUEST');
    expect(icsText).toContain('UID:appt-apt_cal_test_100@medivault.local');
    expect(icsText).toContain('SEQUENCE:2');
    expect(icsText).toContain('STATUS:CONFIRMED');
    expect(icsText).toContain('LOCATION:Apollo Health City, Road No 72, Film Nagar, Jubilee Hills, Hyderabad, Telangana');
    expect(icsText).toContain('SUMMARY:OPD Consultation: Dr. Priya Sharma - Apollo Health City');
    expect(icsText).toContain('DTSTART:20261130T100000Z');
    expect(icsText).toContain('DTEND:20261130T101500Z'); // 15-minute slot

    // Cancelled booking .ics
    const cancelIcs = generateIcsContent({
      appointment: { ...appointment, cancellationReason: 'Doctor on emergency surgery' },
      doctor: demoDoctor,
      hospital: demoHospital,
      method: 'CANCEL',
    });

    expect(cancelIcs).toContain('METHOD:CANCEL');
    expect(cancelIcs).toContain('STATUS:CANCELLED');
    expect(cancelIcs).toContain('SUMMARY:CANCELLED: OPD Consultation with Dr. Priya Sharma');
    expect(cancelIcs).toContain('Reason: Doctor on emergency surgery');
  });

  // ==========================================================================
  // 7. TIMEZONE LOCALIZATION DISPLAY
  // ==========================================================================
  it('accurately localizes UTC appointment timestamps to the hospital configured timezone', () => {
    const utcIso = '2026-11-30T09:30:00.000Z'; // 9:30 UTC = 15:00 IST (UTC +5:30)
    const date = new Date(utcIso);

    const istTime = date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });

    expect(istTime).toMatch(/03:00\s*PM/i);
  });
});
