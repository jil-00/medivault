# Project Rules: MediVault

You are building "MediVault", a production-grade hospital appointment and health-records application.

## Core Stack
- **Frontend**: React 19 + Vite + TypeScript (strict) + Tailwind CSS + React Router + TanStack Query + React Hook Form + Zod.
- **Backend**: Firebase (Auth, Firestore, Cloud Functions Node 22 in `asia-south1`, Storage, Cloud Messaging, App Check).

## Multi-Tenant Architecture
- Every hospital is a tenant identified by `hospitalId`.
- Every Firestore document carries `hospitalId`.
- Every query and security rule strictly filters by `hospitalId`.
- Each hospital receives its own route slug/subdomain (`/:hospitalSlug`), branding (name, logo, theme colors), and isolated data.
- **Strict Isolation**: No data may ever leak across hospitals.

## Role-Based Access Control (RBAC)
- **Roles**: `patient`, `doctor`, `receptionist`, `hospitalAdmin`, `superAdmin`.
- Roles and `hospitalId` are stored strictly as **Firebase Auth custom claims** verified on the backend/security rules, and **never trusted from client payloads**.

## Engineering Rules & Standards
1. **Time Management**: Store all timestamps in UTC (ISO 8601 or Firestore Timestamps); display them localized in the tenant hospital's configured timezone.
2. **Validation**: Validate all inputs and payloads with Zod on both client and server (Cloud Functions).
3. **Security & Secrets**: Never put private API keys, service account credentials, or secrets in `VITE_` environment variables.
4. **HIPAA / Privacy Compliance**: Never log Protected Health Information (PHI) or patient medical data to browser console or server logging.
5. **Quality & Testing**:
   - Write unit tests for business logic, pricing, scheduling, and validation.
   - Maintain small, modular, single-responsibility components.
   - Use the Firebase Emulator Suite for local development (Auth, Firestore, Functions, Storage).
6. **Workflow**:
   - Before coding, present a clear plan and the list of files to create or modify.
   - After coding, run typecheck (`tsc`), lint (`eslint`), and test runners, reporting results honestly.
