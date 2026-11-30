import { z } from 'zod';
export type { Hospital } from '../../hospitals/types';

export const HospitalRefSchema = z.object({
  hospitalId: z.string().min(1, 'Hospital ID is required'),
});

// 1. Department Schema
export const DepartmentSchema = HospitalRefSchema.extend({
  id: z.string(),
  name: z.string().min(2),
  code: z.string().min(2).max(10),
  description: z.string().optional(),
  headDoctorId: z.string().optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Department = z.infer<typeof DepartmentSchema>;

// 2. Doctor Schema
export const DoctorSchema = HospitalRefSchema.extend({
  id: z.string(),
  userId: z.string(),
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string(),
  departmentId: z.string(),
  specialization: z.string(),
  qualifications: z.array(z.string()),
  registrationNumber: z.string(),
  consultationFee: z.number().nonnegative(),
  availableDays: z.array(z.string()),
  slotDurationMinutes: z.number().int().positive().default(15),
  roomNumber: z.string().optional(),
  bio: z.string().optional(),
  avatarUrl: z.string().optional(),
  /** Spoken languages, used to match patients with a doctor they can talk to. */
  languages: z.array(z.string()).optional(),
  nextAvailableAt: z.string().optional(),
  averageRating: z.number().min(0).max(5).optional(),
  ratingCount: z.number().int().nonnegative().optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Doctor = z.infer<typeof DoctorSchema>;

// 3. Doctor Schedule Schema
export const DoctorScheduleSchema = HospitalRefSchema.extend({
  id: z.string(),
  doctorId: z.string(),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  breakStartTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  breakEndTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  slotDurationMinutes: z.number().int().positive().default(15),
  maxPatientsPerSlot: z.number().int().positive().default(1),
  isAvailable: z.boolean().default(true),
  effectiveFrom: z.string(),
  effectiveTo: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DoctorSchedule = z.infer<typeof DoctorScheduleSchema>;

// 4. Slot Schema
export const SlotSchema = HospitalRefSchema.extend({
  id: z.string(),
  doctorId: z.string(),
  scheduleId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string(),
  endTime: z.string(),
  status: z.enum(['available', 'booked', 'blocked', 'reserved']),
  appointmentId: z.string().optional(),
  currentBookings: z.number().int().nonnegative().default(0),
  maxCapacity: z.number().int().positive().default(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Slot = z.infer<typeof SlotSchema>;

// 5. Appointment Schema
export const AppointmentSchema = HospitalRefSchema.extend({
  id: z.string(),
  appointmentNumber: z.string(),
  bookingReference: z.string().optional(),
  patientId: z.string(),
  familyMemberId: z.string().optional(),
  doctorId: z.string(),
  departmentId: z.string(),
  slotId: z.string(),
  appointmentDate: z.string(),
  type: z.enum(['opd', 'teleconsult', 'followUp', 'emergency']),
  status: z.enum(['booked', 'checkedIn', 'inConsultation', 'completed', 'cancelled', 'noShow']),
  tokenNumber: z.number().int().positive().optional(),
  sequence: z.number().int().nonnegative().default(0),
  idempotencyKey: z.string().optional(),
  followUpId: z.string().optional(),
  chiefComplaint: z.string().min(2),
  paymentId: z.string().optional(),
  paymentStatus: z.enum(['pending', 'completed', 'waived']),
  bookedBy: z.enum(['patient', 'receptionist']),
  cancellationReason: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Appointment = z.infer<typeof AppointmentSchema>;

// 6. Clinical Visit Schema
export const VisitSchema = HospitalRefSchema.extend({
  id: z.string(),
  appointmentId: z.string(),
  patientId: z.string(),
  doctorId: z.string(),
  visitDate: z.string(),
  vitals: z.object({
    bloodPressure: z.string().optional(),
    heartRate: z.number().optional(),
    temperature: z.number().optional(),
    spo2: z.number().optional(),
    weightKg: z.number().optional(),
    heightCm: z.number().optional(),
    bmi: z.number().optional(),
  }),
  symptoms: z.array(z.string()),
  diagnosis: z.string(),
  clinicalNotes: z.string(),
  icd10Codes: z.array(z.string()).optional(),
  status: z.enum(['inProgress', 'completed']),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Visit = z.infer<typeof VisitSchema>;

// 7. Prescription Schema
export const PrescriptionItemSchema = z.object({
  medicineName: z.string(),
  genericName: z.string().optional(),
  dosage: z.string(),
  frequency: z.string(),
  duration: z.string(),
  instructions: z.string().optional(),
  timing: z.enum(['before_food', 'after_food', 'with_food', 'anytime']).optional(),
});

export const PrescriptionSchema = HospitalRefSchema.extend({
  id: z.string(),
  visitId: z.string(),
  appointmentId: z.string(),
  patientId: z.string(),
  doctorId: z.string(),
  issueDate: z.string(),
  medications: z.array(PrescriptionItemSchema),
  advice: z.string().optional(),
  signatureUrl: z.string().optional(),
  qrCodeVerificationHash: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Prescription = z.infer<typeof PrescriptionSchema>;

// 8. Lab Report Schema
export const LabReportSchema = HospitalRefSchema.extend({
  id: z.string(),
  visitId: z.string().optional(),
  patientId: z.string(),
  doctorId: z.string(),
  testName: z.string(),
  category: z.enum(['pathology', 'radiology', 'biochemistry', 'microbiology']),
  orderedDate: z.string(),
  sampleCollectedDate: z.string().optional(),
  resultDate: z.string().optional(),
  status: z.enum(['ordered', 'sampleCollected', 'inAnalysis', 'ready', 'cancelled']),
  reportFileUrl: z.string().optional(),
  results: z.array(z.object({
    testName: z.string(),
    value: z.string(),
    unit: z.string(),
    referenceRange: z.string(),
    isAbnormal: z.boolean().default(false),
  })).optional(),
  normalFlag: z.enum(['normal', 'abnormal', 'critical']),
  orderedBy: z.string(),
  verifiedBy: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type LabReport = z.infer<typeof LabReportSchema>;

// 9. Follow Up Schema
export const FollowUpSchema = HospitalRefSchema.extend({
  id: z.string(),
  visitId: z.string(),
  patientId: z.string(),
  doctorId: z.string(),
  dueDate: z.string(),
  status: z.enum(['scheduled', 'completed', 'overdue', 'cancelled']),
  reason: z.string(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type FollowUp = z.infer<typeof FollowUpSchema>;

// 10. Reminder Schema
export const ReminderSchema = HospitalRefSchema.extend({
  id: z.string(),
  appointmentId: z.string(),
  patientId: z.string(),
  channel: z.enum(['sms', 'whatsapp', 'email', 'push']),
  scheduledFor: z.string(),
  status: z.enum(['pending', 'sent', 'failed']),
  messageTemplate: z.string(),
  retryCount: z.number().int().nonnegative().default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Reminder = z.infer<typeof ReminderSchema>;

// 11. Waitlist Schema
export const WaitlistSchema = HospitalRefSchema.extend({
  id: z.string(),
  patientId: z.string(),
  doctorId: z.string(),
  departmentId: z.string(),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  preferredTimeSlot: z.string().optional(),
  status: z.enum(['waiting', 'notified', 'converted', 'expired', 'cancelled']),
  priorityScore: z.number().default(0),
  requestedAt: z.string(),
  notifiedAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Waitlist = z.infer<typeof WaitlistSchema>;

// 12. Family Member Schema
export const FamilyMemberSchema = HospitalRefSchema.extend({
  id: z.string(),
  primaryPatientId: z.string(),
  name: z.string().min(2),
  relationship: z.enum(['spouse', 'child', 'parent', 'sibling', 'other']),
  dateOfBirth: z.string(),
  gender: z.enum(['male', 'female', 'other']),
  phone: z.string().optional(),
  abhaNumber: z.string().optional(),
  consentGranted: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type FamilyMember = z.infer<typeof FamilyMemberSchema>;

// 13. Payment Schema
export const PaymentSchema = HospitalRefSchema.extend({
  id: z.string(),
  appointmentId: z.string(),
  patientId: z.string(),
  amount: z.number().positive(),
  currency: z.string().default('INR'),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'insurance']),
  paymentGatewayTxnId: z.string().optional(),
  status: z.enum(['pending', 'success', 'refunded', 'failed']),
  invoiceNumber: z.string(),
  paidAt: z.string().optional(),
  receivedBy: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Payment = z.infer<typeof PaymentSchema>;

// 14. Rating Schema
export const RatingSchema = HospitalRefSchema.extend({
  id: z.string(),
  appointmentId: z.string(),
  patientId: z.string(),
  doctorId: z.string(),
  score: z.number().int().min(1).max(5),
  reviewText: z.string().max(1000).optional(),
  isPublic: z.boolean().default(true),
  replyFromHospital: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Rating = z.infer<typeof RatingSchema>;

// 15. Notification Schema
export const NotificationSchema = HospitalRefSchema.extend({
  id: z.string(),
  recipientUid: z.string(),
  recipientRole: z.enum(['patient', 'doctor', 'receptionist', 'hospitalAdmin']),
  title: z.string(),
  body: z.string(),
  type: z.enum(['appointment', 'reminder', 'labReady', 'prescription', 'system']),
  readStatus: z.boolean().default(false),
  targetUrl: z.string().optional(),
  createdAt: z.string(),
});
export type Notification = z.infer<typeof NotificationSchema>;

// 16. Audit Log Schema
export const AuditLogSchema = HospitalRefSchema.extend({
  id: z.string(),
  actorUid: z.string(),
  actorEmail: z.string(),
  actorRole: z.enum(['patient', 'doctor', 'receptionist', 'hospitalAdmin', 'superAdmin']),
  action: z.enum(['CREATE', 'UPDATE', 'DELETE', 'VIEW_PHI', 'LOGIN', 'LOGOUT']),
  resourceType: z.enum([
    'department',
    'doctor',
    'doctorSchedule',
    'hospitalSettings',
    'appointment',
    'visit',
    'prescription',
    'labReport',
    'patientRecord',
  ]),
  resourceId: z.string(),
  ipAddress: z.string(),
  userAgent: z.string(),
  details: z.record(z.string(), z.any()),
  timestamp: z.string(),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;
