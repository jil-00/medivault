/**
 * Step 9 — appointment reminder rules.
 *
 * Pure functions only: no Firebase imports, so the scheduling window and the
 * email copy can be unit-tested without the emulators.
 */

export interface ReminderAppointment {
  id: string;
  hospitalId: string;
  patientId: string;
  doctorId: string;
  appointmentDate: string;
  status: string;
  appointmentNumber?: string;
}

/** Reminders go out for appointments starting inside this many hours. */
export const REMINDER_WINDOW_HOURS = 24;

/**
 * Booked appointments whose start time falls in [now, now + windowHours].
 * Unparseable dates and non-booked statuses are dropped.
 */
export function selectReminderCandidates<T extends ReminderAppointment>(
  appointments: T[],
  now: Date,
  windowHours: number = REMINDER_WINDOW_HOURS
): T[] {
  const from = now.getTime();
  const to = from + windowHours * 60 * 60 * 1000;

  return appointments.filter((appointment) => {
    if (appointment.status !== 'booked') return false;
    const start = new Date(appointment.appointmentDate).getTime();
    if (Number.isNaN(start)) return false;
    return start >= from && start <= to;
  });
}

/** One reminder document per appointment, so a re-run cannot double-send. */
export function reminderDocId(appointmentId: string): string {
  return `rem_${appointmentId}`;
}

/** Appointment start rendered in the hospital's timezone (e.g. Asia/Kolkata). */
export function formatAppointmentTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(iso));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ReminderEmailInput {
  patientName: string;
  doctorName: string;
  hospitalName: string;
  appointmentNumber: string;
  appointmentDate: string;
  timeZone: string;
}

export interface ReminderEmail {
  subject: string;
  text: string;
  html: string;
}

/**
 * Plain confirmation of the slot. Deliberately carries no diagnosis, complaint
 * or prescription detail — only what is needed to attend the appointment.
 */
export function buildReminderEmail(input: ReminderEmailInput): ReminderEmail {
  const when = formatAppointmentTime(input.appointmentDate, input.timeZone);
  const subject = `Appointment reminder — ${when}`;
  const text = [
    `Hello ${input.patientName},`,
    '',
    `This is a reminder for your appointment at ${input.hospitalName}.`,
    '',
    `Doctor: ${input.doctorName}`,
    `When: ${when}`,
    `Booking reference: ${input.appointmentNumber}`,
    '',
    'Please arrive 10 minutes before your slot and carry a photo ID.',
    'If you can no longer attend, cancel or reschedule from My Appointments.',
  ].join('\n');

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;line-height:1.55;color:#0f172a">
  <p>Hello ${escapeHtml(input.patientName)},</p>
  <p>This is a reminder for your appointment at <strong>${escapeHtml(input.hospitalName)}</strong>.</p>
  <table cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:collapse">
    <tr><td style="padding:4px 12px 4px 0;color:#64748b">Doctor</td><td>${escapeHtml(input.doctorName)}</td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#64748b">When</td><td>${escapeHtml(when)}</td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#64748b">Reference</td><td>${escapeHtml(input.appointmentNumber)}</td></tr>
  </table>
  <p>Please arrive 10 minutes before your slot and carry a photo ID.</p>
  <p style="color:#64748b;font-size:13px">If you can no longer attend, cancel or reschedule from My Appointments.</p>
</div>`;

  return { subject, text, html };
}
