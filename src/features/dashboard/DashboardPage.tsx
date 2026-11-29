import React from 'react';
import {
  Calendar,
  Users,
  Activity,
  Clock,
  ShieldCheck,
  CheckCircle2,
  PhoneCall,
  MapPin,
  Banknote,
  Languages,
} from 'lucide-react';
import { useHospital } from '../../contexts/HospitalContext';

export const DashboardPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();

  const hospitalName = hospital?.name ?? 'Demo Hospital Tenant';
  const primaryColor = hospital?.primaryColor ?? '#0d9488';
  const currency = hospital?.consultationFeeDefaults.currency ?? 'INR';

  return (
    <div className="space-y-6">
      {/* Top Banner with Dynamic Hospital Branding */}
      <div
        className="text-white rounded-2xl p-6 shadow-sm transition-all"
        style={{
          background: `linear-gradient(135deg, ${primaryColor} 0%, #0f172a 100%)`,
        }}
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-white/80 text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>Multi-Tenant Hospital Workspace</span>
            </div>
            <h2 className="text-2xl font-bold">{hospitalName}</h2>
            {hospital?.address && (
              <p className="text-white/80 text-xs flex items-center space-x-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {hospital.address.street}, {hospital.address.city}, {hospital.address.state}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl text-left sm:text-right border border-white/10">
              <p className="text-[10px] text-white/70 uppercase tracking-wider font-semibold">
                Hospital ID
              </p>
              <p className="text-sm font-mono font-bold">{hospitalId ?? 'hosp_default'}</p>
            </div>

            <div className="bg-red-500/20 backdrop-blur-md px-4 py-2 rounded-xl border border-red-400/30 text-white flex items-center space-x-2">
              <PhoneCall className="w-4 h-4 text-red-300" />
              <div>
                <p className="text-[10px] text-red-200 uppercase font-semibold">Emergency</p>
                <p className="text-xs font-bold font-mono">
                  {hospital?.emergencyNumber ?? '112'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hospital Tenant Specs & Fees */}
      {hospital && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-3">
            <div
              className="p-3 rounded-lg text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Standard Consultation Fee</p>
              <p className="text-lg font-bold text-slate-800">
                {currency} {hospital.consultationFeeDefaults.general}{' '}
                <span className="text-xs font-normal text-slate-500">
                  (Specialist: {currency} {hospital.consultationFeeDefaults.specialist})
                </span>
              </p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-3">
            <div className="p-3 bg-slate-100 text-slate-700 rounded-lg">
              <Languages className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Supported Languages</p>
              <p className="text-sm font-semibold text-slate-800">
                {hospital.languages.join(', ')}
              </p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-3">
            <div className="p-3 bg-slate-100 text-slate-700 rounded-lg">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Configured Timezone</p>
              <p className="text-sm font-semibold text-slate-800 font-mono">
                {hospital.timezone}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* OPD Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div
            className="p-3 rounded-lg"
            style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
          >
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Today's Appointments</p>
            <p className="text-2xl font-bold text-slate-800">24</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">In-Queue Patients</p>
            <p className="text-2xl font-bold text-slate-800">8</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-lg">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Avg Wait Time</p>
            <p className="text-2xl font-bold text-slate-800">12 min</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Completed Consultations</p>
            <p className="text-2xl font-bold text-slate-800">16</p>
          </div>
        </div>
      </div>

      {/* Architecture & Multi-Tenant Compliance Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-base font-bold text-slate-800 mb-4">
          Tenant Isolation & Safety Controls
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-start space-x-3 p-3 bg-slate-50 rounded-lg">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-800">Strict Data Boundary</p>
              <p className="text-xs text-slate-500">
                All appointments and medical records for this hospital carry{' '}
                <code className="text-teal-700 font-semibold">{hospitalId ?? 'tenant'}</code>. Cross-hospital access is rejected by Firestore security rules.
              </p>
            </div>
          </div>

          <div className="flex items-start space-x-3 p-3 bg-slate-50 rounded-lg">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-800">Emergency Protocol</p>
              <p className="text-xs text-slate-500">
                Emergency line <span className="font-bold text-red-600">{hospital?.emergencyNumber}</span> and safety disclaimers are actively surfaced on all views.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
