export type AppointmentStatus =
  | 'scheduled'
  | 'in_consultation'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface Appointment {
  id: string;
  hospitalId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  department: string;
  slotUtc: string; // ISO 8601 UTC timestamp
  status: AppointmentStatus;
  tokenNumber: number;
  reason: string;
  createdAt: string; // ISO 8601 UTC timestamp
  updatedAt: string; // ISO 8601 UTC timestamp
}
