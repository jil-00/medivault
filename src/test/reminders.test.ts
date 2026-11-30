import { describe, it, expect } from 'vitest';
import {
  REMINDER_WINDOW_HOURS,
  buildReminderEmail,
  formatAppointmentTime,
  reminderDocId,
  selectReminderCandidates,
  type ReminderAppointment,
} from '../../functions/src/reminderRules';

function appointment(overrides: Partial<ReminderAppointment> = {}): ReminderAppointment {
  return {
    id: 'apt_1',
    hospitalId: 'hosp_apollo_01',
    patientId: 'patient_demo_01',
    doctorId: 'doc_sharma_01',
    appointmentDate: '2026-12-01T03:30:00.000Z',
    status: 'booked',
    appointmentNumber: 'APO-20261201-123',
    ...overrides,
  };
}

describe('Step 9: Reminder window selection', () => {
  const now = new Date('2026-11-30T03:30:00.000Z');

  it('keeps only booked appointments inside the next 24 hours', () => {
    const inWindow = appointment({ id: 'in_window', appointmentDate: '2026-12-01T03:30:00.000Z' });
    const tooFar = appointment({ id: 'too_far', appointmentDate: '2026-12-02T03:30:00.000Z' });
    const inPast = appointment({ id: 'in_past', appointmentDate: '2026-11-30T02:30:00.000Z' });
    const cancelled = appointment({
      id: 'cancelled',
      appointmentDate: '2026-11-30T10:00:00.000Z',
      status: 'cancelled',
    });
    const completed = appointment({
      id: 'completed',
      appointmentDate: '2026-11-30T10:00:00.000Z',
      status: 'completed',
    });

    const selected = selectReminderCandidates(
      [inWindow, tooFar, inPast, cancelled, completed],
      now
    );

    expect(selected.map((a) => a.id)).toEqual(['in_window']);
  });

  it('defaults to a 24 hour window and honours an explicit one', () => {
    expect(REMINDER_WINDOW_HOURS).toBe(24);

    const inSixHours = appointment({ id: 'soon', appointmentDate: '2026-11-30T09:30:00.000Z' });
    const inTwelveHours = appointment({ id: 'later', appointmentDate: '2026-11-30T15:30:00.000Z' });

    expect(selectReminderCandidates([inSixHours, inTwelveHours], now, 8).map((a) => a.id)).toEqual([
      'soon',
    ]);
    expect(selectReminderCandidates([inSixHours, inTwelveHours], now).map((a) => a.id)).toEqual([
      'soon',
      'later',
    ]);
  });

  it('drops an appointment whose date cannot be parsed', () => {
    const broken = appointment({ id: 'broken', appointmentDate: 'not-a-date' });
    expect(selectReminderCandidates([broken], now)).toEqual([]);
  });

  it('derives one stable reminder document id per appointment', () => {
    expect(reminderDocId('apt_123')).toBe('rem_apt_123');
    expect(reminderDocId('apt_123')).toBe(reminderDocId('apt_123'));
    expect(reminderDocId('apt_123')).not.toBe(reminderDocId('apt_124'));
  });
});

describe('Step 9: Reminder email content', () => {
  it('renders the slot in the hospital timezone, not UTC', () => {
    // 03:30Z is 09:00 in Asia/Kolkata.
    const rendered = formatAppointmentTime('2026-12-01T03:30:00.000Z', 'Asia/Kolkata');

    expect(rendered).toContain('9:00');
    expect(rendered).not.toContain('3:30');
  });

  it('includes the booking reference and nothing about the medical complaint', () => {
    const email = buildReminderEmail({
      patientName: 'Ananya Reddy',
      doctorName: 'Dr. Priya Sharma',
      hospitalName: 'Apollo Health City',
      appointmentNumber: 'APO-20261201-123',
      appointmentDate: '2026-12-01T03:30:00.000Z',
      timeZone: 'Asia/Kolkata',
    });

    expect(email.subject).toContain('Appointment reminder');
    expect(email.text).toContain('Ananya Reddy');
    expect(email.text).toContain('Dr. Priya Sharma');
    expect(email.text).toContain('APO-20261201-123');
    expect(email.text).toContain('Apollo Health City');
    expect(email.text).not.toMatch(/chest|diagnosis|prescription/i);
    expect(email.html).toContain('APO-20261201-123');
  });

  it('escapes HTML in names so a crafted doctor name cannot inject markup', () => {
    const email = buildReminderEmail({
      patientName: 'Test <b>Patient</b>',
      doctorName: 'Dr. <script>alert(1)</script>',
      hospitalName: 'Apollo & Co',
      appointmentNumber: 'APO-1',
      appointmentDate: '2026-12-01T03:30:00.000Z',
      timeZone: 'Asia/Kolkata',
    });

    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('Apollo &amp; Co');
  });
});
