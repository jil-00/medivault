import { z } from 'zod';

/**
 * ABHA (Ayushman Bharat Health Account) format validator:
 * 14 digits, optional hyphens e.g. "12-3456-7890-1234" or "12345678901234"
 */
export const AbhaNumberSchema = z
  .string()
  .optional()
  .refine(
    (val) => {
      if (!val || val.trim() === '') return true;
      const cleaned = val.replace(/-/g, '');
      return /^\d{14}$/.test(cleaned);
    },
    { message: 'ABHA number must be exactly 14 digits (e.g. 12-3456-7890-1234)' }
  );

/**
 * Phone number in international E.164 format (+91...) or standard 10 digits
 */
export const PhoneNumberSchema = z
  .string()
  .min(10, 'Phone number must be at least 10 digits')
  .regex(
    /^(\+91[\s-]?)?[6789]\d{9}$/,
    'Please enter a valid Indian mobile number (e.g. +91 9876543210 or 9876543210)'
  );

/**
 * Patient Registration Schema including DPDP Act 2023 Consent
 */
export const PatientRegistrationSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format')
    .refine(
      (val) => {
        const date = new Date(val);
        return !isNaN(date.getTime()) && date <= new Date();
      },
      { message: 'Date of birth cannot be in the future' }
    ),
  gender: z.enum(['male', 'female', 'other'], {
    errorMap: () => ({ message: 'Please select a gender' }),
  }),
  phone: PhoneNumberSchema,
  email: z.string().email('Valid email address is required').optional().or(z.literal('')),
  abhaNumber: AbhaNumberSchema,
  dpdpConsentAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'You must consent to the DPDP Act 2023 data processing terms to register',
    }),
  }),
});

/**
 * Staff Sign-in Schema with Email, Password, and TOTP 2FA code
 */
export const StaffLoginSchema = z.object({
  email: z.string().email('Please enter a valid hospital staff email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  totpCode: z
    .string()
    .length(6, 'TOTP code must be 6 digits')
    .regex(/^\d{6}$/, 'TOTP code must contain only numbers')
    .optional()
    .or(z.literal('')),
});

/**
 * Patient Phone OTP Schema
 */
export const PhoneOtpSchema = z.object({
  phone: PhoneNumberSchema,
  otp: z
    .string()
    .length(6, 'One-time passcode must be 6 digits')
    .regex(/^\d{6}$/, 'OTP must be digits only'),
});

export type PatientRegistrationInput = z.infer<typeof PatientRegistrationSchema>;
export type StaffLoginInput = z.infer<typeof StaffLoginSchema>;
export type PhoneOtpInput = z.infer<typeof PhoneOtpSchema>;
