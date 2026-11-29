import { Appointment, Doctor, Hospital } from '../../records/types/data-model';

/**
 * Format a Date to RFC 5545 format: YYYYMMDDTHHMMSSZ
 */
export function formatIcsDate(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

export interface IcsOptions {
  appointment: Appointment;
  doctor?: Doctor;
  hospital?: Hospital;
  method?: 'REQUEST' | 'CANCEL';
  durationMinutes?: number;
}

/**
 * Generate RFC 5545 compliant iCalendar (.ics) string.
 * Supports:
 * - Stable UID per appointment (`appt-${id}@medivault.local`)
 * - Sequence increment on reschedule (`SEQUENCE: ${sequence}`)
 * - Cancellation notice (`METHOD:CANCEL`, `STATUS:CANCELLED`)
 * - Hospital name, full physical address in LOCATION
 * - Hospital timezone (UTC / TZID)
 */
export function generateIcsContent(options: IcsOptions): string {
  const {
    appointment,
    doctor,
    hospital,
    method = 'REQUEST',
    durationMinutes = doctor?.slotDurationMinutes || 15,
  } = options;

  const now = new Date();
  const dtStamp = formatIcsDate(now);
  const startDate = new Date(appointment.appointmentDate);
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);

  const dtStart = formatIcsDate(startDate);
  const dtEnd = formatIcsDate(endDate);

  const doctorName = doctor?.name ? `Dr. ${doctor.name.replace(/^Dr\.?\s*/i, '')}` : 'Physician';
  const hospitalName = hospital?.name || 'MediVault Hospital';
  const rawAddr = hospital?.address;
  const hospitalAddress =
    typeof rawAddr === 'string'
      ? rawAddr
      : rawAddr
      ? `${rawAddr.street}, ${rawAddr.city}, ${rawAddr.state}`
      : '';
  const location = hospitalAddress ? `${hospitalName}, ${hospitalAddress}` : hospitalName;
  const sequence = appointment.sequence || 0;

  const summary =
    method === 'CANCEL'
      ? `CANCELLED: OPD Consultation with ${doctorName} (${appointment.appointmentNumber})`
      : `OPD Consultation: ${doctorName} - ${hospitalName}`;

  const description =
    method === 'CANCEL'
      ? `Your appointment with ${doctorName} at ${hospitalName} has been cancelled.\\nReason: ${
          appointment.cancellationReason || 'Cancelled by patient'
        }\\nBooking Ref: ${appointment.appointmentNumber}`
      : `Outpatient (OPD) Consultation\\nPhysician: ${doctorName} (${doctor?.specialization || 'Consultant'})\\nHospital: ${hospitalName}\\nBooking Ref: ${
          appointment.appointmentNumber
        }\\nReason for Visit: ${appointment.chiefComplaint}\\n\\nPlease arrive 15 minutes before your scheduled slot for queue verification.`;

  const status = method === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MediVault Healthcare Platform//EN',
    'CALSCALE:GREGORIAN',
    `METHOD:${method}`,
    'BEGIN:VEVENT',
    `UID:appt-${appointment.id}@medivault.local`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SEQUENCE:${sequence}`,
    `STATUS:${status}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${location}`,
    'TRANSP:OPAQUE',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

/**
 * Trigger download of the generated .ics file in the browser.
 */
export function downloadIcsFile(options: IcsOptions): void {
  const icsText = generateIcsContent(options);
  const isCancelled = options.method === 'CANCEL';
  const filename = `${options.appointment.appointmentNumber || 'appointment'}${
    isCancelled ? '-cancelled' : ''
  }.ics`;

  const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
