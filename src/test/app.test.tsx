import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from '../components/layout/AppLayout';
import { AuthProvider } from '../contexts/AuthContext';
import { HospitalProvider } from '../contexts/HospitalContext';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { HospitalDirectoryPage } from '../features/hospitals/HospitalDirectoryPage';
import { NotFound } from '../components/common/NotFound';
import { Outlet } from 'react-router-dom';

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

describe('MediVault Multi-Tenant Routing', () => {
  it('renders Global Hospital Directory on root route', () => {
    const queryClient = createTestQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<HospitalDirectoryPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Select a Hospital Tenant')).toBeInTheDocument();
    expect(screen.getAllByText('Apollo Health City').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Metro Memorial Care').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/NOT FOR EMERGENCIES:/i).length).toBeGreaterThan(0);
  });

  it('renders Tenant AppLayout with Sidebar, Header and Dashboard on tenant route', async () => {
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

    const matches = await screen.findAllByText('Apollo Health City');
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.getByText('Hospital Tenant')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getAllByText(/NOT FOR EMERGENCIES:/i).length).toBeGreaterThan(0);
  });

  it('renders 404 page on non-existent route', () => {
    const queryClient = createTestQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/non-existent-page']}>
          <Routes>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText(/404 - Page Not Found/i)).toBeInTheDocument();
    expect(screen.getByText(/Return to Dashboard/i)).toBeInTheDocument();
  });
});
