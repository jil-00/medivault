import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  ShieldCheck,
  PhoneCall,
  Clock,
  ArrowRight,
  MapPin,
  Banknote,
  AlertTriangle,
} from 'lucide-react';
import { DEMO_HOSPITALS } from './data/demoHospitals';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';

export const HospitalDirectoryPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-semibold text-center border-b border-amber-600 flex items-center justify-center space-x-2">
        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          <strong>{t('emergency.notForEmergencies')}:</strong>{' '}
          {t('emergency.notice', { number: '112' })}
        </span>
      </div>

      <header className="bg-white border-b border-slate-200 py-6 px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-teal-600 text-white p-2 rounded-xl shadow-sm">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-tight">
                {t('app.name')}
              </h1>
              <p className="text-xs text-slate-500">{t('app.tagline')}</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <LanguageSwitcher />
            <span className="text-xs font-semibold px-3 py-1 bg-slate-100 text-slate-700 rounded-full border border-slate-200">
              {t('directory.tenantDirectory')}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            {t('directory.title')}
          </h2>
          <p className="text-sm text-slate-600">{t('directory.subtitle')}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {DEMO_HOSPITALS.map((hospital) => (
            <div
              key={hospital.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow"
            >
              <div
                className="p-6 text-white"
                style={{ background: `linear-gradient(135deg, ${hospital.primaryColor} 0%, #0f172a 100%)` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center space-x-3 min-w-0">
                    <img
                      src={hospital.logo}
                      alt=""
                      className="w-12 h-12 rounded-xl object-cover border-2 border-white/20 shadow-sm"
                    />
                    <div className="min-w-0">
                      <h3 className="text-xl font-bold truncate">{hospital.name}</h3>
                      <p className="text-xs text-white/80 font-mono">/h/{hospital.slug}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 flex-1 space-y-4">
                <div className="space-y-2 text-xs text-slate-600">
                  <p className="flex items-center space-x-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {hospital.address.street}, {hospital.address.city}, {hospital.address.state}
                    </span>
                  </p>
                  <p className="flex items-center space-x-2">
                    <PhoneCall className="w-4 h-4 text-red-500 shrink-0" aria-hidden="true" />
                    <span>
                      {t('directory.emergencyLine')}:{' '}
                      <strong className="text-red-700 font-mono">{hospital.emergencyNumber}</strong>
                    </span>
                  </p>
                  <p className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {t('directory.timezone')}: {hospital.timezone}
                    </span>
                  </p>
                  <p className="flex items-center space-x-2">
                    <Banknote className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {t('directory.consultation')}: {hospital.consultationFeeDefaults.currency}{' '}
                      {hospital.consultationFeeDefaults.general} /{' '}
                      {hospital.consultationFeeDefaults.specialist}
                    </span>
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-mono">{hospital.primaryColor}</span>
                  <Link
                    to={`/h/${hospital.slug}`}
                    className="inline-flex items-center space-x-1 px-4 py-2 rounded-lg text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                    style={{ backgroundColor: hospital.primaryColor }}
                  >
                    <span>{t('directory.open')}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-slate-100 rounded-xl p-5 border border-slate-200 flex items-center space-x-4">
          <Building2 className="w-8 h-8 text-teal-700 shrink-0" aria-hidden="true" />
          <div className="text-xs text-slate-600">
            <p className="font-bold text-slate-800 text-sm">{t('directory.isolationTitle')}</p>
            <p className="mt-0.5">{t('directory.isolationBody')}</p>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        {t('app.name')} · {t('app.tagline')}
      </footer>
    </div>
  );
};
