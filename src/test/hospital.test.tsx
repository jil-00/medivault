import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HospitalSchema } from '../features/hospitals/schemas/hospital.schema';
import { DEMO_HOSPITALS } from '../features/hospitals/data/demoHospitals';
import { AppLayout } from '../components/layout/AppLayout';
import { AuthProvider } from '../contexts/AuthContext';
import { HospitalProvider } from '../contexts/HospitalContext';
import { DashboardPage } from '../features/dashboard/DashboardPage';

const TenantWrapper = () => (
  <HospitalProvider>
    <Outlet />
  </HospitalProvider>
);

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

describe('Hospital Tenant Model & Zod Validation', () => {
  it('validates demo hospitals against strict Zod schema', () => {
    for (const hospital of DEMO_HOSPITALS) {
      const parsed = HospitalSchema.safeParse(hospital);
      expect(parsed.success).toBe(true);
    }
  });

  it('rejects invalid hospital slug and color code', () => {
    const invalidHospital = {
      ...DEMO_HOSPITALS[0],
      slug: 'Invalid Slug With Spaces!',
      primaryColor: 'not-a-hex',
    };

    const parsed = HospitalSchema.safeParse(invalidHospital);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errorMap = parsed.error.flatten().fieldErrors;
      expect(errorMap.slug).toBeDefined();
      expect(errorMap.primaryColor).toBeDefined();
    }
  });

  it('rejects negative consultation fees', () => {
    const invalidFees = {
      ...DEMO_HOSPITALS[0],
      consultationFeeDefaults: {
        general: -100,
        specialist: 1500,
        followUp: 500,
        currency: 'INR',
      },
    };

    const parsed = HospitalSchema.safeParse(invalidFees);
    expect(parsed.success).toBe(false);
  });
});

describe('Multi-Tenancy & Tenant Branding Resolution', () => {
  it('resolves Apollo Health City and displays emergency notice & hotline +91 1066', async () => {
    const queryClient = createTestQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/h/apollo-city']}>
            <Routes>
              <Route path="/h/:hospitalSlug" element={<TenantWrapper />}>
                <Route element={<AppLayout />}>
                  <Route index element={<DashboardPage />} />
                </Route>
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    // Asynchronously wait for Apollo Health City elements
    const matches = await screen.findAllByText('Apollo Health City');
    expect(matches.length).toBeGreaterThan(0);

    const idMatches = await screen.findAllByText('hosp_apollo_01');
    expect(idMatches.length).toBeGreaterThan(0);

    // Verify Emergency Notice in Header & Direct Hotline
    expect(screen.getAllByText(/NOT FOR EMERGENCIES:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\+91 1066/i).length).toBeGreaterThan(0);
  });

  it('resolves Metro Memorial Care and displays distinct branding & hotline +91 108', async () => {
    const queryClient = createTestQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/h/metro-care']}>
            <Routes>
              <Route path="/h/:hospitalSlug" element={<TenantWrapper />}>
                <Route element={<AppLayout />}>
                  <Route index element={<DashboardPage />} />
                </Route>
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    // Asynchronously wait for Metro Memorial Care elements
    const matches = await screen.findAllByText('Metro Memorial Care');
    expect(matches.length).toBeGreaterThan(0);

    const idMatches = await screen.findAllByText('hosp_metro_02');
    expect(idMatches.length).toBeGreaterThan(0);

    // Verify Emergency Notice with Metro hotline
    expect(screen.getAllByText(/NOT FOR EMERGENCIES:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\+91 108/i).length).toBeGreaterThan(0);
  });
});
