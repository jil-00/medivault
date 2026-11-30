import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ShieldCheck,
  User,
  KeyRound,
  Phone,
  ArrowRight,
  Info,
} from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import {
  PatientRegistrationSchema,
  PatientRegistrationInput,
  StaffLoginSchema,
  StaffLoginInput,
} from '../schemas/auth.schema';
import { DPDPConsentModal } from '../components/DPDPConsentModal';

export const AuthPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { loginStaff, loginPatientWithPhone, registerPatient } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'patient-login' | 'patient-register' | 'staff-login'>('patient-login');
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);
  const [phoneStep, setPhoneStep] = useState<'enter-phone' | 'enter-otp'>('enter-phone');
  const [phoneInput, setPhoneInput] = useState('+919876543210');
  const [otpInput, setOtpInput] = useState('123456');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const primaryColor = hospital?.primaryColor ?? '#0d9488';
  const hospitalName = hospital?.name ?? 'MediVault';
  const tenantBasePath = hospital ? `/h/${hospital.slug}` : '/';

  // Patient Registration Form with Zod
  const {
    register: registerPatientField,
    handleSubmit: handlePatientSubmit,
    setValue: setPatientValue,
    watch: watchPatient,
    formState: { errors: patientErrors, isSubmitting: isPatientSubmitting },
  } = useForm<PatientRegistrationInput>({
    resolver: zodResolver(PatientRegistrationSchema),
    defaultValues: {
      fullName: '',
      dateOfBirth: '1995-06-15',
      gender: 'female',
      phone: '+919876543210',
      email: '',
      abhaNumber: '',
      dpdpConsentAccepted: false as unknown as true,
    },
  });

  const consentAccepted = watchPatient('dpdpConsentAccepted');

  // Staff Login Form with Zod
  const {
    register: registerStaffField,
    handleSubmit: handleStaffSubmit,
    formState: { errors: staffErrors, isSubmitting: isStaffSubmitting },
  } = useForm<StaffLoginInput>({
    resolver: zodResolver(StaffLoginSchema),
    defaultValues: {
      email: 'doctor.apollo@medivault.local',
      password: 'password123',
      totpCode: '123456',
    },
  });

  // Handler for Patient Phone Login
  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (phoneStep === 'enter-phone') {
      if (!phoneInput || phoneInput.length < 10) {
        setErrorMessage('Please enter a valid phone number');
        return;
      }
      setPhoneStep('enter-otp');
      return;
    }

    try {
      await loginPatientWithPhone(phoneInput, otpInput, hospitalId || 'hosp_apollo_01');
      navigate(tenantBasePath);
    } catch (err) {
      setErrorMessage((err as Error).message);
    }
  };

  // Handler for Patient Registration
  const onPatientRegisterSubmit = async (data: PatientRegistrationInput) => {
    setErrorMessage(null);
    try {
      await registerPatient(data, hospitalId || 'hosp_apollo_01');
      navigate(tenantBasePath);
    } catch (err) {
      setErrorMessage((err as Error).message);
    }
  };

  // Handler for Staff Sign In
  const onStaffSubmit = async (data: StaffLoginInput) => {
    setErrorMessage(null);
    try {
      await loginStaff(data.email, data.password, data.totpCode);
      navigate(tenantBasePath);
    } catch (err) {
      setErrorMessage((err as Error).message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div
          className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center text-white shadow-md font-extrabold text-xl mb-3"
          style={{ backgroundColor: primaryColor }}
        >
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          {hospitalName}
        </h2>
        <p className="mt-1 text-xs text-slate-500 font-medium">
          Secure Multi-Tenant Healthcare Access
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-10">
          {/* Tab Navigation */}
          <div className="flex border-b border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => {
                setActiveTab('patient-login');
                setErrorMessage(null);
              }}
              className={`flex-1 pb-3 text-xs font-bold transition-colors border-b-2 ${
                activeTab === 'patient-login'
                  ? 'border-teal-600 text-teal-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Patient Sign-In
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('patient-register');
                setErrorMessage(null);
              }}
              className={`flex-1 pb-3 text-xs font-bold transition-colors border-b-2 ${
                activeTab === 'patient-register'
                  ? 'border-teal-600 text-teal-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              New Patient
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('staff-login');
                setErrorMessage(null);
              }}
              className={`flex-1 pb-3 text-xs font-bold transition-colors border-b-2 ${
                activeTab === 'staff-login'
                  ? 'border-teal-600 text-teal-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Hospital Staff (2FA)
            </button>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {errorMessage}
            </div>
          )}

          {/* TAB 1: Patient Login with Phone OTP */}
          {activeTab === 'patient-login' && (
            <form onSubmit={handlePhoneLogin} className="space-y-4">
              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-teal-900 text-xs flex items-start space-x-2">
                <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>
                  Patients log in password-free with mobile verification. In local demo mode, enter code <strong>123456</strong>.
                </span>
              </div>

              {phoneStep === 'enter-phone' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Phone Number
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="+91 9876543210"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Enter 6-Digit Passcode sent to {phoneInput}
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="123456"
                      className="w-full pl-9 pr-3 py-2 text-sm font-mono tracking-widest text-center border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhoneStep('enter-phone')}
                    className="mt-1.5 text-xs text-teal-600 hover:underline"
                  >
                    Change phone number
                  </button>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-bold text-white rounded-xl shadow-sm transition-opacity hover:opacity-95 flex items-center justify-center space-x-2"
                style={{ backgroundColor: primaryColor }}
              >
                <span>{phoneStep === 'enter-phone' ? 'Send Passcode' : 'Verify & Enter'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* TAB 2: Patient Registration with DPDP Act Consent */}
          {activeTab === 'patient-register' && (
            <form onSubmit={handlePatientSubmit(onPatientRegisterSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Legal Name *
                </label>
                <input
                  type="text"
                  {...registerPatientField('fullName')}
                  placeholder="e.g. Ananya Reddy"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
                {patientErrors.fullName && (
                  <p className="text-[11px] text-red-600 mt-1">{patientErrors.fullName.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    {...registerPatientField('dateOfBirth')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                  {patientErrors.dateOfBirth && (
                    <p className="text-[11px] text-red-600 mt-1">{patientErrors.dateOfBirth.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gender *
                  </label>
                  <select
                    {...registerPatientField('gender')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  >
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </select>
                  {patientErrors.gender && (
                    <p className="text-[11px] text-red-600 mt-1">{patientErrors.gender.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Phone *
                  </label>
                  <input
                    type="tel"
                    {...registerPatientField('phone')}
                    placeholder="+91 9876543210"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                  {patientErrors.phone && (
                    <p className="text-[11px] text-red-600 mt-1">{patientErrors.phone.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    {...registerPatientField('email')}
                    placeholder="patient@example.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                  {patientErrors.email && (
                    <p className="text-[11px] text-red-600 mt-1">{patientErrors.email.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ABHA Number (Ayushman Bharat ID - Optional)
                </label>
                <input
                  type="text"
                  {...registerPatientField('abhaNumber')}
                  placeholder="12-3456-7890-1234"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-1">14-digit national health identity</p>
                {patientErrors.abhaNumber && (
                  <p className="text-[11px] text-red-600 mt-1">{patientErrors.abhaNumber.message}</p>
                )}
              </div>

              {/* DPDP Act 2023 Consent Checkbox */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-start space-x-2.5">
                  <input
                    type="checkbox"
                    id="dpdpConsent"
                    checked={consentAccepted}
                    onChange={(e) => setPatientValue('dpdpConsentAccepted', e.target.checked as true, { shouldValidate: true })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <label htmlFor="dpdpConsent" className="text-xs text-slate-700 leading-snug">
                    I consent to the collection and processing of my health information in compliance with the{' '}
                    <button
                      type="button"
                      onClick={() => setIsConsentModalOpen(true)}
                      className="text-teal-700 font-bold underline hover:text-teal-900"
                    >
                      DPDP Act, 2023 Notice
                    </button>
                    .
                  </label>
                </div>
                {patientErrors.dpdpConsentAccepted && (
                  <p className="text-[11px] text-red-600">
                    {patientErrors.dpdpConsentAccepted.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isPatientSubmitting}
                className="w-full py-2.5 px-4 text-xs font-bold text-white rounded-xl shadow-sm transition-opacity hover:opacity-95 flex items-center justify-center space-x-2"
                style={{ backgroundColor: primaryColor }}
              >
                <span>Register & Open Medical Locker</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* TAB 3: Staff Login with 2FA TOTP */}
          {activeTab === 'staff-login' && (
            <form onSubmit={handleStaffSubmit(onStaffSubmit)} className="space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-xs flex items-start space-x-2">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  Staff accounts require two-factor authentication (TOTP) and automatic 15-minute inactivity lock out.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Staff Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    {...registerStaffField('email')}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>
                {staffErrors.email && (
                  <p className="text-[11px] text-red-600 mt-1">{staffErrors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    {...registerStaffField('password')}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>
                {staffErrors.password && (
                  <p className="text-[11px] text-red-600 mt-1">{staffErrors.password.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Two-Step Verification (TOTP 6-Digit Code)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  {...registerStaffField('totpCode')}
                  placeholder="123456"
                  className="w-full px-3 py-2 text-sm font-mono tracking-widest text-center border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Enter 6-digit code from your authenticator app (demo default: 123456)
                </p>
                {staffErrors.totpCode && (
                  <p className="text-[11px] text-red-600 mt-1">{staffErrors.totpCode.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isStaffSubmitting}
                className="w-full py-2.5 px-4 text-xs font-bold text-white rounded-xl shadow-sm transition-opacity hover:opacity-95 flex items-center justify-center space-x-2"
                style={{ backgroundColor: primaryColor }}
              >
                <span>Authenticate Staff Session</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Quick Demo Switcher Buttons */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs uppercase font-bold text-slate-400 mb-2.5 tracking-wider">
              Quick Demo Personas:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={async () => {
                  // Sign in the seeded demo patient so the session carries a real token.
                  try {
                    await loginPatientWithPhone('+919876543210', '123456', hospitalId || 'hosp_apollo_01');
                    navigate(tenantBasePath);
                  } catch (err) {
                    setErrorMessage((err as Error).message);
                  }
                }}
                className="p-2 text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
              >
                <p className="text-xs font-bold text-slate-800">Patient</p>
                <p className="text-[10px] text-slate-500">OPD booking</p>
              </button>

              <button
                type="button"
                onClick={async () => {
                  // Real seeded doctor account when emulators are on; simulated otherwise.
                  try {
                    await loginStaff(
                      'doctor.apollo@medivault.local',
                      'password123',
                      '123456'
                    );
                    navigate(tenantBasePath);
                  } catch (err) {
                    setErrorMessage((err as Error).message);
                  }
                }}
                className="p-2 text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
              >
                <p className="text-xs font-bold text-teal-700">Doctor</p>
                <p className="text-[10px] text-slate-500">OPD queue</p>
              </button>

              <button
                type="button"
                onClick={async () => {
                  // Seeded receptionist account: real token, real claims.
                  try {
                    await loginStaff(
                      'reception.apollo@medivault.local',
                      'password123',
                      '123456'
                    );
                    navigate(tenantBasePath);
                  } catch (err) {
                    setErrorMessage((err as Error).message);
                  }
                }}
                className="p-2 text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
              >
                <p className="text-xs font-bold text-blue-700">Receptionist</p>
                <p className="text-[10px] text-slate-500">Check-in</p>
              </button>

              <button
                type="button"
                onClick={async () => {
                  // Seeded hospital admin account: real token, real claims.
                  try {
                    await loginStaff('admin.apollo@medivault.local', 'password123', '123456');
                    navigate(tenantBasePath);
                  } catch (err) {
                    setErrorMessage((err as Error).message);
                  }
                }}
                className="p-2 text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
              >
                <p className="text-xs font-bold text-purple-700">Admin</p>
                <p className="text-[10px] text-slate-500">Tenant settings</p>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* DPDP Act 2023 Consent Modal */}
      <DPDPConsentModal
        isOpen={isConsentModalOpen}
        onClose={() => setIsConsentModalOpen(false)}
        onAccept={() => setPatientValue('dpdpConsentAccepted', true, { shouldValidate: true })}
      />
    </div>
  );
};
