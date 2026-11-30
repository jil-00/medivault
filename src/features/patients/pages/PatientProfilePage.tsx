import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, IdCard, Loader2, Save, ShieldCheck } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import {
  PatientProfileInput,
  PatientProfileSchema,
  fetchPatientProfile,
  savePatientProfile,
} from '../services/patientService';

const EMPTY: PatientProfileInput = {
  name: '',
  phone: '',
  dateOfBirth: '',
  gender: 'female',
  bloodGroup: 'unknown',
  address: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  allergies: '',
  abhaNumber: '',
};

const field =
  'w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500';
const label = 'block text-[11px] font-bold text-slate-700 mb-1';

export const PatientProfilePage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();

  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  const [form, setForm] = useState<PatientProfileInput>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const profile = await fetchPatientProfile(activeHospitalId, user.uid);
      if (profile) {
        setForm({
          name: profile.name || user.displayName || '',
          phone: profile.phone ?? '',
          dateOfBirth: profile.dateOfBirth ?? '',
          gender: profile.gender ?? 'female',
          bloodGroup: profile.bloodGroup ?? 'unknown',
          address: profile.address ?? '',
          emergencyContactName: profile.emergencyContactName ?? '',
          emergencyContactPhone: profile.emergencyContactPhone ?? '',
          allergies: profile.allergies ?? '',
          abhaNumber: profile.abhaNumber ?? '',
        });
      } else {
        setForm((prev) => ({
          ...prev,
          name: user.displayName ?? '',
          phone: user.phoneNumber ?? '',
        }));
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeHospitalId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const update = <K extends keyof PatientProfileInput>(key: K, value: PatientProfileInput[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setMessage(null);

    const parsed = PatientProfileSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the highlighted fields.');
      return;
    }

    setIsSaving(true);
    try {
      await savePatientProfile(activeHospitalId, user.uid, user.email, parsed.data);
      setMessage('Profile saved. Staff will now see this name on your visits.');
    } catch {
      setError('Could not save the profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
          <IdCard className="w-5 h-5 text-teal-600" />
          <span>Patient Profile</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Your identity at {hospital?.name ?? 'this hospital'}. It is never shared with another
          hospital.
        </p>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-semibold text-emerald-800 flex items-start space-x-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] font-semibold text-rose-800 flex items-start space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <p className="text-xs text-slate-400 animate-pulse">Loading profile...</p>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="profile-name">
                Full name *
              </label>
              <input
                id="profile-name"
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                className={field}
                placeholder="Ananya Reddy"
              />
            </div>
            <div>
              <label className={label} htmlFor="profile-phone">
                Mobile number *
              </label>
              <input
                id="profile-phone"
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                className={field}
                placeholder="+919876543210"
              />
            </div>
            <div>
              <label className={label} htmlFor="profile-dob">
                Date of birth
              </label>
              <input
                id="profile-dob"
                type="date"
                value={form.dateOfBirth ?? ''}
                onChange={(e) => update('dateOfBirth', e.target.value)}
                className={field}
              />
            </div>
            <div>
              <label className={label} htmlFor="profile-gender">
                Gender
              </label>
              <select
                id="profile-gender"
                value={form.gender ?? 'female'}
                onChange={(e) => update('gender', e.target.value as PatientProfileInput['gender'])}
                className={field}
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className={label} htmlFor="profile-blood">
                Blood group
              </label>
              <select
                id="profile-blood"
                value={form.bloodGroup ?? 'unknown'}
                onChange={(e) =>
                  update('bloodGroup', e.target.value as PatientProfileInput['bloodGroup'])
                }
                className={field}
              >
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'].map((g) => (
                  <option key={g} value={g}>
                    {g === 'unknown' ? 'Not known' : g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="profile-abha">
                ABHA number (optional)
              </label>
              <input
                id="profile-abha"
                value={form.abhaNumber ?? ''}
                onChange={(e) => update('abhaNumber', e.target.value)}
                className={field}
                placeholder="14 digits"
                inputMode="numeric"
              />
            </div>
          </div>

          <div>
            <label className={label} htmlFor="profile-address">
              Address
            </label>
            <input
              id="profile-address"
              value={form.address ?? ''}
              onChange={(e) => update('address', e.target.value)}
              className={field}
              placeholder="House, street, city"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="profile-ec-name">
                Emergency contact name
              </label>
              <input
                id="profile-ec-name"
                value={form.emergencyContactName ?? ''}
                onChange={(e) => update('emergencyContactName', e.target.value)}
                className={field}
              />
            </div>
            <div>
              <label className={label} htmlFor="profile-ec-phone">
                Emergency contact number
              </label>
              <input
                id="profile-ec-phone"
                value={form.emergencyContactPhone ?? ''}
                onChange={(e) => update('emergencyContactPhone', e.target.value)}
                className={field}
              />
            </div>
          </div>

          <div>
            <label className={label} htmlFor="profile-allergies">
              Known allergies
            </label>
            <textarea
              id="profile-allergies"
              value={form.allergies ?? ''}
              onChange={(e) => update('allergies', e.target.value)}
              rows={2}
              className={field}
              placeholder="Penicillin, sulfa drugs..."
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <p className="text-[11px] text-slate-400 flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Stored only in {hospital?.name ?? 'this hospital'}</span>
            </p>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-xl flex items-center space-x-2"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{isSaving ? 'Saving...' : 'Save profile'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
