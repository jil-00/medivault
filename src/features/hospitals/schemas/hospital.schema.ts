import { z } from 'zod';

export const WorkingDaySchema = z.object({
  day: z.enum([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ]),
  openTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)'),
  closeTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)'),
  isClosed: z.boolean(),
});

export const ConsultationFeeDefaultsSchema = z.object({
  general: z.number().nonnegative(),
  specialist: z.number().nonnegative(),
  followUp: z.number().nonnegative(),
  currency: z.string().min(1).max(5),
});

export const HospitalAddressSchema = z.object({
  street: z.string().min(1, 'Street is required'),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  zip: z.string().min(1, 'ZIP code is required'),
  country: z.string().min(1, 'Country is required'),
});

export const CancellationPolicySchema = z.object({
  cutoffHours: z.number().int().nonnegative().default(2), // e.g. "no cancelling within 2 hours"
  refundPercentage: z.number().min(0).max(100).default(100),
  allowSelfCancellation: z.boolean().default(true),
  notes: z.string().optional(),
});

export const ReminderSettingsSchema = z.object({
  channels: z.array(z.enum(['sms', 'whatsapp', 'email', 'push'])).default(['sms', 'whatsapp']),
  leadTimeHours: z.array(z.number()).default([24, 2]),
  enabled: z.boolean().default(true),
});

export const HospitalSchema = z.object({
  id: z.string().min(1, 'Hospital ID is required'),
  name: z.string().min(2, 'Hospital name must be at least 2 characters'),
  slug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  logo: z.string().min(1, 'Logo URL or SVG is required'),
  primaryColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Invalid hex color code'),
  secondaryColor: z.string().optional(),
  address: HospitalAddressSchema,
  phone: z.string().min(5, 'Valid phone number is required'),
  emergencyNumber: z.string().min(3, 'Emergency number is required'),
  timezone: z.string().min(1, 'Timezone is required'),
  languages: z.array(z.string()).min(1, 'At least one language must be supported'),
  consultationFeeDefaults: ConsultationFeeDefaultsSchema,
  workingDays: z.array(WorkingDaySchema).min(1, 'At least one working day must be configured'),
  cancellationPolicy: CancellationPolicySchema.optional(),
  reminderSettings: ReminderSettingsSchema.optional(),
  createdAt: z.string().datetime({ message: 'Must be ISO 8601 UTC timestamp' }),
  updatedAt: z.string().datetime({ message: 'Must be ISO 8601 UTC timestamp' }),
});

export type Hospital = z.infer<typeof HospitalSchema>;
export type WorkingDay = z.infer<typeof WorkingDaySchema>;
export type ConsultationFeeDefaults = z.infer<typeof ConsultationFeeDefaultsSchema>;
export type HospitalAddress = z.infer<typeof HospitalAddressSchema>;
export type CancellationPolicy = z.infer<typeof CancellationPolicySchema>;
export type ReminderSettings = z.infer<typeof ReminderSettingsSchema>;
