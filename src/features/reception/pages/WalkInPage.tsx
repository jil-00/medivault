import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, UserPlus } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { Doctor, Slot } from '../../records/types/data-model';
import {
  fetchOpenSlots,
  fetchReceptionDoctors,
  localDateKey,
  registerWalkIn,
} from '../services/receptionService';
import { toUserMessage } from '../../../lib/errors';

const field =
  'w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500';
const label = 'block text-[11px] font-bold text-slate-700 mb-1';

export const WalkInPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';
  const timeZone = hospital?.timezone || 'Asia/Kolkata';

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(localDateKey(new Date(), timeZone));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotId, setSlotId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [complaint, setComplaint] = useState('');
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ token?: number; reference: string } | null>(null);

  useEffect(() => {
    void (async () => {
      const list = await fetchReceptionDoctors(activeHospitalId);
      setDoctors(list);
      if (list[0]) setDoctorId(list[0].id);
    })();
  }, [activeHospitalId]);

  const loadSlots = useCallback(async () => {
    if (!doctorId || !date) return;
    setIsLoadingSlots(true);
    setSlotId('');
    try {
      setSlots(await fetchOpenSlots(activeHospitalId, doctorId, date));
    } finally {
      setIsLoadingSlots(false);
    }
  }, [activeHospitalId, doctorId, date]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setResult(null);

    const slot = slots.find((s) => s.id === slotId);
    if (!slot || !selectedDoctor) {
      setError('Choose an open slot for the walk-in patient.');
      return;
    }
    if (name.trim().length < 2 || phone.trim().length < 10) {
      setError('Enter the patient name and a reachable mobile number.');
      return;
    }
    if (complaint.trim().length < 2) {
      setError('Record the reason for the visit.');
      return;
    }

    setIsSaving(true);
    try {
      const booked = await registerWalkIn(activeHospitalId, {
        name: name.trim(),
        phone: phone.trim(),
        doctorId: selectedDoctor.id,
        departmentId: selectedDoctor.departmentId,
        slot,
        chiefComplaint: complaint.trim(),
      });
      setResult({ reference: booked.appointment.appointmentNumber });
      setName('');
      setPhone('');
      setComplaint('');
      await loadSlots();
    } catch (err) {
      setError(toUserMessage(err, 'Could not register this walk-in. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
          <UserPlus className="w-5 h-5 text-teal-600" />
          <span>Walk-in Registration</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Register a patient at the counter and reserve the next open slot at{' '}
          {hospital?.name ?? 'this hospital'}.
        </p>
      </div>

      {result && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start space-x-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Walk-in registered.</p>
            <p className="font-mono text-[11px] mt-1">Booking ref: {result.reference}</p>
            <p className="mt-1">Check the patient in from the Check-in desk to issue a token.</p>
          </div>
        </div>
      )}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] font-semibold text-rose-800 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="walkin-name">
              Patient name *
            </label>
            <input
              id="walkin-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={field}
              placeholder="Suresh Kumar"
            />
          </div>
          <div>
            <label className={label} htmlFor="walkin-phone">
              Mobile number *
            </label>
            <input
              id="walkin-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={field}
              placeholder="+919812345678"
            />
          </div>
          <div>
            <label className={label} htmlFor="walkin-doctor">
              Doctor
            </label>
            <select
              id="walkin-doctor"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className={field}
            >
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name} · {doctor.specialization}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="walkin-date">
              Date
            </label>
            <input
              id="walkin-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={field}
            />
          </div>
        </div>

        <div>
          <p className={label}>Open slots</p>
          {isLoadingSlots ? (
            <p className="text-xs text-slate-400 animate-pulse">Loading slots...</p>
          ) : slots.length === 0 ? (
            <p className="text-xs text-slate-500 flex items-center space-x-1">
              <CalendarDays className="w-3.5 h-3.5" />
              <span>No open slots for this doctor on the selected date.</span>
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {slots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSlotId(slot.id)}
                  className={`px-2 py-1.5 text-[11px] font-bold rounded-lg border ${
                    slotId === slot.id
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-teal-400'
                  }`}
                >
                  {new Date(slot.startTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone,
                  })}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className={label} htmlFor="walkin-complaint">
            Reason for visit *
          </label>
          <input
            id="walkin-complaint"
            value={complaint}
            onChange={(e) => setComplaint(e.target.value)}
            className={field}
            placeholder="Fever and sore throat since 2 days"
          />
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-xl"
        >
          {isSaving ? 'Registering...' : 'Register walk-in & book slot'}
        </button>
      </form>
    </div>
  );
};
