import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, PhoneCall, AlertTriangle, User, LogOut, LogIn } from 'lucide-react';
import { useHospital } from '../../contexts/HospitalContext';
import { useAuth } from '../../contexts/AuthContext';

export const Header: React.FC = () => {
  const { hospital } = useHospital();
  const { user, logout } = useAuth();

  const hospitalName = hospital?.name ?? 'MediVault Health';
  const emergencyNumber = hospital?.emergencyNumber ?? '112';
  const timezone = hospital?.timezone ?? 'Asia/Kolkata (UTC+5:30)';
  const primaryColor = hospital?.primaryColor ?? '#0d9488';
  const tenantAuthPath = hospital ? `/h/${hospital.slug}/auth` : '/';

  return (
    <div className="sticky top-0 z-20 flex flex-col">
      {/* Universal Medical Safety Alert Banner */}
      <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-between border-b border-amber-600 shadow-sm">
        <div className="flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-slate-950 shrink-0" />
          <span>
            <strong>NOT FOR EMERGENCIES:</strong> This portal handles scheduled OPD and health records. For acute or life-threatening medical emergencies, dial{' '}
            <a
              href={`tel:${emergencyNumber}`}
              className="underline font-bold hover:text-white transition-colors"
            >
              {emergencyNumber}
            </a>{' '}
            or 112 immediately.
          </span>
        </div>
        <div className="hidden md:flex items-center space-x-1 bg-red-600 text-white px-2 py-0.5 rounded text-[11px] font-bold">
          <PhoneCall className="w-3 h-3" />
          <span>EMERGENCY: {emergencyNumber}</span>
        </div>
      </div>

      {/* Main Tenant Navigation Bar */}
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          {hospital?.logo ? (
            <img
              src={hospital.logo}
              alt={hospitalName}
              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shadow-sm"
            />
          ) : (
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white shadow-sm font-bold text-base"
              style={{ backgroundColor: primaryColor }}
            >
              {hospitalName.charAt(0)}
            </div>
          )}
          <div>
            <h1 className="font-bold text-slate-800 text-base leading-tight">
              {hospitalName}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Powered by MediVault Multi-Tenant
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {/* Emergency Direct Call Button */}
          <a
            href={`tel:${emergencyNumber}`}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 transition-colors"
            title={`Call Emergency Line: ${emergencyNumber}`}
          >
            <PhoneCall className="w-3.5 h-3.5 text-red-600" />
            <span className="hidden sm:inline">Emergency:</span>
            <span>{emergencyNumber}</span>
          </a>

          {user ? (
            <>
              {/* Role Badge */}
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize border"
                style={{
                  backgroundColor: `${primaryColor}15`,
                  color: primaryColor,
                  borderColor: `${primaryColor}30`,
                }}
              >
                {user.role}
              </span>

              {/* Notifications */}
              <button
                type="button"
                aria-label="View notifications"
                className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
              >
                <Bell className="w-5 h-5" />
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: primaryColor }}
                />
              </button>

              {/* User Profile & Sign Out */}
              <div className="flex items-center space-x-3 border-l border-slate-200 pl-4">
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                  <User className="w-4 h-4" />
                </div>
                <div className="hidden lg:block text-left">
                  <p className="text-xs font-semibold text-slate-700 leading-tight">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[10px] text-slate-400">{timezone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => logout()}
                  title="Sign out of hospital session"
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <Link
              to={tenantAuthPath}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
              style={{ backgroundColor: primaryColor }}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In / Register</span>
            </Link>
          )}
        </div>
      </header>
    </div>
  );
};
