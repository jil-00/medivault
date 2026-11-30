import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, PhoneCall, AlertTriangle, User, LogOut, LogIn } from 'lucide-react';
import { useHospital } from '../../contexts/HospitalContext';
import { useAuth } from '../../contexts/AuthContext';
import { LanguageSwitcher } from '../common/LanguageSwitcher';

export const Header: React.FC = () => {
  const { hospital } = useHospital();
  const { user, logout } = useAuth();
  const { t } = useTranslation();

  const hospitalName = hospital?.name ?? t('app.name');
  const emergencyNumber = hospital?.emergencyNumber ?? '112';
  const timezone = hospital?.timezone ?? 'Asia/Kolkata';
  const primaryColor = hospital?.primaryColor ?? '#0d9488';
  const tenantAuthPath = hospital ? `/h/${hospital.slug}/auth` : '/';

  return (
    <div className="sticky top-0 z-20 flex flex-col">
      {/* Emergency safety notice: shown on every hospital page */}
      <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-between border-b border-amber-600 shadow-sm">
        <div className="flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-slate-950 shrink-0" aria-hidden="true" />
          <span>
            <strong>{t('emergency.notForEmergencies')}:</strong>{' '}
            {t('emergency.notice', { number: emergencyNumber })}{' '}
            <a
              href={`tel:${emergencyNumber}`}
              className="underline font-bold hover:text-white transition-colors"
            >
              {emergencyNumber}
            </a>
          </span>
        </div>
        <div className="hidden md:flex items-center space-x-1 bg-red-600 text-white px-2 py-0.5 rounded text-[11px] font-bold">
          <PhoneCall className="w-3 h-3" aria-hidden="true" />
          <span>{t('emergency.call', { number: emergencyNumber })}</span>
        </div>
      </div>

      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center space-x-3 min-w-0">
          {hospital?.logo ? (
            <img
              src={hospital.logo}
              alt=""
              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shadow-sm"
            />
          ) : (
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white shadow-sm font-bold text-base"
              style={{ backgroundColor: primaryColor }}
              aria-hidden="true"
            >
              {hospitalName.charAt(0)}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-bold text-slate-800 text-base leading-tight truncate">
              {hospitalName}
            </h1>
            <p className="text-xs text-slate-500 font-medium truncate">{t('app.poweredBy')}</p>
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3">
          <LanguageSwitcher className="hidden sm:inline-flex" />

          <a
            href={`tel:${emergencyNumber}`}
            className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 transition-colors"
            title={t('emergency.call', { number: emergencyNumber })}
          >
            <PhoneCall className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
            <span className="hidden sm:inline">{t('emergency.call', { number: emergencyNumber })}</span>
            <span className="sm:hidden">{emergencyNumber}</span>
          </a>

          {user ? (
            <>
              <span
                className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize border"
                style={{
                  backgroundColor: `${primaryColor}15`,
                  color: primaryColor,
                  borderColor: `${primaryColor}30`,
                }}
              >
                {user.role}
              </span>

              <Link
                to={hospital ? `/h/${hospital.slug}/notifications` : '/'}
                aria-label={t('header.notifications')}
                className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
              >
                <Bell className="w-5 h-5" aria-hidden="true" />
              </Link>

              <div className="flex items-center space-x-2 border-l border-slate-200 pl-2 sm:pl-3">
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                  <User className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="hidden lg:block text-left">
                  <p className="text-xs font-semibold text-slate-700 leading-tight max-w-[140px] truncate">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[10px] text-slate-400">{timezone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title={t('header.signOut')}
                  aria-label={t('header.signOut')}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <Link
              to={tenantAuthPath}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
              style={{ backgroundColor: primaryColor }}
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('header.signIn')}</span>
            </Link>
          )}
        </div>
      </header>
    </div>
  );
};
