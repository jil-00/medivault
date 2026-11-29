import React from 'react';
import { Link } from 'react-router-dom';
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

export const HospitalDirectoryPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Universal Emergency Header Notice */}
      <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-semibold text-center border-b border-amber-600 flex items-center justify-center space-x-2">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>
          <strong>NOT FOR EMERGENCIES:</strong> MediVault is an outpatient appointment & health records platform. For acute medical emergencies, call national emergency 112 immediately.
        </span>
      </div>

      {/* Main Header */}
      <header className="bg-white border-b border-slate-200 py-6 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-teal-600 text-white p-2 rounded-xl shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-tight">
                MediVault Multi-Tenant System
              </h1>
              <p className="text-xs text-slate-500">
                Production-Grade Hospital Appointments & Health Records
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold px-3 py-1 bg-slate-100 text-slate-700 rounded-full border border-slate-200">
            Tenant Directory
          </span>
        </div>
      </header>

      {/* Directory Hero */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Select a Hospital Tenant
          </h2>
          <p className="text-sm text-slate-600">
            Each hospital operates as a fully isolated tenant with customized branding, emergency hotlines, working hours, and separate patient databases.
          </p>
        </div>

        {/* Hospital Tenant Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {DEMO_HOSPITALS.map((hospital) => (
            <div
              key={hospital.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow"
            >
              <div
                className="p-6 text-white"
                style={{
                  background: `linear-gradient(135deg, ${hospital.primaryColor} 0%, #0f172a 100%)`,
                }}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <img
                      src={hospital.logo}
                      alt={hospital.name}
                      className="w-12 h-12 rounded-xl object-cover border-2 border-white/20 shadow-sm"
                    />
                    <div>
                      <h3 className="text-xl font-bold">{hospital.name}</h3>
                      <p className="text-xs text-white/80 font-mono">
                        /h/{hospital.slug}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono uppercase bg-white/20 px-2.5 py-1 rounded-full font-bold">
                    {hospital.id}
                  </span>
                </div>
              </div>

              <div className="p-6 flex-1 space-y-4">
                <div className="space-y-2 text-xs text-slate-600">
                  <p className="flex items-center space-x-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>
                      {hospital.address.street}, {hospital.address.city}, {hospital.address.state}
                    </span>
                  </p>
                  <p className="flex items-center space-x-2">
                    <PhoneCall className="w-4 h-4 text-red-500 shrink-0" />
                    <span>
                      Emergency Hotline:{' '}
                      <strong className="text-red-700 font-mono">
                        {hospital.emergencyNumber}
                      </strong>
                    </span>
                  </p>
                  <p className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Timezone: {hospital.timezone}</span>
                  </p>
                  <p className="flex items-center space-x-2">
                    <Banknote className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>
                      Consultation: {hospital.consultationFeeDefaults.currency}{' '}
                      {hospital.consultationFeeDefaults.general} (General) /{' '}
                      {hospital.consultationFeeDefaults.currency}{' '}
                      {hospital.consultationFeeDefaults.specialist} (Specialist)
                    </span>
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: hospital.primaryColor }}
                    />
                    <span className="text-xs text-slate-500 font-mono">
                      {hospital.primaryColor}
                    </span>
                  </div>

                  <Link
                    to={`/h/${hospital.slug}`}
                    className="inline-flex items-center space-x-1 px-4 py-2 rounded-lg text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                    style={{ backgroundColor: hospital.primaryColor }}
                  >
                    <span>Open Hospital Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Isolation Guarantee Banner */}
        <div className="bg-slate-100 rounded-xl p-5 border border-slate-200 flex items-center space-x-4">
          <Building2 className="w-8 h-8 text-teal-700 shrink-0" />
          <div className="text-xs text-slate-600">
            <p className="font-bold text-slate-800 text-sm">
              Strict Multi-Tenant Isolation Guarantee
            </p>
            <p className="mt-0.5">
              Patients and staff accessing Apollo Health City cannot query or view any records belonging to Metro Memorial Care. All queries enforce <code className="text-teal-700">where("hospitalId", "==", activeHospitalId)</code>.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        MediVault Multi-Tenant Platform &bull; HIPAA & Data Privacy Compliant
      </footer>
    </div>
  );
};
