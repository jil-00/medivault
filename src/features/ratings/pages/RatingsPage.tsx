import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, MessageSquare, Star, StarHalf } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import { Appointment, Doctor, Rating } from '../../records/types/data-model';
import {
  appointmentsAwaitingRating,
  averageScore,
  fetchCompletedAppointments,
  fetchPatientRatings,
  submitRating,
} from '../services/ratingService';
import { fetchDoctors } from '../../admin/services/adminService';

export const RatingsPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  const [ratings, setRatings] = useState<Rating[]>([]);
  const [pending, setPending] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Map<string, string>>(new Map());
  const [scores, setScores] = useState<Record<string, number>>({});
  const [reviews, setReviews] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const [completed, existing, doctorList] = await Promise.all([
        fetchCompletedAppointments(activeHospitalId, user.uid),
        fetchPatientRatings(activeHospitalId, user.uid),
        fetchDoctors(activeHospitalId),
      ]);
      setRatings(existing);
      setPending(appointmentsAwaitingRating(completed, existing));
      setDoctors(new Map(doctorList.map((d: Doctor) => [d.id, d.name])));
    } finally {
      setIsLoading(false);
    }
  }, [activeHospitalId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (appointment: Appointment) => {
    if (!user) return;
    setError(null);
    const score = scores[appointment.id];
    if (!score) {
      setError('Pick a star rating first.');
      return;
    }
    setBusyId(appointment.id);
    try {
      await submitRating(
        activeHospitalId,
        appointment,
        user.uid,
        score,
        reviews[appointment.id] ?? '',
        true
      );
      setFlash('Thanks — your feedback helps other patients.');
      await load();
    } catch {
      setError('Could not submit your feedback. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const average = averageScore(ratings);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Visit feedback</h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Rate completed consultations at {hospital?.name ?? 'this hospital'}. Reviews are public unless
          you clear the option.
        </p>
      </div>

      {flash && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-semibold text-emerald-800">
          {flash}
        </div>
      )}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] font-semibold text-rose-800 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <p className="text-xs text-slate-400 animate-pulse">Loading feedback...</p>
      ) : (
        <>
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <MessageSquare className="w-4 h-4 text-teal-600" />
              <span>Awaiting your review ({pending.length})</span>
            </h3>
            {pending.length === 0 ? (
              <p className="text-xs text-slate-400">No completed visits left to review.</p>
            ) : (
              <ul className="space-y-3">
                {pending.map((appointment) => (
                  <li key={appointment.id} className="p-3 border border-slate-200 rounded-xl space-y-2">
                    <p className="text-xs font-bold text-slate-800">
                      {doctors.get(appointment.doctorId) ?? appointment.doctorId}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(appointment.appointmentDate).toLocaleDateString()} ·{' '}
                      {appointment.appointmentNumber}
                    </p>
                    <div className="flex items-center space-x-1">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          aria-label={`${value} star${value > 1 ? 's' : ''}`}
                          onClick={() =>
                            setScores((prev) => ({ ...prev, [appointment.id]: value }))
                          }
                        >
                          <Star
                            className={`w-5 h-5 ${
                              (scores[appointment.id] ?? 0) >= value
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={reviews[appointment.id] ?? ''}
                      onChange={(e) =>
                        setReviews((prev) => ({ ...prev, [appointment.id]: e.target.value }))
                      }
                      rows={2}
                      placeholder="What went well? (optional)"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                    />
                    <button
                      type="button"
                      disabled={busyId === appointment.id}
                      onClick={() => void handleSubmit(appointment)}
                      className="px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg"
                    >
                      {busyId === appointment.id ? 'Submitting...' : 'Submit feedback'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <StarHalf className="w-4 h-4 text-amber-500" />
              <span>Your past reviews ({ratings.length})</span>
            </h3>
            {ratings.length === 0 ? (
              <p className="text-xs text-slate-400">No reviews yet.</p>
            ) : (
              <>
                {average !== null && (
                  <p className="text-[11px] text-slate-500">
                    You rate this hospital <strong className="text-slate-800">{average} / 5</strong> on
                    average.
                  </p>
                )}
                <ul className="space-y-2">
                  {ratings.map((rating) => (
                    <li key={rating.id} className="p-3 bg-slate-50 rounded-xl">
                      <p className="text-[11px] font-bold text-slate-800">
                        {doctors.get(rating.doctorId) ?? rating.doctorId} · {rating.score}/5
                      </p>
                      {rating.reviewText && (
                        <p className="text-[11px] text-slate-600 mt-1">{rating.reviewText}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
};
