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
                  path="my-records"
                  element={
                    <ProtectedRoute allowedRoles={['patient']}>
                      <MyAppointmentsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Doctor Protected Routes */}
                <Route
                  path="queue"
                  element={
                    <ProtectedRoute allowedRoles={['doctor']}>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="consultations"
                  element={
                    <ProtectedRoute allowedRoles={['doctor']}>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />

                {/* Clinical Records (Doctor & Hospital Admin) */}
                <Route
                  path="records"
                  element={
                    <ProtectedRoute allowedRoles={['doctor', 'hospitalAdmin']}>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />

                {/* Receptionist Protected Routes */}
                <Route
                  path="check-in"
                  element={
                    <ProtectedRoute allowedRoles={['receptionist', 'hospitalAdmin']}>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="walk-in"
                  element={
                    <ProtectedRoute allowedRoles={['receptionist', 'hospitalAdmin']}>
                      <DashboardPage />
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

                {/* Global 404 under tenant layout */}
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>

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
