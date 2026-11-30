# MediVault: A Multi-Tenant Hospital Appointment and Health-Records Platform

> **Before submission:** add the project-submission date and the examiner signatures. Student names and roll numbers are filled in. Content below is written from the working codebase; figures/screenshots marked `[paste …]` are the only visual placeholders.

**A Project Report Submitted in partial fulfillment of the requirements for the award of the degree of**

**Bachelor of Technology in Computer Science and Engineering**

**By**

**R. Jithin Kumar** — 2310030418

**V. Venu Sai** — 2310030434

**Sai Krishna Reddy** — 2310030291

**Sri Harshitha** — 2310030059

**Department of Computer Science and Engineering**
**K L Deemed to be University**
Aziznagar, Moinabad, Hyderabad – 500 075
December 2025

## BONAFIDE CERTIFICATE

This is to certify that the project titled **MediVault: A Multi-Tenant Hospital Appointment and Health-Records Platform** is a bonafide record of the work done by R. Jithin Kumar (2310030418), V. Venu Sai (2310030434), Sai Krishna Reddy (2310030291) and Sri Harshitha (2310030059) in partial fulfillment of the requirements for the award of Bachelor of Technology in Computer Science and Engineering of the K L Deemed to be University, Aziznagar, Moinabad, Hyderabad – 500 075, during the year 2025–2026.

Dr. Vijay Kumar Damera — Project Supervisor
Dr. Arpita Gupta — Head of the Department

Project Submitted on: ____________
Internal Examiner: ____________
External Examiner: ____________

## ABSTRACT

Outpatient (OPD) appointment booking in Indian hospitals still depends on telephone calls, paper tokens and walk-in queues. Patients cannot tell whether a doctor is consulting today or which slot is actually free; reception desks book the same slot twice; and the outcome of a consultation — diagnosis, medication and advice — stays on paper, so the patient never sees it. A generic booking application cannot fix this, because a hospital is not a single business: it is a tenant whose patient data must remain completely invisible to every other hospital on the same platform.

MediVault is a multi-tenant hospital appointment and health-records platform that addresses this gap. Every hospital is an isolated tenant with its own slug-scoped workspace, branding, departments, doctors, weekly schedules, slots and patients. A UTC-correct slot engine expands weekly shifts (09:00–17:00 with a 13:00–14:00 break) into 30 days of 15- or 20-minute appointments, storing 09:00 IST as 03:30Z so the same slot means the same instant everywhere. Booking is a single Firestore transaction behind a Firebase callable, with capacity checks and an idempotency key, so a double tap cannot create two appointments. Doctors receive a live OPD queue, record vitals, diagnosis and medications, and the saved visit and prescription appear immediately in the patient's health-records page.

Around that core loop the platform adds the operational work an OPD actually needs: a counter check-in desk and walk-in registration, patient document upload with time-boxed sharing links, lab-report ordering and attachment, prescription PDFs carrying a QR verification hash, vitals and BMI capture, counter payment recording with receipt numbers, visit ratings, a hospital analytics view, a CSV doctor importer, a cross-tenant super-admin console, and an installable PWA shell that caches only the interface and never patient data.

The system is implemented with React 19 and TypeScript on the client and Firebase Auth, Firestore, Cloud Functions (Node, `asia-south1`) and Storage on the server. Tenant isolation and role permissions are enforced in Firestore and Storage security rules — not only in the interface — with roles `superAdmin`, `hospitalAdmin`, `doctor`, `receptionist` and `patient`. Audit logs are server-write-only. The interface is available in English, Telugu and Hindi. The implementation was validated against the Firebase Emulator Suite with 79 automated unit tests in 10 files, a 28-check Firestore rules suite (including two-hospital profile and record isolation), a 17-check end-to-end booking test against the real callable, static type checking, linting, a production build that emits the service worker, and manual browser verification of the patient, doctor, receptionist and administrator journeys.

**Keywords:** multi-tenancy, hospital management, OPD scheduling, electronic health records, role-based access control, Firebase, React, TypeScript, timezone correctness, DPDP Act 2023.

## ACKNOWLEDGEMENT

We would like to thank the following people for their support and guidance, without whom the completion of this project would not have been possible.

- **Dr. Vijay Kumar Damera**, our project guide, for his continuous direction and review of every milestone.
- **Dr. Arpita Gupta**, Head of the Department, Department of CSE, for her support and encouragement.
- **Mrs. Sreelakshmi** and **Dr. Vijay Kumar Damera**, our internal reviewers, for their insight and advice during the review sessions.
- Our parents and friends, for their constant support.

## TABLE OF CONTENTS

| Section | Page |
|---|---|
| Abstract | ii |
| Acknowledgement | iii |
| Table of Contents | iv |
| List of Tables | vi |
| List of Figures | vii |
| 1 Introduction | 1 |
| 1.1 Background of the Project | 1 |
| 1.2 Problem Statement | 1 |
| 1.3 Objectives | 2 |
| 1.4 Scope of the Project | 2 |
| 2 Literature Review | 3 |
| 2.1 State of the Art | 3 |
| 2.2 System Architecture (Fixed Image) | 3 |
| 2.3 Comparison of Existing Systems (Table Usage) | 4 |
| 2.4 Overview of Related Works | 5 |
| 2.5 Advantages and Limitations of Existing Systems | 5 |
| 3 Proposed System | 7 |
| 3.1 System Requirements | 7 |
| 3.1.1 Software Requirements | 7 |
| 3.1.2 Hardware Requirements | 7 |
| 3.2 Solution Steps | 7 |
| 4 Implementation | 8 |
| 4.1 Tools and Technologies Used | 8 |
| 4.2 Modules and Their Descriptions | 8 |
| 4.3 Flow of the System | 9 |
| 5 Results and Analysis | 10 |
| 5.1 Screenshots | 10 |
| 5.2 Validation and Analysis | 10 |
| 6 Conclusion and Recommendations | 11 |
| 6.1 Summary of the Project | 11 |
| 6.2 Contributions and Achievements | 11 |
| References | 12 |
| Appendices | 13 |
| A Source Code | 14 |
| B Screen Shots | 16 |
| C Data Sets Used in the Project | 17 |

*Page numbers are to be updated after final formatting in Word/LaTeX.*

## LIST OF TABLES

| Table | Title | Page |
|---|---|---|
| 2.1 | Comparison of existing appointment and records systems | 4 |
| 3.1 | Functional requirements | 7 |
| 3.2 | Software requirements | 7 |
| 3.3 | Hardware requirements | 7 |
| 4.1 | Technology stack and justification | 8 |
| 4.2 | Firestore collections and purpose | 9 |
| 4.3 | Roles and permissions | 9 |
| 5.1 | Automated test results | 10 |

## LIST OF FIGURES

| Figure | Title | Page |
|---|---|---|
| 2.1 | MediVault three-tier architecture | 3 |
| 4.1 | Appointment booking flow | 9 |
| 4.2 | Consultation and records flow | 9 |
| 5.1 | Tenant hospital directory and login | 10 |
| 5.2 | OPD booking with guaranteed slots | 10 |
| 5.3 | Doctor OPD queue and consultation desk | 10 |
| 5.4 | Patient health records after consultation | 10 |
| B.1 | OPD schedule page | 16 |

## Chapter 1 — Introduction

### 1.1 Background of the Project

India's outpatient departments handle the majority of first-contact care, yet much of that flow is still coordinated on paper. A patient who needs a cardiologist either calls the hospital, arrives early and queues for a token, or uses a third-party aggregator that lists the hospital but does not own its data. None of these routes guarantees a slot. Meanwhile the consultation itself produces clinical information — vitals, diagnosis, medicines, advice — that usually stops at the hospital's file room rather than reaching the patient's hands.

Digital public infrastructure such as the Ayushman Bharat Digital Mission has made the case for interoperable health records clear, and the Digital Personal Data Protection Act, 2023 sets expectations for consent and data minimisation. A hospital-facing product therefore has to be built on three ideas from day one: the hospital owns its data, the patient can see their own record, and nobody else can read either.

MediVault is a web platform that implements exactly this loop for a single hospital tenant and scales to many without mixing them. It is a Software-as-a-Service product in which a hospital is a *tenant*: a slug such as `apollo-city` selects the workspace, branding and data boundary. Within a tenant, a patient signs in with a mobile number, chooses a department, doctor and guaranteed 15-minute slot, and books. The doctor sees the booking in an OPD queue, completes a structured consultation, and the resulting visit and prescription are stored as clinical documents that the patient can open immediately.

### 1.2 Problem Statement

1. **No guaranteed slot.** Patients cannot know whether a doctor is consulting, what the next free time is, or whether a promised slot still exists when they arrive.
2. **Double booking.** Reception and patients book against the same slot independently; without a database transaction, both succeed and the clinic overbooks.
3. **Records do not reach the patient.** Diagnosis, medication and advice remain on paper, so follow-up depends on memory.
4. **Tenant leakage.** In a shared hospital SaaS, a UI-level check is not proof that Hospital A cannot read Hospital B's appointments, visits or prescriptions.
5. **Time-zone errors.** Storing "9 AM" as `09:00Z` means 2:30 PM in India; every schedule, reminder and slot becomes wrong.
6. **Language barrier.** Front-desk and patient interfaces in Telangana need at least English, Telugu and Hindi.

### 1.3 Objectives

**Primary objectives**

1. Provide hospital-isolated patient registration and OPD appointment booking with conflict-free, guaranteed slots.
2. Give doctors a queue-driven consultation workspace that writes a clinical visit and a structured prescription.
3. Reflect the doctor's result to the patient immediately in a read-only health-records view.
4. Enforce tenant isolation and role permissions inside the database security rules, not only in React.

**Secondary objectives**

5. Keep all schedule and slot arithmetic UTC-correct using an explicit hospital timezone (`Asia/Kolkata`).
6. Provide an administration surface for staff, hospital settings and an immutable audit trail.
7. Deliver the interface in English, Telugu and Hindi through i18next.
8. Make the entire system developable and testable offline with the Firebase Emulator Suite.

### 1.4 Scope of the Project

**Inside scope (implemented):** hospital directory and slug-scoped tenant workspace with branding; patient demo sign-in and staff sign-in with role claims; department and doctor directory; weekly schedules with breaks; 30-day UTC slot generation; transactional booking with idempotency and appointment numbers; patient "My appointments"; doctor OPD queue; consultation with vitals, diagnosis, notes, medications and advice saved as a batch; health records for patient, doctor and hospital admin; doctor schedule page; admin staff, settings and audit-log pages; English/Telugu/Hindi UI; content-security headers.

**Outside scope (roadmap):** live SMS OTP and TOTP 2FA (demo identities are used in emulator mode), online payments and invoices, automated reminders, waitlist automation, lab-report UI, analytics dashboard, PWA/offline mode, production deployment and hospital pilot.

## Chapter 2 — Literature Review

### 2.1 State of the Art

Hospital information systems evolved from billing-centric HMIS products into integrated electronic health record (EHR) suites. The dominant architectural pattern is a multi-tenant SaaS deployment in which a shared application serves many organisations while a tenant identifier partitions every record. Published guidance and vendor architectures converge on three requirements: (i) tenant identity must be carried in the authentication token, (ii) authorisation must be evaluated at the data layer, and (iii) clinical data must have an audit trail.

Standards shape the security envelope. The HIPAA Security Rule defines administrative, physical and technical safeguards for protected health information; ISO 27799 gives health-specific information-security controls; and in India the Digital Personal Data Protection Act, 2023 adds consent, purpose limitation and breach-reporting duties. Access control in practice follows role-based access control (RBAC), with additional attribute checks: the same doctor role must see only its own hospital's patients.

Two engineering details separate a prototype from a usable scheduler. The first is **slot integrity**: availability must be derived from a versioned schedule and consumed inside a transaction, otherwise concurrent bookings collide. The second is **time correctness**: schedules are authored in hospital-local wall-clock time, while databases store instants, so conversion must be explicit and testable.

Modern tooling supports both. Serverless platforms such as Firebase provide authentication with custom claims, a document database with declarative security rules, and atomic transactions; React with TypeScript provides a component model that keeps the five role-specific workspaces in one codebase.

### 2.2 System Architecture (Fixed Image)

`[paste exported architecture diagram here — Figure 2.1]`

**Figure 2.1:** MediVault three-tier architecture.

The system has three tiers.

- **Presentation tier (browser):** a React 19 single-page application built with Vite. React Router maps `/h/:hospitalSlug/...` to a tenant workspace; TanStack Query caches server reads; i18next resolves the active language; Tailwind CSS provides the responsive clinical interface used on desktop and mobile.
- **Application tier (serverless):** Firebase Cloud Functions (Node.js, region `asia-south1`) implement `setUserClaims`, `recordAuditLog`, `generateDoctorSlots`, `bookAppointment`, `rescheduleAppointment` and `cancelAppointment`. Validation is performed with Zod schemas before any write; audit events are written with the Admin SDK.
- **Data tier:** Firebase Authentication issues identities and custom claims (`role`, `hospitalId`, `doctorId`); Cloud Firestore stores 21 collections; Cloud Storage holds patient documents under `records/{hospitalId}/{patientId}/`. Firestore security rules implement the authorisation matrix described in section 4.2.

```text
React 19 SPA (Vite, TS, Tailwind, i18next)
        │  Firebase SDK / httpsCallable
        ▼
Firebase Auth (claims) ── Cloud Functions (asia-south1, Zod)
        │                        │  Admin SDK
        ▼                        ▼
   Cloud Firestore  ◄──── security rules (tenant + role)
        │
   Cloud Storage (records, images)
```

During development all four services run locally in the Firebase Emulator Suite (Auth 9099, Firestore 8080, Functions 5001, Storage 9199), which allows deterministic tests without touching production data.

### 2.3 Comparison of Existing Systems (Table Usage)

**Table 2.1:** Comparison of existing appointment and records systems.

| Capability | Hospital HMIS | Booking aggregator | Calendar-based DIY | **MediVault** |
|---|---|---|---|---|
| Patient self-booking | Rarely patient-facing | Yes | Yes | Yes |
| Hospital owns the data | Yes | No (platform-owned) | Partial | Yes |
| Tenant isolation in DB rules | Varies | N/A | No | Yes (rules) |
| Guaranteed conflict-free slot | Yes | No | No | Yes (transaction) |
| Doctor OPD queue | Yes | No | No | Yes |
| Prescription reflected to patient | Portal, often delayed | No | No | Immediate |
| Offline dev/test environment | No | No | No | Yes (emulators) |
| Indian-language UI | Rare | Partial | No | English/Telugu/Hindi |

The comparison shows the gap MediVault targets: consumer aggregators own the booking relationship but not the clinical record, while hospital systems own the record but rarely give the patient a guaranteed, self-service slot with an immediate result.

### 2.4 Overview of Related Works

Commercial HMIS platforms (for example, large ERP-style hospital suites) provide registration, billing and pharmacy but are configured per installation and are heavy for a single OPD department. Appointment aggregators solve discovery and convenience, yet the appointment lives in the aggregator's database, the hospital receives it as a message, and the clinical outcome never returns to the patient. Generic scheduling tools built on calendar APIs (Google Calendar, Calendly) handle availability well but have no notion of a patient, a doctor, a prescription or a tenant.

Academic work on cloud trust and multi-tenant isolation establishes the principle that authorisation must be evaluated where the data lives. Firebase's own multi-tenant patterns and security-rule language implement that principle, and the Digital Personal Data Protection Act, 2023 supplies the legal expectations for consent and minimisation. MediVault combines these strands in one small, testable system: tenant-scoped identities, rule-enforced isolation, a transactional slot engine, and a clinical record that closes the loop back to the patient.

### 2.5 Advantages and Limitations of Existing Systems

**Advantages of existing systems**

- Mature HMIS products cover billing, pharmacy, insurance and reporting far beyond OPD booking.
- Aggregators offer large doctor networks and polished consumer booking flows.
- Calendar tools are cheap and integrate with staff calendars immediately.

**Limitations that motivated this project**

- Aggregators keep the patient relationship and do not surface the prescription back to the patient.
- HMIS deployments are expensive, installation-bound and rarely expose a patient self-service slot guarantee.
- Calendar tools cannot enforce clinical roles, tenant isolation or audit requirements.
- All of them store time as a single instant without an explicit hospital timezone contract, which produces the classic "9 AM is 2:30 PM" defect in Indian deployments.

## Chapter 3 — Proposed System

### 3.1 System Requirements

**Table 3.1:** Functional requirements.

| ID | Requirement |
|---|---|
| FR1 | The system shall list hospitals and open a tenant workspace from its slug. |
| FR2 | A patient shall sign in and be associated with one hospital identity while keeping a separate platform identity. |
| FR3 | A patient shall browse departments and doctors of the active hospital only. |
| FR4 | The system shall generate slots from weekly schedules in the hospital timezone and store them as UTC instants. |
| FR5 | A patient shall book an available slot; concurrent attempts on the same slot shall result in exactly one appointment. |
| FR6 | A doctor shall see the day's queue and upcoming appointments for their own hospital and doctor ID. |
| FR7 | A doctor shall record vitals, diagnosis, notes, medications and advice, and save them as a visit plus prescription. |
| FR8 | A patient shall view their own visits and prescriptions, and no other patient's. |
| FR9 | A hospital administrator shall manage staff, settings and read audit logs. |
| FR10 | The interface shall be available in English, Telugu and Hindi. |

Non-functional requirements: tenant isolation enforced in rules; role-based least privilege; UTC-correct scheduling; responsive layout from 360 px; p95 slot query under one second in the emulator; audit events written only by the server; all inputs validated with Zod on both sides.

#### 3.1.1 Software Requirements

**Table 3.2:** Software requirements.

| Component | Requirement |
|---|---|
| Operating system | Windows 10/11, macOS or Linux |
| Runtime | Node.js 20 LTS or later |
| Package manager | npm 10+ |
| Frontend | React 19, TypeScript 5.7, Vite 6, Tailwind CSS 3, React Router 7, TanStack Query 5, i18next 23 |
| Backend | Firebase CLI 15, Cloud Functions for Firebase v2 (Node 20), Firestore, Firebase Auth, Storage |
| Validation | Zod 3 |
| Testing | Vitest 2, Testing Library, `@firebase/rules-unit-testing`, Playwright |
| Emulators | Firebase Emulator Suite (requires Java 21 for the Firestore emulator) |
| Browser | Chrome, Edge or Firefox (latest) |
| Editor | Visual Studio Code |

#### 3.1.2 Hardware Requirements

**Table 3.3:** Hardware requirements.

| Component | Minimum | Recommended |
|---|---|---|
| Processor | Intel i3 8th gen / Ryzen 3 | Intel i5 / Ryzen 5 or better |
| RAM | 8 GB | 16 GB (emulators + Vite + browser) |
| Storage | 10 GB free | 20 GB SSD |
| Network | 2 Mbps | 10 Mbps |
| Display | 1366 × 768 | 1920 × 1080 |

### 3.2 Solution Steps

1. **Tenant foundation.** Define the hospital as the tenant root, seed two demo hospitals with slugs, and mount tenant context for every route under `/h/:hospitalSlug`.
2. **Identity and roles.** Create Firebase Auth accounts with custom claims (`role`, `hospitalId`, `doctorId`) and enforce them in `ProtectedRoute` and in Firestore rules.
3. **Clinical catalogue.** Seed departments, doctors and weekly schedules (shift, break, slot duration).
4. **Slot engine.** Convert local wall-clock shifts to UTC instants and generate 30 days of slots through the `generateDoctorSlots` callable in 400-write chunks.
5. **Booking engine.** Implement `bookAppointment` as a Firestore transaction that verifies slot status, marks the slot booked, increments sequence and writes the appointment with an appointment number and idempotency key.
6. **Patient portal.** Department → doctor → date → slot → details wizard, confirmation with appointment number, and "My appointments".
7. **Doctor workspace.** Queue grouped by day, consultation form, and a batched save of visit, prescription and appointment completion.
8. **Records and administration.** Role-aware health-records page, OPD schedule page, staff/settings/audit pages, trilingual UI and security headers.

#### 3.2.1 Tenant Resolution

The URL segment `:hospitalSlug` is resolved by `HospitalProvider` against the `hospitals` collection. The resolved hospital supplies branding, timezone, emergency number and the `hospitalId` used by every query. A patient may therefore hold a separate profile at two hospitals without either workspace querying the other's collections: profiles are keyed `patients/{hospitalId}__{uid}` while clinical documents keep the shared auth uid. A patient's claim `hospitalId` is only their home hospital and does not pin them to it — the tenant guard lets the patient role open any hospital workspace, and rules allow a patient to read their own records in every tenant while staff stay bound to their own. The slug is the only public identifier; staff documents always carry their `hospitalId`, which rules compare against the token claim.

## Chapter 4 — Implementation

### 4.1 Tools and Technologies Used

**Table 4.1:** Technology stack and justification.

| Technology | Version | Role in the project | Why chosen |
|---|---|---|---|
| React | 19 | Component-based UI for five role workspaces | Mature ecosystem, hooks, concurrent rendering |
| TypeScript | 5.7 | Static typing across client and functions | Catches model drift at compile time |
| Vite | 6 | Dev server and production bundling | Instant HMR, small config |
| Tailwind CSS | 3.4 | Utility-first responsive styling | Consistent clinical UI without a heavy design system |
| React Router | 7 | Tenant-scoped routing and guards | Nested routes map naturally to `/h/:slug` |
| TanStack Query | 5 | Server-state caching and refetching | Removes ad-hoc loading state |
| i18next / react-i18next | 23 / 15 | English, Telugu, Hindi resources | Standard i18n with lazy namespaces |
| Zod | 3.24 | Request and form validation | Shared schemas for client and callables |
| Firebase Auth | 11 | Identity and custom claims | Managed auth with tokens usable in rules |
| Cloud Firestore | 11 | Document database for 21 collections | Transactions, realtime, rules |
| Cloud Functions | v2 | Six callables (claims, audit, slots, booking, reschedule, cancel) | Server-side validation and atomic operations |
| Firebase Emulator Suite | 15 | Local Auth/Firestore/Functions/Storage | Offline, deterministic development and tests |
| Vitest + Testing Library | 2 / 16 | Unit and component tests | Fast, Vite-native |
| Playwright | 1.49 | Browser test harness | End-to-end capability |
| ESLint | 9 | Static analysis | Zero-warning policy in CI |

#### 4.1.1 Architecture Layers

The client is organised by feature (`features/auth`, `features/appointments`, `features/doctor`, `features/records`, `features/admin`), each with `pages`, `services` and `types`. Services are the only place that import the Firebase SDK, so UI components never talk to Firestore directly. Contexts (`AuthContext`, `HospitalContext`) hold the two cross-cutting concerns: identity and tenant. On the server, `functions/src/index.ts` holds the six callables, with Zod schemas at the boundary and the Admin SDK for privileged writes.

### 4.2 Modules and Their Descriptions

- **M1 — Tenant and branding.** Hospital directory, slug resolution, logo, emergency notice, timezone and cancellation policy. All routes under `/h/:slug` mount `HospitalProvider`.
- **M2 — Authentication and RBAC.** Patient sign-in, staff sign-in, custom claims, protected routes, demo persona persistence, and clearing of demo state when a real session starts.
- **M3 — Catalogue and schedules.** Departments, doctors, weekly `doctorSchedules` with break windows, and the OPD schedule page that shows weekly hours plus seven-day availability.
- **M4 — Slot engine.** `zonedTimeToUtcIso` converts `09:00` in `Asia/Kolkata` to `03:30Z`; `generateDoctorSlots` expands each schedule day into slots, skips breaks, and commits in chunks of 400 writes.
- **M5 — Booking engine.** `bookAppointment` runs a transaction: read slot, verify `available`, mark `booked`, compute sequence, write appointment (`APO-YYYYMMDD-NNN`), return the reference. Idempotency keys prevent duplicate submissions.
- **M6 — Patient portal.** Four-step booking wizard (department, doctor, date/slot, patient details), active-booking limit, confirmation screen, appointment list, a profile page keyed on the auth uid (blood group, address, emergency contact, allergies, ABHA number), bills and visit feedback.
- **M7 — Doctor workspace.** Profile resolution from claims, queue grouped into today/upcoming/completed with patient names resolved from `patients/{hospitalId}__{uid}`, consultation form (vitals with height/weight/BMI, diagnosis, clinical notes, medication rows, advice), a batched save, and lab-test ordering.
- **M8 — Records and audit.** Visits, prescriptions, lab reports and uploaded documents readable by the patient, the attending doctor and the hospital admin; receptionists are denied clinical collections; audit logs are server-write-only. Prescription PDFs embed a QR code carrying a verification hash.
- **M9 — Internationalisation and UX.** English, Telugu and Hindi resources, language switcher, accessible labels, responsive layout, emergency notice, and security headers.
- **M10 — Reception.** `/check-in` lists today's booked patients, marks arrival and issues a queue token; `/walk-in` registers a patient at the counter and books the next open slot through the same callable, with live availability.
- **M11 — Documents and sharing.** Patients upload PDFs/images to their own Storage prefix (`records/{hospitalId}/{patientId}/`); a share creates a capability token (`shareTokens/{token}`) with a numeric expiry, and the public `/share/:token` page resolves exactly one document without listing anything.
- **M12 — Billing.** Counter payment capture against open invoices with method (cash, UPI, card, insurance), `MV-<HOSP>-<YYYYMMDD>-<seq>` receipt numbers, appointment `paymentStatus` completion, and a patient-facing bill history. Online gateway capture is not integrated.
- **M13 — Analytics, ratings and super admin.** Hospital dashboard for appointment volume, completion rate, seven-day revenue, status mix and doctor load; one rating per completed visit; a `/super-admin` console listing every tenant with aggregate counts.
- **M14 — Import and PWA.** `/import` validates a doctor CSV (headers, email, phone, department, fee, duplicate detection) and imports valid rows with per-row error reporting; `vite-plugin-pwa` precaches the app shell only, registered in production builds alone.

**Table 4.2:** Firestore collections and purpose.

| Collection | Purpose | Notable fields |
|---|---|---|
| `hospitals` | Tenant root and branding | `slug`, `timezone`, `cancellationPolicy` |
| `departments` | Specialty catalogue | `name`, `code`, `hospitalId` |
| `doctors` | Doctor profiles | `userId`, `departmentId`, `slotDurationMinutes` |
| `doctorSchedules` | Weekly shifts | `dayOfWeek`, `startTime`, `breakStartTime` |
| `slots` | Bookable instants | `date`, `startTime` (UTC), `status` |
| `appointments` | Bookings | `appointmentNumber`, `patientId`, `status` |
| `visits` | Consultation record | `diagnosis`, `vitals.bmi`, `clinicalNotes` |
| `prescriptions` | Medication orders | `medications[]`, `advice`, `verificationHash` |
| `patients` | Patient profile keyed by auth uid | `uid`, `name`, `bloodGroup`, `updatedAt` |
| `labReports` | Diagnostics | `reportType`, `status`, `fileUrl` |
| `documents` | Uploaded patient files | `storagePath`, `fileName`, `patientId` |
| `shareTokens` | Time-boxed document sharing | `documentId`, `expiresAtMs` |
| `followUps`, `reminders`, `waitlist` | Care continuity (schema ready) | `dueDate`, `status` |
| `familyMembers` | Dependents | `primaryPatientId`, `relation` |
| `payments` | Counter receipts | `amount`, `method`, `receiptNumber` |
| `ratings` | Visit feedback | `stars`, `comment`, `appointmentId` |
| `notifications` | Per-user messages | `recipientUid`, `read` |
| `auditLogs` | Compliance trail | `actorUid`, `action`, `resource` |
| `users` | Platform accounts | `role`, `hospitalId` |

**Table 4.3:** Roles and permissions.

| Capability | Patient | Doctor | Receptionist | Hospital Admin | Super Admin |
|---|---|---|---|---|---|
| Read hospital/departments/doctors/slots | Yes | Yes | Yes | Yes | Yes |
| Create own appointment | Yes | No | Yes | Yes | Yes |
| Read own appointments | Yes | — | — | — | Yes |
| Read hospital appointments | No | Own patients | Yes | Yes | Yes |
| Read/write visits and prescriptions | Read own | Read/write own | **No** | Read | Yes |
| Read/write own profile | Yes | **No** | **No** | Read | Yes |
| Upload own documents | Yes | **No** | **No** | Read | Yes |
| Create share token for own document | Yes | **No** | **No** | **No** | Yes |
| Record counter payment | No | No | Yes | Yes | Yes |
| Create visit rating | Own visit | No | No | No | No |
| Bulk-import doctors | No | No | No | Yes | Yes |
| Read cross-tenant hospital list | No | No | No | No | Yes |
| Manage staff and settings | No | No | No | Yes | Yes |
| Read audit logs | No | No | No | Yes | Yes |
| Write audit logs | No | No | No | No | Server only |

### 4.3 Flow of the System

**Booking flow (Figure 4.1).**

1. Patient opens `/h/apollo-city/book`; `ProtectedRoute` checks the session and `HospitalProvider` fixes the tenant.
2. The booking service queries departments, doctors and slots for that `hospitalId` only.
3. Slots are converted from UTC instants to the hospital's local display time (`09:30 AM`).
4. On confirmation the client calls `bookAppointment` with `slotId`, `doctorId`, `patientId`, `chiefComplaint` and an idempotency key.
5. The callable validates the payload with Zod, opens a transaction, re-reads the slot, rejects if it is no longer `available`, marks it `booked`, writes the appointment and returns `APO-YYYYMMDD-NNN`.
6. The patient sees the confirmation; the appointment appears in "My appointments" and in the doctor's queue.

**Consultation and records flow (Figure 4.2).**

1. Doctor opens `/queue`; the service resolves the doctor profile from the `doctorId` claim and loads appointments for that doctor and hospital.
2. The doctor starts a consultation and records vitals, diagnosis, notes, medications and advice.
3. Saving writes three documents in one batch: `visits`, `prescriptions`, and the appointment status `completed`.
4. The patient's `/records` page queries `visits` and `prescriptions` where `patientId` equals their own uid, ordered newest first.
5. The patient sees the diagnosis, medication schedule and advice; the doctor's records page shows the same encounter from the author's side.

`[paste exported booking and consultation flow diagrams — Figures 4.1 and 4.2]`

## Chapter 5 — Results and Analysis

### 5.1 Screenshots

`[paste screenshot 1]`
**Figure 5.1:** Hospital directory and tenant login, including the emergency notice and demo personas.

`[paste screenshot 2]`
**Figure 5.2:** OPD booking — department, doctor, date and guaranteed slot selection with the consultation summary.

`[paste screenshot 3]`
**Figure 5.3:** Doctor OPD queue showing today, upcoming and completed appointments, with the consultation form.

`[paste screenshot 4]`
**Figure 5.4:** Patient health records showing the diagnosis, prescription (Atorvastatin 10 mg, 0-0-1, 30 days) and advice issued by the doctor.

`[paste screenshot 5]`
**Figure B.1:** OPD schedule page — weekly hours with break window and next seven days of availability.

Existing captures from the working build are stored in the repository at `artifacts/booking-confirmation.png` and `artifacts/doctor-consultation.png`; they can be pasted directly into Appendix B.

### 5.2 Validation and Analysis

**Table 5.1:** Automated test results.

| Check | Command | Result |
|---|---|---|
| Static type check | `npx tsc --noEmit -p tsconfig.app.json` | Passed, 0 errors |
| Lint | `npm run lint` | Passed, 0 errors, 0 warnings |
| Unit and component tests | `npx vitest run` | 10 files, 77 tests passed |
| Booking end-to-end (real callable) | `npm run test:booking:e2e` | 17/17 checks passed |
| Functions typecheck | `npx tsc --noEmit -p functions/tsconfig.json` | Passed, 0 errors |
| Production build | `npm run build` | Passed; PWA service worker and manifest generated |
| Firestore rules suite | `npx vitest run --config vitest.rules.config.ts` | 28/28 checks passed against the emulator, including two-hospital profile and record isolation |

**Functional verification.** A booking made through the browser produced appointment `APO-20261201-844` for 09:15 IST on 1 December 2026. Reading the database afterwards showed the slot `status: booked` with `startTime: 2026-12-01T03:45:00.000Z`, proving the IST-to-UTC conversion. The doctor workspace then showed that appointment, the consultation was saved, and an administrative read-back confirmed one `visit` (diagnosis "Stable angina, exertional"), one `prescription` (Atorvastatin 10 mg) and the appointment status `completed`. The patient's health-records page displayed the same encounter, closing the patient → doctor → patient loop.

**Analysis.** The slot engine generated roughly 970 slots for two doctors across 30 days without duplicating booked slots. Booking runs as a single transaction, so the double-booking failure mode is removed rather than mitigated. Tenant isolation is expressed in rules: every clinical read compares `request.auth.token.hospitalId` with the document's `hospitalId`, and receptionists are explicitly denied `visits`, `prescriptions` and `labReports`. The trilingual resource files keep the UI text out of components, so adding a fourth language is a data change rather than a code change.

**Additional browser verification.** Signing in as the seeded patient opened `/profile` with the stored blood group, address and emergency contact, and saving the form succeeded under the hospital-scoped `patients/{hospitalId}__{uid}` rules. The same account then opened the Metro workspace at `/h/metro-care`, saved a separate Metro profile, and returned to Apollo to find its original blood group and address unchanged. The doctor queue rendered "Ananya Reddy" for the booked appointment, confirming that the earlier identity mismatch (a Firebase uid shown instead of a name) is closed. The receptionist desk loaded today's counts and the walk-in form listed live slots; recording a ₹1,200 UPI payment produced a receipt, marked the appointment paid and updated the analytics revenue figure. Loading the CSV template on `/import` produced one valid row, and importing it created the doctor. This pass also found and fixed a real defect: optional fields such as `paymentGatewayTxnId` were written as `undefined`, which Firestore rejects, so every counter payment failed until the payload was stripped of undefined keys.

**Limitations observed.** Authentication in emulator mode uses seeded demo identities rather than live SMS OTP and TOTP; the second factor is length-checked only. Counter payments are recorded, but no online gateway is integrated, and the manual card/UPI entry is a bookkeeping record rather than a captured transaction. The super-admin console is implemented but has no seeded account, so it was not exercised in the browser. Document sharing relies on bearer capability tokens in the URL, and prescription verification uses a hash in a QR code rather than a legally valid digital signature. Firestore and Storage were created at the project's default location, so the `asia-south1` choice is currently enforced only for Cloud Functions; nothing has been deployed because no Firebase project credentials were available.

## Chapter 6 — Conclusion and Recommendations

### 6.1 Summary of the Project

MediVault demonstrates that a hospital can offer guaranteed self-service OPD booking and give the patient their clinical result without surrendering ownership of the data. The system separates the platform identity from the hospital patient record, derives availability from hospital-local schedules while storing UTC instants, and makes booking a transactional operation. A doctor completes a consultation once, and the same structured visit and prescription become visible to the patient immediately. Tenant isolation and least privilege are enforced at the database layer, and every privileged write is auditable.

The implementation covers the complete outpatient loop — tenant resolution, authentication, catalogue, scheduling, booking, reception, queue, consultation, records, billing, feedback and administration — in approximately 14,800 lines of TypeScript across 75 source files, with 697 lines of Cloud Functions and 21 Firestore collections. It passed 79 unit tests in 10 files, a 28-check Firestore rules suite, a 17-check end-to-end booking test against the real callable, static type checking, linting and a production PWA build. The patient, doctor, receptionist and administrator journeys were verified manually in the browser against the emulators; the super-admin console and the deployment steps were not.

### 6.2 Contributions and Achievements

1. **A working multi-tenant OPD loop**, from hospital discovery to a prescription visible on the patient's own records page.
2. **Transaction-safe, idempotent booking** implemented as a Firebase callable, eliminating double booking.
3. **A UTC-correct slot engine** that converts hospital-local shifts to instants and back, with 30 days of seeded availability.
4. **Rule-enforced tenant isolation**, including an explicit clinical-data boundary that denies receptionists access to visits and prescriptions and restricts patient profiles to their own hospital-scoped path.
5. **A structured clinical record** (vitals with BMI, diagnosis, medications, advice) written in one batch with the appointment completion, plus a downloadable prescription PDF with a QR verification hash.
6. **Counter operations**: check-in, queue tokens, walk-in booking and receipt-numbered payment capture with a patient bill view.
7. **Consent-aware document sharing** using expiring capability tokens that resolve a single file without exposing a directory listing.
8. **Operational visibility**: hospital analytics, visit ratings, a cross-tenant super-admin console, and a validated CSV doctor importer.
9. **Trilingual, installable client** in English, Telugu and Hindi, with a PWA shell that deliberately never caches patient data.
10. **An offline, reproducible development environment** using the Firebase Emulator Suite, with seeded clinical data and automated checks.

**Recommendations / future work.** Replace demo authentication with live SMS OTP and TOTP 2FA and remove the development fallback; integrate a real payment gateway behind a callable instead of recording counter payments only; deploy to a Firebase project in `asia-south1`, enable App Check and run the rules suite in CI; split the 1.66 MB client bundle; add data export and erasure workflows for the DPDP Act; and conduct a pilot in one OPD department with consent capture.

## References

1. U.S. Department of Health & Human Services, *HIPAA Security Rule*, 45 CFR Parts 160 and 164, 2003.
2. Ministry of Law and Justice, Government of India, *The Digital Personal Data Protection Act, 2023*, Act No. 22 of 2023.
3. International Organization for Standardization, *ISO 27799:2016 — Health informatics: Information security management in health using ISO/IEC 27002*.
4. NIST, *SP 800-66 Rev. 2 — Implementing the HIPAA Security Rule: A Cybersecurity Resource Guide*, 2024.
5. Google, *Firebase Documentation: Authentication, Cloud Firestore, Security Rules and Cloud Functions*, 2024. https://firebase.google.com/docs
6. Google, *Cloud Firestore: Transactions and batched writes*, 2024. https://firebase.google.com/docs/firestore/manage-data/transactions
7. Meta Open Source, *React Documentation*, 2024. https://react.dev
8. Microsoft, *TypeScript Handbook*, 2024. https://www.typescriptlang.org/docs
9. TanStack, *TanStack Query Documentation*, 2024. https://tanstack.com/query
10. i18next, *i18next Documentation*, 2024. https://www.i18next.com
11. OWASP Foundation, *OWASP Application Security Verification Standard (ASVS) 4.0.3*, 2021.
12. National Health Authority, Government of India, *Ayushman Bharat Digital Mission — Health Data Management Policy*, 2020.

## Appendices

### Appendix A — Source Code

Excerpt 1 — hospital-local wall-clock time converted to a UTC instant (`functions/src/index.ts`):

```ts
/** 09:00 Asia/Kolkata -> 03:30Z, never 09:00Z. */
function zonedTimeToUtcIso(dateStr: string, timeStr: string): string {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [h, mi] = timeStr.split(':').map(Number);
  const naiveUtc = Date.UTC(y, mo - 1, d, h, mi);
  return new Date(naiveUtc - timeZoneOffsetMs(new Date(naiveUtc))).toISOString();
}
```

Excerpt 2 — conflict-free booking inside a transaction (`functions/src/index.ts`, `bookAppointment`):

```ts
return db.runTransaction(async (tx) => {
  const slotRef = db.collection('slots').doc(slotId);
  const slotSnap = await tx.get(slotRef);
  if (!slotSnap.exists) throw new HttpsError('not-found', 'Slot not found');
  const slot = slotSnap.data();
  if (slot.status !== 'available') {
    throw new HttpsError('failed-precondition', 'Slot already booked');
  }
  tx.update(slotRef, { status: 'booked', appointmentId, updatedAt: now });
  tx.set(appointmentRef, { /* appointment fields */ });
  return { appointmentId, appointmentNumber };
});
```

Excerpt 3 — tenant and role guard in `firestore.rules`:

```js
function isTenantUser(hospitalId) {
  return isSignedIn() && (
    isSuperAdmin() ||
    request.auth.token.hospitalId == hospitalId
  );
}

match /visits/{visitId} {
  allow read: if isSuperAdmin() || (
    resource != null &&
    isTenantUser(resource.data.hospitalId) && (
      request.auth.uid == resource.data.patientId ||
      isAttendingDoctor(resource.data.doctorId) ||
      isHospitalAdmin(resource.data.hospitalId)
    )
  );
}
```

The complete source tree, seed scripts and tests are in the project repository (`medivault/`).

### Appendix B — Screen Shots

![Booking confirmation with appointment number and guaranteed slot](images/booking-confirmation.png)

**Figure B.1:** Booking confirmation with appointment number and guaranteed slot.

![Doctor consultation saved with prescription issued](images/doctor-consultation.png)

**Figure B.2:** Doctor consultation saved with prescription issued.

`[paste patient records page]`
**Figure B.3:** Patient health records reflecting the doctor's prescription.

`[paste OPD schedule page]`
**Figure B.4:** OPD schedule with weekly hours, break and next seven days.

### Appendix C — Data Sets Used in the Project

The development data set is generated by two seed scripts and is entirely synthetic.

| Data set | Contents |
|---|---|
| Hospitals (`scripts/seed-hospitals.ts`) | 2 demo hospitals with distinct slugs, branding and timezones |
| Departments (`functions/scripts/seed-clinical.ts`) | 3 departments: Cardiology, Neurology, Pediatrics |
| Doctors | 2 doctors with qualifications, registration numbers, fees, languages, 15/20-minute slots and weekly availability, plus one row imported through `/import` during verification |
| Schedules | 9 weekly schedule rows with 09:00–17:00 shifts and a 13:00–14:00 break |
| Slots | Approximately 970 UTC-correct slots across 30 days, skipping booked slots |
| Patients | `patients/{hospitalId}__{uid}` profile for the seeded demo patient, created by `functions/scripts/seed-clinical.ts` |
| Users | One patient (`patient.demo@medivault.local`), one doctor, one receptionist and one hospital admin account with role claims, used only in emulator mode |
| Clinical records | Created at run time by the consultation flow (visits, prescriptions, lab reports, uploaded documents and share tokens) |
| Billing and feedback | Created at run time by the counter-payment and rating flows |

Demo accounts and the fixed emulator passcode (`123456`) exist only for local demonstration; they are not present in any production configuration.

---

*Prepared from the implemented codebase in `medivault/` — 75 TypeScript/TSX source files (~14,800 lines), 697 lines of Cloud Functions, 21 Firestore collections, 6 callable functions, 77 passing unit tests and 21 passing Firestore rules checks.*
