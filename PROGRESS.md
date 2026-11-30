# MediVault Progress

Updated after every step. Status values: **Done**, **Partial**, **Not started**.

Last updated: 2026-11-30 (browser + rules verification pass; statuses below reflect code and executed checks)

## Checks

| Check | Command | Status |
|---|---|---|
| Typecheck (app) | `npx tsc --noEmit -p tsconfig.app.json` | Passing (exit 0) |
| Typecheck (functions) | `npx tsc --noEmit -p functions/tsconfig.json` | Passing (exit 0) |
| Unit tests | `npx vitest run` | 79/79 passing, 10 files |
| Rules tests | `npx vitest run --config vitest.rules.config.ts` | 28/28 passing against the Firestore emulator, including per-hospital profile and patient-record isolation (2026-11-30) |
| Lint | `npm run lint` | 0 errors, 0 warnings |
| Production build | `npm run build` | Passing; PWA service worker + manifest generated (12 precache entries). Warns about a 1.66 MB main chunk. |
| Booking end-to-end | `npm run test:booking:e2e` | 17/17 passing against the real callable (emulators required; last run 2026-11-30) |
| Browser walkthrough | manual, via the dev preview | Patient profile save, doctor queue names, check-in, walk-in slots, counter payment, analytics and CSV import exercised against the emulators |

## Build order

1. Steps 1–7, then Step 8 basic (one hospital, one doctor, book, visit). Demo.
2. Step 23 (super admin) and Step 24 (staff management).
3. Steps 9, 10, 11, 12 (reminders, records, reception, waitlist).
4. Steps 13–18 (payments, ratings, languages, analytics, PWA, privacy).
5. Steps 19–22 and 25 (security, tests, deployment, launch check, import).
6. Step 26 (pilot).

## Step status

| Step | Status | Evidence / remaining gap |
|---|---|---|
| 0 Project rules | Done | `GEMINI.md` with scope, RBAC and isolation rules |
| 1 Scaffold | Done | React 19 + Vite + TS strict, emulators, `npm run dev`, i18n bootstrap, CSP + security headers, `PROGRESS.md`, `docs/data-model.md` |
| 2 Tenants & branding | Done | Seeded hospitals, `HospitalProvider`, `/h/:slug` routes, per-tenant branding + emergency notice; staff are pinned to their hospital claim, while a patient account may open any hospital and read only its own records; tenant isolation covered by `hospital.test.tsx`, `auth.test.tsx` and the rules suite |
| 3 Login & roles | **Partial** | Real Firebase sign-in with custom claims, 15-minute staff idle auto-lock, `ProtectedRoute` role + tenant guard, all four personas sign into seeded accounts. Remaining: real phone OTP and real TOTP verification (both still mocked). |
| 4 Data model & rules | Done | Collections documented in `docs/data-model.md`; rules cover hospitals, users, patients, appointments, visits, prescriptions, documents, share tokens, payments, ratings, audit logs; 28/28 rules tests pass, including two-hospital profile and patient-record isolation. No `cases` care-team model. |
| 5 Admin setup | Done | Departments, doctors, schedules, breaks, leave days and doctor languages all persist; `generateDoctorSlots` honours `leaveDays` |
| 6 Slots & booking | Done | UTC-correct slots (09:00 IST → 03:30Z), break/leave/blackout exclusion, chunked seeding, transactional booking, reschedule and 2-hour cancellation policy under test |
| 7 Patient booking | Done | `BookingPage` + `MyAppointmentsPage`, idempotency/safety tests, 17/17 e2e booking checks |
| 8 Basic end-to-end demo | Done | Hospital → doctor → book → check-in → queue → consultation → prescription → records |
| 9 Reminders / notifications | **Partial** | Hourly `sendAppointmentReminders` (asia-south1) emails patients via Resend within 24h, deterministic `rem_<appointmentId>` ids prevent double sends, rules + copy covered by `reminders.test.ts`. No FCM push, SMS or WhatsApp. |
| 10 Doctor queue & consultation | Done | Real OPD queue with patient names resolved from `patients/{hospitalId}__{uid}`; consultation captures vitals (BP, HR, temperature, SpO2, weight, height, BMI), saves visit + prescription and completes the appointment |
| 11 Health records | Done | `HealthRecordsPage` has Visits, Lab reports and My documents tabs; prescription PDF with QR verification hash; lab report ordering, attachment and status flow; patient document upload and time-boxed sharing (`/share/:token`) |
| 12 Reception / check-in / waitlist | Done | `/check-in` desk (arrive, issue queue token, today counts) and `/walk-in` registration with live slot picker. No separate waitlist queue. |
| 13 Payments | **Partial** | `/payments` records counter cash/UPI/card/insurance against open invoices, generates `MV-<HOSP>-<YYYYMMDD>-<seq>` receipt numbers, marks appointments paid and lists history; analytics reads revenue. No online payment gateway — deliberately out of scope for this capstone. |
| 14 Ratings | Done | `/feedback` patient rating (1–5 + comment, one per visit) and `/ratings` staff view; rules restrict creation to the appointment's own patient |
| 15 Languages (EN/TE/HI) | Done | Locales, `LanguageSwitcher`, `t()` across layout and pages; doctor languages persisted and importable |
| 16 Analytics | Done | `/analytics` for hospital admins: appointment counts, completion rate, revenue (7-day series), status mix, doctor load |
| 17 PWA | Done | `vite-plugin-pwa` app-shell precache (no PHI caching), manifest/icons, `autoUpdate` registration in production builds only |
| 18 Privacy / DPDP | Partial | Consent modal, consent timestamp, audit-log model with server-only rules, client-callable audit writer. No data-export/erasure workflow. |
| 19 Security hardening | Partial | CSP, HSTS, frame/nosniff/referrer/permissions headers, strict Firestore + Storage rules, claims RBAC, idle lock, document share tokens. App Check not enabled (needs console registration). |
| 20 Tests | Partial | 79 unit tests in 10 files, 28 rules tests, 17 booking e2e checks. No Playwright browser e2e. |
| 21 Deployment | Not started | Blocked: no Firebase project credentials/login on this machine |
| 22 Launch check | Not started | Blocked by 21 |
| 23 Super admin console | **Partial** | `/super-admin` route with cross-tenant hospital list and aggregate counts, guarded by the `superAdmin` claim. No seeded super-admin account, so the screen was not exercised in the browser. |
| 24 Staff management | Done | Departments, doctors, schedules, breaks, leave days, languages via `AdminStaffPage`; editing keeps the doctor's auth uid stable |
| 25 Data import | Done | `/import` for hospital admins: CSV upload/paste, header + row validation with per-row errors, preview, then sequential import of doctors. Template included. Only doctors are importable; imported doctors need a staff account/claims before sign-in. |
| 26 Pilot | Not started | Needs real users and a deployed environment |

Count against steps 1–22: **14 Done, 6 Partial, 2 Not started** (plus steps 23–26: 2 Done, 1 Partial, 1 Not started). Partial steps 21/22 are externally blocked.

## Known issues

- **Phone OTP is mocked.** Any six digits pass; the emulator path signs into one shared seeded patient account. Not production-safe.
- **TOTP is length-checked only.** No secret is enrolled or verified; the backend never validates the second factor.
- **No online payment gateway.** Counter payment recording only; `paymentGatewayTxnId` is left unset. This is a documented scope decision, not an integration.
- **`simulateRole` is demo-only** and no longer reachable from the login screen; it remains for tests and the patient fallback when the seed has not run.
- **Persona sign-in depends on the seed.** `npm run seed:clinical` (with emulators up) must run before the Receptionist or Admin persona buttons work.
- **Demo persona sessions persist in `localStorage`** (`medivault.demoSession.v1`); cleared on sign-out and whenever a real Firebase sign-in succeeds.
- **Reminders send email only, and the sending domain is unverified.** `REMINDER_FROM_EMAIL` defaults to `onboarding@resend.dev`, which Resend delivers only to the account owner.
- **The reminder schedule does not fire on its own in the emulator.** `onSchedule` runs only when deployed or invoked manually.
- **Super-admin console is unexercised in the browser** because the seed creates no `superAdmin` account.
- **Document sharing is capability-token based** (`shareTokens/{token}`, unauthenticated read limited to one document until expiry). Tokens are bearer secrets in the URL; revoke by deleting the token.
- **Prescription PDFs carry a verification hash QR, not a legally valid digital signature.**
- **`/import` handles doctors only**, and failed rows are reported rather than retried automatically.
- **Firestore and Storage regions are fixed at project creation**; this emulator project sits at the default location. Functions are pinned to `asia-south1`.
- **Staff sign-in fails closed.** A wrong password or missing account throws a readable error instead of granting a role derived from the email.
- **One 1.66 MB JS chunk** in the production build (Firebase + PDF/QR libraries). Works, but code-splitting is advisable before a real launch.

## Free-tier channels in use

Push (FCM) and in-app notifications first; email as fallback (Resend adapter); SMS/WhatsApp adapters shipped but disabled until a hospital pays for them. Only email is wired today — see Step 9.
