import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';
import { UserRole } from '../../features/auth/types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { user, isLoading } = useAuth();
  const { hospital } = useHospital();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const tenantLoginPath = hospital ? `/h/${hospital.slug}/auth` : '/';

  // 1. Not Authenticated
  if (!user) {
    return <Navigate to={tenantLoginPath} state={{ from: location }} replace />;
  }

  // 2. Cross-Tenant Access Check. SuperAdmins roam every tenant, and a patient
  // is a person rather than a tenant employee: their claim's hospitalId is only
  // their home hospital, so it must not lock them out of a second hospital's
  // workspace. Each hospital's profile and records stay isolated by rules.
  const isSuperAdmin = user.role === 'superAdmin';
  const isPatient = user.role === 'patient';
  const isMatchingTenant = hospital && user.hospitalId === hospital.id;

  if (!isSuperAdmin && !isPatient && hospital && !isMatchingTenant) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-6">
        <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-slate-800">
          Cross-Tenant Access Forbidden
        </h3>
        <p className="text-slate-500 mt-2 text-xs max-w-md">
          Your credentials belong to hospital <code className="text-red-700 font-mono font-bold">{user.hospitalId}</code>. You are not authorized to view data for <code className="text-teal-700 font-mono font-bold">{hospital.id}</code> ({hospital.name}).
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center space-x-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Switch to Your Assigned Hospital</span>
        </Link>
      </div>
    );
  }

  // 3. Role-Based Check
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-6">
        <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-slate-800">Role Permission Required</h3>
        <p className="text-slate-500 mt-2 text-xs max-w-md">
          This area requires one of the following roles: <strong className="text-slate-700">{allowedRoles.join(', ')}</strong>. Your active session is role: <strong className="text-amber-700 font-mono capitalize">{user.role}</strong>.
        </p>
        <Link
          to={hospital ? `/h/${hospital.slug}` : '/'}
          className="mt-6 inline-flex items-center space-x-2 px-4 py-2 bg-teal-600 text-white rounded-xl text-xs font-bold hover:bg-teal-700 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Dashboard</span>
        </Link>
      </div>
    );
  }

  return <>{children}</>;
};
