import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  PatientRegistrationSchema,
  StaffLoginSchema,
  AbhaNumberSchema,
} from '../features/auth/schemas/auth.schema';
import { STAFF_IDLE_TIMEOUT_MS } from '../features/auth/hooks/useIdleTimer';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { HospitalProvider } from '../contexts/HospitalContext';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  });
}

describe('Patient Registration & DPDP Act 2023 Validation', () => {
  it('validates a valid patient registration with full consent and valid ABHA ID', () => {
    const validPatient = {
      fullName: 'Ananya Reddy',
      dateOfBirth: '1995-04-12',
      gender: 'female',
      phone: '+919876543210',
      email: 'ananya.reddy@example.com',
      abhaNumber: '12-3456-7890-1234',
      dpdpConsentAccepted: true,
    };

    const parsed = PatientRegistrationSchema.safeParse(validPatient);
    expect(parsed.success).toBe(true);
  });

  it('rejects registration without explicit DPDP Act 2023 consent', () => {
    const withoutConsent = {
      fullName: 'Ananya Reddy',
      dateOfBirth: '1995-04-12',
      gender: 'female',
      phone: '+919876543210',
      dpdpConsentAccepted: false,
    };

    const parsed = PatientRegistrationSchema.safeParse(withoutConsent);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.flatten().fieldErrors.dpdpConsentAccepted).toBeDefined();
    }
  });

  it('validates 14-digit ABHA number formatting', () => {
    expect(AbhaNumberSchema.safeParse('12-3456-7890-1234').success).toBe(true);
    expect(AbhaNumberSchema.safeParse('12345678901234').success).toBe(true);
    expect(AbhaNumberSchema.safeParse('').success).toBe(true); // Optional
    expect(AbhaNumberSchema.safeParse(undefined).success).toBe(true); // Optional

    // Invalid ABHA formats
    expect(AbhaNumberSchema.safeParse('12345').success).toBe(false);
    expect(AbhaNumberSchema.safeParse('12345678901234567').success).toBe(false);
  });

  it('rejects future date of birth', () => {
    const futureDate = {
      fullName: 'Ananya Reddy',
      dateOfBirth: '2099-01-01',
      gender: 'female',
      phone: '+919876543210',
      dpdpConsentAccepted: true,
    };

    const parsed = PatientRegistrationSchema.safeParse(futureDate);
    expect(parsed.success).toBe(false);
  });
});

describe('Staff 2FA Login Validation & Idle Timer Settings', () => {
  it('validates staff email, password, and optional 6-digit TOTP code', () => {
    const validStaff = {
      email: 'doctor.apollo@medivault.local',
      password: 'password123',
      totpCode: '123456',
    };

    expect(StaffLoginSchema.safeParse(validStaff).success).toBe(true);

    const invalidTotp = {
      email: 'doctor.apollo@medivault.local',
      password: 'password123',
      totpCode: '123', // Must be 6 digits
    };

    expect(StaffLoginSchema.safeParse(invalidTotp).success).toBe(false);
  });

  it('enforces HIPAA 15-minute staff idle timeout constant', () => {
    expect(STAFF_IDLE_TIMEOUT_MS).toBe(15 * 60 * 1000);
  });
});

describe('ProtectedRoute Role & Tenant Guard', () => {
  it('redirects unauthenticated user away from protected doctor route', async () => {
    const queryClient = createTestQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/h/apollo-city/queue']}>
            <Routes>
              <Route
                path="/h/:hospitalSlug"
                element={
                  <HospitalProvider>
                    <ProtectedRoute allowedRoles={['doctor']}>
                      <div>Doctor OPD Queue Area</div>
                    </ProtectedRoute>
                  </HospitalProvider>
                }
              />
              <Route
                path="/h/:hospitalSlug/queue"
                element={
                  <HospitalProvider>
                    <ProtectedRoute allowedRoles={['doctor']}>
                      <div>Doctor OPD Queue Area</div>
                    </ProtectedRoute>
                  </HospitalProvider>
                }
              />
              <Route
                path="/h/:hospitalSlug/auth"
                element={<div>Patient & Staff Auth Page</div>}
              />
              <Route path="/" element={<div>Patient & Staff Auth Page</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    // Should redirect to auth page or fallback login
    expect(await screen.findByText('Patient & Staff Auth Page')).toBeInTheDocument();
    expect(screen.queryByText('Doctor OPD Queue Area')).not.toBeInTheDocument();
  });

  it('allows access when user role and tenant hospital match', async () => {
    const queryClient = createTestQueryClient();
    const TestComponent = () => {
      const { simulateRole } = useAuth();
      const navigate = useNavigate();
      return (
        <div>
          <button
            onClick={() => {
              simulateRole('doctor', 'hosp_apollo_01');
              navigate('/h/apollo-city/queue');
            }}
            data-testid="login-doctor"
          >
            Simulate Doctor
          </button>
          <Routes>
            <Route
              path="/h/:hospitalSlug/queue"
              element={
                <HospitalProvider>
                  <ProtectedRoute allowedRoles={['doctor']}>
                    <div>Doctor OPD Queue Area</div>
                  </ProtectedRoute>
                </HospitalProvider>
              }
            />
            <Route path="/h/:hospitalSlug/auth" element={<div>Auth Page</div>} />
          </Routes>
        </div>
      );
    };

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/h/apollo-city/queue']}>
            <TestComponent />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    // Click simulate button
    screen.getByTestId('login-doctor').click();

    expect(await screen.findByText('Doctor OPD Queue Area')).toBeInTheDocument();
  });

  it('blocks cross-tenant access when user belongs to a different hospital tenant', async () => {
    const queryClient = createTestQueryClient();
    const CrossTenantComponent = () => {
      const { simulateRole } = useAuth();
      const navigate = useNavigate();
      return (
        <div>
          <button
            onClick={() => {
              simulateRole('doctor', 'hosp_metro_02');
              navigate('/h/apollo-city/records');
            }}
            data-testid="login-metro-doctor"
          >
            Simulate Metro Doctor
          </button>
          <Routes>
            <Route
              path="/h/:hospitalSlug/records"
              element={
                <HospitalProvider>
                  <ProtectedRoute allowedRoles={['doctor']}>
                    <div>Apollo Clinical Records</div>
                  </ProtectedRoute>
                </HospitalProvider>
              }
            />
            <Route path="/h/:hospitalSlug/auth" element={<div>Auth Page</div>} />
          </Routes>
        </div>
      );
    };

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/h/apollo-city/records']}>
            <CrossTenantComponent />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    screen.getByTestId('login-metro-doctor').click();

    // Should display Cross-Tenant Access Forbidden
    expect(await screen.findByText('Cross-Tenant Access Forbidden')).toBeInTheDocument();
    expect(screen.queryByText('Apollo Clinical Records')).not.toBeInTheDocument();
  });

  it("allows a patient to open a second hospital's workspace", async () => {
    const queryClient = createTestQueryClient();
    const PatientComponent = () => {
      const { simulateRole } = useAuth();
      const navigate = useNavigate();
      return (
        <div>
          <button
            onClick={() => {
              simulateRole('patient', 'hosp_apollo_01');
              navigate('/h/metro-care/records');
            }}
            data-testid="login-patient"
          >
            Simulate Patient
          </button>
          <Routes>
            <Route
              path="/h/:hospitalSlug/records"
              element={
                <HospitalProvider>
                  <ProtectedRoute allowedRoles={['patient']}>
                    <div>Metro Patient Records</div>
                  </ProtectedRoute>
                </HospitalProvider>
              }
            />
            <Route path="/h/:hospitalSlug/auth" element={<div>Auth Page</div>} />
          </Routes>
        </div>
      );
    };

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/h/metro-care/records']}>
            <PatientComponent />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    screen.getByTestId('login-patient').click();

    expect(await screen.findByText('Metro Patient Records')).toBeInTheDocument();
    expect(screen.queryByText('Cross-Tenant Access Forbidden')).not.toBeInTheDocument();
  });
});
