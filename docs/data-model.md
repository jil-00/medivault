# MediVault Firestore Data Model Specification

This document defines the multi-tenant schema architecture for MediVault.
All timestamps are stored in **UTC (ISO 8601 strings or Firestore Timestamps)** and displayed in the tenant hospital's configured timezone.

> [!IMPORTANT]
> **Strict Multi-Tenancy Requirement**:
> Every single document across all collections MUST include `hospitalId`. Every security rule and client query strictly filters by `hospitalId` to prevent cross-tenant data leakage.

---

## Entity Relationship Overview

```mermaid
erDiagram
    HOSPITAL ||--o{ DEPARTMENT : contains
    HOSPITAL ||--o{ DOCTOR : employs
    HOSPITAL ||--o{ APPOINTMENT : manages
    HOSPITAL ||--o{ VISIT : records
    HOSPITAL ||--o{ AUDIT_LOG : tracks
    DEPARTMENT ||--o{ DOCTOR : assigns
    DOCTOR ||--o{ DOCTOR_SCHEDULE : configures
    DOCTOR_SCHEDULE ||--o{ SLOT : generates
    PATIENT ||--o{ FAMILY_MEMBER : links
    PATIENT ||--o{ APPOINTMENT : books
    DOCTOR ||--o{ APPOINTMENT : attends
    SLOT ||--o| APPOINTMENT : allocates
    APPOINTMENT ||--o| VISIT : produces
    VISIT ||--o{ PRESCRIPTION : generates
    VISIT ||--o{ LAB_REPORT : orders
    VISIT ||--o| FOLLOW_UP : schedules
    APPOINTMENT ||--o| PAYMENT : bills
    APPOINTMENT ||--o| RATING : evaluates
    APPOINTMENT ||--o{ REMINDER : sends
```

---

## 1. `hospitals`
Root tenant configuration and branding profile.

- **Collection Path**: `/hospitals/{hospitalId}`
- **Document ID**: `hospitalId` (e.g., `hosp_apollo_01`)

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Unique Hospital ID |
| `name` | string | Yes | Full hospital name (e.g., "Apollo Health City") |
| `slug` | string | Yes | Unique URL slug (e.g., "apollo-city") |
| `logo` | string | No | URL to hospital logo in Firebase Storage |
| `primaryColor` | string | Yes | Hex color code (e.g., "#0f766e") |
| `secondaryColor` | string | No | Secondary brand color |
| `address` | map | Yes | `{ street, city, state, postalCode, country }` |
| `phone` | string | Yes | Hospital contact phone |
| `emergencyNumber`| string | Yes | Hospital emergency hotline (e.g., "+91 1066") |
| `timezone` | string | Yes | IANA Timezone (e.g., "Asia/Kolkata") |
| `languages` | array<string> | Yes | Supported languages `["en", "te", "hi"]` |
| `consultationFee`| number | Yes | Default base consultation fee in INR |
| `workingDays` | array<string> | Yes | `["monday", "tuesday", ...]` |
| `isActive` | boolean | Yes | Tenant active status |
| `createdAt` | string (ISO) | Yes | UTC timestamp of creation |
| `updatedAt` | string (ISO) | Yes | UTC timestamp of last update |

---

## 2. `departments`
Clinical departments and specialties within each hospital tenant.

- **Collection Path**: `/departments/{departmentId}`
- **Document ID**: UUID or slug (e.g., `dept_cardiology_01`)

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Unique Department ID |
| `hospitalId` | string | Yes | Tenant ID |
| `name` | string | Yes | Department name (e.g., "Cardiology", "Pediatrics") |
| `code` | string | Yes | Short code (e.g., "CARD", "PED") |
| `description` | string | No | Department overview |
| `headDoctorId` | string | No | Reference to `doctors.id` |
| `isActive` | boolean | Yes | Department active flag |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 3. `doctors`
Profiles of attending physicians, credentials, and consultation parameters.

- **Collection Path**: `/doctors/{doctorId}`
- **Document ID**: UUID (e.g., `doc_sharma_01`)

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Doctor profile ID |
| `hospitalId` | string | Yes | Tenant ID |
| `userId` | string | Yes | Associated Firebase Auth UID |
| `name` | string | Yes | Doctor's full name with title (e.g., "Dr. Priya Sharma") |
| `email` | string | Yes | Doctor's official contact email |
| `phone` | string | Yes | Contact phone number |
| `departmentId` | string | Yes | Reference to `departments.id` |
| `specialization` | string | Yes | Primary specialty (e.g., "Interventional Cardiology") |
| `qualifications` | array<string> | Yes | `["MBBS", "MD", "DM"]` |
| `registrationNumber` | string | Yes | State/National Medical Commission license |
| `consultationFee`| number | Yes | Specific doctor OPD consultation fee in INR |
| `availableDays` | array<string> | Yes | Days available for consultations |
| `slotDurationMinutes`| number | Yes | Consultation slot length (e.g., 15, 30) |
| `roomNumber` | string | No | OPD room or chamber number |
| `bio` | string | No | Professional summary |
| `avatarUrl` | string | No | Profile photo URL |
| `isActive` | boolean | Yes | Active status |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 4. `doctorSchedules`
Recurring doctor OPD shifts and working time definitions.

- **Collection Path**: `/doctorSchedules/{scheduleId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Schedule ID |
| `hospitalId` | string | Yes | Tenant ID |
| `doctorId` | string | Yes | Reference to `doctors.id` |
| `dayOfWeek` | number | Yes | 0 (Sunday) to 6 (Saturday) |
| `startTime` | string | Yes | Shift start time `HH:mm` (e.g., "09:00") |
| `endTime` | string | Yes | Shift end time `HH:mm` (e.g., "13:00") |
| `breakStartTime` | string | No | Break start time `HH:mm` |
| `breakEndTime` | string | No | Break end time `HH:mm` |
| `slotDurationMinutes`| number | Yes | Slot duration in minutes |
| `maxPatientsPerSlot` | number | Yes | Default capacity per slot (usually 1) |
| `isAvailable` | boolean | Yes | Schedule active flag |
| `effectiveFrom` | string (ISO) | Yes | UTC date when schedule starts |
| `effectiveTo` | string (ISO) | No | UTC date when schedule ends |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 5. `slots`
Granular appointment time slots dynamically generated or reserved.

- **Collection Path**: `/slots/{slotId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Slot ID |
| `hospitalId` | string | Yes | Tenant ID |
| `doctorId` | string | Yes | Reference to `doctors.id` |
| `scheduleId` | string | Yes | Reference to `doctorSchedules.id` |
| `date` | string | Yes | Local date `YYYY-MM-DD` |
| `startTime` | string (ISO) | Yes | UTC ISO timestamp for slot start |
| `endTime` | string (ISO) | Yes | UTC ISO timestamp for slot end |
| `status` | string | Yes | `'available'` \| `'booked'` \| `'blocked'` \| `'reserved'` |
| `appointmentId` | string | No | ID of booked appointment |
| `currentBookings`| number | Yes | Booked patient count |
| `maxCapacity` | number | Yes | Maximum allowed patient bookings |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 6. `appointments`
Outpatient bookings, queue tokens, and visit statuses.

- **Collection Path**: `/appointments/{appointmentId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Appointment ID |
| `hospitalId` | string | Yes | Tenant ID |
| `appointmentNumber` | string | Yes | Display code (e.g., "APO-2026-0842") |
| `patientId` | string | Yes | Firebase Auth UID of patient |
| `familyMemberId` | string | No | Reference to `familyMembers.id` if booked for family |
| `doctorId` | string | Yes | Reference to `doctors.id` |
| `departmentId` | string | Yes | Reference to `departments.id` |
| `slotId` | string | Yes | Reference to `slots.id` |
| `appointmentDate`| string (ISO) | Yes | Scheduled date/time in UTC ISO 8601 |
| `type` | string | Yes | `'opd'` \| `'teleconsult'` \| `'followUp'` \| `'emergency'` |
| `status` | string | Yes | `'booked'` \| `'checkedIn'` \| `'inConsultation'` \| `'completed'` \| `'cancelled'` \| `'noShow'` |
| `tokenNumber` | number | Yes | Daily sequence queue token number (e.g., 14) |
| `chiefComplaint` | string | Yes | Primary reason for visit |
| `paymentId` | string | No | Reference to `payments.id` |
| `paymentStatus` | string | Yes | `'pending'` \| `'completed'` \| `'waived'` |
| `bookedBy` | string | Yes | `'patient'` \| `'receptionist'` |
| `cancellationReason` | string | No | Reason if cancelled |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 7. `visits`
Clinical consultation encounter records and physician notes.

- **Collection Path**: `/visits/{visitId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Visit record ID |
| `hospitalId` | string | Yes | Tenant ID |
| `appointmentId` | string | Yes | Reference to `appointments.id` |
| `patientId` | string | Yes | Patient UID |
| `doctorId` | string | Yes | Attending Doctor ID |
| `visitDate` | string (ISO) | Yes | Encounter timestamp in UTC |
| `vitals` | map | Yes | `{ bloodPressure, heartRate, temperature, spo2, weightKg, heightCm, bmi }` |
| `symptoms` | array<string> | Yes | Recorded clinical symptoms |
| `diagnosis` | string | Yes | Physician's diagnosis |
| `clinicalNotes` | string | Yes | Confidential progress & SOAP notes |
| `icd10Codes` | array<string> | No | Standard ICD-10 diagnostic codes |
| `status` | string | Yes | `'inProgress'` \| `'completed'` |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 8. `prescriptions`
Medication orders, dosages, and administration instructions.

- **Collection Path**: `/prescriptions/{prescriptionId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Prescription ID |
| `hospitalId` | string | Yes | Tenant ID |
| `visitId` | string | Yes | Reference to `visits.id` |
| `appointmentId` | string | Yes | Reference to `appointments.id` |
| `patientId` | string | Yes | Patient UID |
| `doctorId` | string | Yes | Prescribing Doctor ID |
| `issueDate` | string (ISO) | Yes | UTC timestamp of issuance |
| `medications` | array<map> | Yes | `[{ medicineName, genericName, dosage, frequency, duration, instructions, timing }]` |
| `advice` | string | No | Dietary, lifestyle, or general clinical instructions |
| `signatureUrl` | string | No | Doctor digital signature artifact URL |
| `qrCodeVerificationHash` | string | Yes | Cryptographic tamper-verification hash |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 9. `labReports`
Diagnostic test orders, samples, and verified pathology/radiology results.

- **Collection Path**: `/labReports/{reportId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Lab report ID |
| `hospitalId` | string | Yes | Tenant ID |
| `visitId` | string | No | Associated visit ID |
| `patientId` | string | Yes | Patient UID |
| `doctorId` | string | Yes | Ordering Doctor ID |
| `testName` | string | Yes | e.g., "Complete Blood Count (CBC)", "Lipid Profile" |
| `category` | string | Yes | `'pathology'` \| `'radiology'` \| `'biochemistry'` \| `'microbiology'` |
| `orderedDate` | string (ISO) | Yes | UTC timestamp when ordered |
| `sampleCollectedDate`| string (ISO) | No | UTC timestamp of sample collection |
| `resultDate` | string (ISO) | No | UTC timestamp when results entered |
| `status` | string | Yes | `'ordered'` \| `'sampleCollected'` \| `'inAnalysis'` \| `'ready'` \| `'cancelled'` |
| `reportFileUrl` | string | No | PDF / DICOM file URL in Firebase Storage |
| `results` | array<map> | No | Structured test parameters `{ testName, value, unit, referenceRange, isAbnormal }` |
| `normalFlag` | string | Yes | `'normal'` \| `'abnormal'` \| `'critical'` |
| `orderedBy` | string | Yes | Ordering clinician UID |
| `verifiedBy` | string | No | Lab pathologist UID |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 10. `followUps`
Scheduled return consultations and post-encounter review tracking.

- **Collection Path**: `/followUps/{followUpId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Follow-up ID |
| `hospitalId` | string | Yes | Tenant ID |
| `visitId` | string | Yes | Originating visit ID |
| `patientId` | string | Yes | Patient UID |
| `doctorId` | string | Yes | Doctor ID |
| `dueDate` | string (ISO) | Yes | Recommended UTC follow-up date |
| `status` | string | Yes | `'scheduled'` \| `'completed'` \| `'overdue'` \| `'cancelled'` |
| `reason` | string | Yes | Clinical justification for follow-up |
| `notes` | string | No | Follow-up instructions |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 11. `reminders`
Automated patient notifications for upcoming appointments and medication adherence.

- **Collection Path**: `/reminders/{reminderId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Reminder ID |
| `hospitalId` | string | Yes | Tenant ID |
| `appointmentId` | string | Yes | Associated appointment ID |
| `patientId` | string | Yes | Recipient patient UID |
| `channel` | string | Yes | `'sms'` \| `'whatsapp'` \| `'email'` \| `'push'` |
| `scheduledFor` | string (ISO) | Yes | Scheduled dispatch UTC timestamp |
| `status` | string | Yes | `'pending'` \| `'sent'` \| `'failed'` |
| `messageTemplate`| string | Yes | Notification template ID / text |
| `retryCount` | number | Yes | Delivery retry count |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 12. `waitlist`
Patient queue for notification when booked slots become available through cancellations.

- **Collection Path**: `/waitlist/{waitlistId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Waitlist entry ID |
| `hospitalId` | string | Yes | Tenant ID |
| `patientId` | string | Yes | Patient UID |
| `doctorId` | string | Yes | Preferred Doctor ID |
| `departmentId` | string | Yes | Department ID |
| `preferredDate` | string | Yes | Date `YYYY-MM-DD` |
| `preferredTimeSlot`| string | No | Preferred window (e.g., "morning", "evening") |
| `status` | string | Yes | `'waiting'` \| `'notified'` \| `'converted'` \| `'expired'` \| `'cancelled'` |
| `priorityScore` | number | Yes | Triage/priority score (higher = earlier notification) |
| `requestedAt` | string (ISO) | Yes | UTC timestamp of request |
| `notifiedAt` | string (ISO) | No | UTC timestamp when notified of open slot |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 13. `familyMembers`
Linked dependents managed by a primary patient account.

- **Collection Path**: `/familyMembers/{memberId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Family member ID |
| `hospitalId` | string | Yes | Tenant ID |
| `primaryPatientId` | string | Yes | Primary patient account UID |
| `name` | string | Yes | Dependent's full name |
| `relationship` | string | Yes | `'spouse'` \| `'child'` \| `'parent'` \| `'sibling'` \| `'other'` |
| `dateOfBirth` | string | Yes | `YYYY-MM-DD` |
| `gender` | string | Yes | `'male'` \| `'female'` \| `'other'` |
| `phone` | string | No | Contact phone if available |
| `abhaNumber` | string | No | Optional 14-digit ABHA ID |
| `consentGranted`| boolean | Yes | Explicit DPDP Act 2023 proxy consent flag |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 14. `payments`
Invoices, billing receipts, and transaction status for hospital services.

- **Collection Path**: `/payments/{paymentId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Payment ID |
| `hospitalId` | string | Yes | Tenant ID |
| `appointmentId` | string | Yes | Associated appointment ID |
| `patientId` | string | Yes | Billed patient UID |
| `amount` | number | Yes | Total billed amount in INR |
| `currency` | string | Yes | Currency code (default: "INR") |
| `paymentMethod` | string | Yes | `'cash'` \| `'upi'` \| `'card'` \| `'insurance'` |
| `paymentGatewayTxnId`| string | No | Payment gateway transaction reference |
| `status` | string | Yes | `'pending'` \| `'success'` \| `'refunded'` \| `'failed'` |
| `invoiceNumber` | string | Yes | Hospital invoice code (e.g., "INV-2026-0042") |
| `paidAt` | string (ISO) | No | UTC timestamp of payment completion |
| `receivedBy` | string | Yes | Receptionist UID or "system_online" |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 15. `ratings`
Patient feedback and ratings for doctor consultations and hospital experience.

- **Collection Path**: `/ratings/{ratingId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Rating ID |
| `hospitalId` | string | Yes | Tenant ID |
| `appointmentId` | string | Yes | Verified appointment ID |
| `patientId` | string | Yes | Submitting patient UID |
| `doctorId` | string | Yes | Doctor rated |
| `score` | number | Yes | Integer rating from 1 to 5 |
| `reviewText` | string | No | Optional written review (sanitized of PHI) |
| `isPublic` | boolean | Yes | Published on doctor profile flag |
| `replyFromHospital`| string | No | Official tenant response |
| `createdAt` | string (ISO) | Yes | UTC timestamp |
| `updatedAt` | string (ISO) | Yes | UTC timestamp |

---

## 16. `notifications`
In-app and system alerts for patients and hospital personnel.

- **Collection Path**: `/notifications/{notificationId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Notification ID |
| `hospitalId` | string | Yes | Tenant ID |
| `recipientUid` | string | Yes | Recipient user UID |
| `recipientRole`| string | Yes | `'patient'` \| `'doctor'` \| `'receptionist'` \| `'hospitalAdmin'` |
| `title` | string | Yes | Alert headline |
| `body` | string | Yes | Notification text |
| `type` | string | Yes | `'appointment'` \| `'reminder'` \| `'labReady'` \| `'prescription'` \| `'system'` |
| `readStatus` | boolean | Yes | Read flag |
| `targetUrl` | string | No | In-app link target |
| `createdAt` | string (ISO) | Yes | UTC timestamp |

---

## 17. `auditLogs`
Immutable server-side audit logs for HIPAA and DPDP Act 2023 compliance.

> [!CAUTION]
> **Client Access Restricted**:
> Clients are **strictly forbidden** from creating, modifying, or deleting audit logs. All audit records are written exclusively by Cloud Functions / Firebase Admin SDK. Only `hospitalAdmin` and `superAdmin` can view audit logs.

- **Collection Path**: `/auditLogs/{logId}`

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Unique log entry ID |
| `hospitalId` | string | Yes | Tenant ID |
| `actorUid` | string | Yes | Firebase Auth UID of actor |
| `actorEmail` | string | Yes | Email or identifier of actor |
| `actorRole` | string | Yes | Role (`patient`, `doctor`, `receptionist`, `hospitalAdmin`, `superAdmin`) |
| `action` | string | Yes | Action type: `'CREATE'` \| `'UPDATE'` \| `'DELETE'` \| `'VIEW_PHI'` \| `'LOGIN'` \| `'LOGOUT'` |
| `resourceType` | string | Yes | Target resource: `'appointment'` \| `'visit'` \| `'prescription'` \| `'labReport'` \| `'patientRecord'` |
| `resourceId` | string | Yes | ID of targeted document |
| `ipAddress` | string | Yes | Client IP address recorded on server |
| `userAgent` | string | Yes | Client user agent |
| `details` | map | Yes | Structured metadata (omitting raw PHI) |
| `timestamp` | string (ISO) | Yes | UTC timestamp of event |

---

## Firestore Compound Indexes

The following indexes are required for multi-tenant query performance:

```json
{
  "indexes": [
    {
      "collectionGroup": "appointments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "hospitalId", "order": "ASCENDING" },
        { "fieldPath": "doctorId", "order": "ASCENDING" },
        { "fieldPath": "appointmentDate", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "appointments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "hospitalId", "order": "ASCENDING" },
        { "fieldPath": "patientId", "order": "ASCENDING" },
        { "fieldPath": "appointmentDate", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "slots",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "hospitalId", "order": "ASCENDING" },
        { "fieldPath": "doctorId", "order": "ASCENDING" },
        { "fieldPath": "date", "order": "ASCENDING" },
        { "fieldPath": "startTime", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "visits",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "hospitalId", "order": "ASCENDING" },
        { "fieldPath": "patientId", "order": "ASCENDING" },
        { "fieldPath": "visitDate", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "labReports",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "hospitalId", "order": "ASCENDING" },
        { "fieldPath": "patientId", "order": "ASCENDING" },
        { "fieldPath": "orderedDate", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "auditLogs",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "hospitalId", "order": "ASCENDING" },
        { "fieldPath": "timestamp", "order": "DESCENDING" }
      ]
    }
  ]
}
```
