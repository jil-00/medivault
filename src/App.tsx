import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { AuthProvider } from './contexts/AuthContext';
import { HospitalProvider } from './contexts/HospitalContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { HospitalDirectoryPage } from './features/hospitals/HospitalDirectoryPage';
import { AuthPage } from './features/auth/pages/AuthPage';
import { AdminStaffPage } from './features/admin/pages/AdminStaffPage';
import { AdminSettingsPage } from './features/admin/pages/AdminSettingsPage';
import { AdminAuditLogsPage } from './features/admin/pages/AdminAuditLogsPage';
import { BookingPage } from './features/appointments/pages/BookingPage';
import { MyAppointmentsPage } from './features/appointments/pages/MyAppointmentsPage';
import { DoctorWorkspacePage } from './features/doctor/pages/DoctorWorkspacePage';
import { DoctorSchedulePage } from './features/doctor/pages/DoctorSchedulePage';
import { HealthRecordsPage } from './features/records/pages/HealthRecordsPage';
import { PatientProfilePage } from './features/patients/pages/PatientProfilePage';
import { CheckInPage } from './features/reception/pages/CheckInPage';
import { PaymentsPage } from './features/payments/pages/PaymentsPage';
import { RatingsPage } from './features/ratings/pages/RatingsPage';
import { AnalyticsPage } from './features/analytics/pages/AnalyticsPage';
import { DataImportPage } from './features/admin/pages/DataImportPage';
import { SuperAdminConsolePage } from './features/superadmin/pages/SuperAdminConsolePage';
import { SharedDocumentPage } from './features/records/pages/SharedDocumentPage';
import { WalkInPage } from './features/reception/pages/WalkInPage';
import { NotFound } from './components/common/NotFound';

/**
 * TenantRouteWrapper mounts the HospitalProvider for all routes scoped under /h/:hospitalSlug.
 * This guarantees both /h/:hospitalSlug/auth and /h/:hospitalSlug/* access the active tenant context.
 */
const TenantRouteWrapper: React.FC = () => {
  return (
    <HospitalProvider>
      <Outlet />
    </HospitalProvider>
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Global Tenant Directory */}
            <Route path="/" element={<HospitalDirectoryPage />} />

            {/* Hospital Tenant Scoped Routes (with active HospitalProvider) */}
            <Route path="/h/:hospitalSlug" element={<TenantRouteWrapper />}>
              {/* Hospital Authentication (Patient OTP & Staff 2FA) */}
              <Route path="auth" element={<AuthPage />} />

              {/* Hospital Tenant Isolated Workspace Layout */}
              <Route element={<AppLayout />}>
                <Route index element={<DashboardPage />} />

                {/* Patient Protected Routes */}
                <Route
                  path="book"
                  element={
                    <ProtectedRoute allowedRoles={['patient']}>
                      <BookingPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="appointments"
                  element={
                    <ProtectedRoute allowedRoles={['patient']}>
                      <MyAppointmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="my-appointments"
                  element={
                    <ProtectedRoute allowedRoles={['patient']}>
                      <MyAppointmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="profile"
                  element={
                    <ProtectedRoute allowedRoles={['patient']}>
                      <PatientProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Doctor Protected Routes */}
                <Route
                  path="queue"
                  element={
                    <ProtectedRoute allowedRoles={['doctor']}>
                      <DoctorWorkspacePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="consultations"
                  element={
                    <ProtectedRoute allowedRoles={['doctor']}>
                      <DoctorWorkspacePage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="payments"
                  element={
                    <ProtectedRoute allowedRoles={['patient', 'receptionist', 'hospitalAdmin']}>
                      <PaymentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="feedback"
                  element={
                    <ProtectedRoute allowedRoles={['patient']}>
                      <RatingsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Clinical Records (Patient, Doctor & Hospital Admin) */}
                <Route
                  path="records"
                  element={
                    <ProtectedRoute allowedRoles={['patient', 'doctor', 'hospitalAdmin']}>
                      <HealthRecordsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="schedule"
                  element={
                    <ProtectedRoute allowedRoles={['doctor', 'receptionist', 'hospitalAdmin']}>
                      <DoctorSchedulePage />
                    </ProtectedRoute>
                  }
                />

                {/* Receptionist Protected Routes */}
                <Route
                  path="check-in"
                  element={
                    <ProtectedRoute allowedRoles={['receptionist', 'hospitalAdmin']}>
                      <CheckInPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="walk-in"
                  element={
                    <ProtectedRoute allowedRoles={['receptionist', 'hospitalAdmin']}>
                      <WalkInPage />
                    </ProtectedRoute>
                  }
                />

                {/* Hospital Administration */}
                <Route
                  path="staff"
                  element={
                    <ProtectedRoute allowedRoles={['hospitalAdmin', 'superAdmin']}>
                      <AdminStaffPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="settings"
                  element={
                    <ProtectedRoute allowedRoles={['hospitalAdmin', 'superAdmin']}>
                      <AdminSettingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="audit-logs"
                  element={
                    <ProtectedRoute allowedRoles={['hospitalAdmin', 'superAdmin']}>
                      <AdminAuditLogsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="analytics"
                  element={
                    <ProtectedRoute allowedRoles={['hospitalAdmin', 'superAdmin']}>
                      <AnalyticsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="import"
                  element={
                    <ProtectedRoute allowedRoles={['hospitalAdmin', 'superAdmin']}>
                      <DataImportPage />
                    </ProtectedRoute>
                  }
                />

                {/* Global 404 under tenant layout */}
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>

            {/* Platform console: every hospital tenant, superAdmin only */}
            <Route
              path="/super-admin"
              element={
                <ProtectedRoute allowedRoles={['superAdmin']}>
                  <SuperAdminConsolePage />
                </ProtectedRoute>
              }
            />

            {/* Time-boxed document share link (no sign-in, one document) */}
            <Route path="/share/:token" element={<SharedDocumentPage />} />

            {/* Fallback legacy redirect to first demo hospital */}
            <Route path="/dashboard" element={<Navigate to="/h/apollo-city" replace />} />

            {/* Global 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
