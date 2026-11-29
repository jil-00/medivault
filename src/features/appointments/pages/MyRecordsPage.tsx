import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  AlertTriangle,
  FileText,
  RotateCcw,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import { Appointment, Slot } from '../../records/types/data-model';
import {
  fetchPatientAppointments,
  cancelAppointmentWithPolicy,
  rescheduleAppointmentAtomic,
  fetchAvailableSlots,
} from '../services/bookingService';

export const MyRecordsPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();

  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';
  const cutoffHours = hospital?.cancellationPolicy?.cutoffHours ?? 2;
  const primaryColor = hospital?.primaryColor ?? '#0f766e';

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [notification, setNotification] = useState<string | null>(null);
  const [errorModalMsg, setErrorModalMsg] = useState<string | null>(null);

  // Reschedule Modal
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(
    new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().split('T')[0] ?? ''
  );
  const [availableSlots, setAvailableSlots] = useState<Slot[]>([]);
  const [newSelectedSlotId, setNewSelectedSlotId] = useState<string>('');

  // Cancel Modal
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('Schedule conflict');

  useEffect(() => {
    loadAppointments();
  }, [activeHospitalId, user]);

  const loadAppointments = async () => {
    const patientId = user?.uid || 'pat_demo_guest';
    const list = await fetchPatientAppointments(activeHospitalId, patientId);
    setAppointments(list);
  };

  const handleOpenReschedule = async (appt: Appointment) => {
    setRescheduleTarget(appt);
    setErrorModalMsg(null);
    const slots = await fetchAvailableSlots(activeHospitalId, appt.doctorId, rescheduleDate);
    setAvailableSlots(slots);
    if (slots.length > 0 && slots[0]) setNewSelectedSlotId(slots[0].id);
  };

  const handleDateChangeForReschedule = async (dateStr: string) => {
    setRescheduleDate(dateStr);
    if (rescheduleTarget) {
      const slots = await fetchAvailableSlots(activeHospitalId, rescheduleTarget.doctorId, dateStr);
      setAvailableSlots(slots);
      if (slots.length > 0 && slots[0]) setNewSelectedSlotId(slots[0].id);
    }
  };

  const handleExecuteReschedule = async () => {
    if (!rescheduleTarget || !newSelectedSlotId) return;
    setErrorModalMsg(null);
    try {
      await rescheduleAppointmentAtomic(activeHospitalId, rescheduleTarget.id, newSelectedSlotId);
      setRescheduleTarget(null);
      setNotification('Appointment successfully rescheduled with transactional slot allocation.');
      loadAppointments();
    } catch (err) {
      setErrorModalMsg((err as Error).message);
    }
  };

  const handleExecuteCancel = async () => {
    if (!cancelTarget) return;
    setErrorModalMsg(null);
    try {
      await cancelAppointmentWithPolicy(
        activeHospitalId,
        cancelTarget.id,
        cancelReason,
        Boolean(user?.isStaff)
      );
      setCancelTarget(null);
      setNotification('Appointment cancelled and slot released.');
      loadAppointments();
    } catch (err) {
      setErrorModalMsg((err as Error).message);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            My Appointments & Health Records
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            View scheduled consultations, check token status, reschedule, or cancel bookings at{' '}
            <strong className="text-slate-700">{hospital?.name}</strong>.
          </p>
        </div>

        {notification && (
          <div className="flex items-center space-x-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{notification}</span>
          </div>
        )}
      </div>

      {/* Hospital Policy Notice */}
      <div className="flex items-center space-x-2.5 p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-2xl text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          <strong>Hospital Cancellation Policy:</strong> Appointments must be cancelled at least{' '}
          <strong>{cutoffHours} hours</strong> prior to scheduled consultation. Cancellations within{' '}
          {cutoffHours} hours are prohibited to preserve slot availability for urgent patients.
        </span>
      </div>

      {/* Appointments List */}
      <div className="space-y-3">
        {appointments.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-400 space-y-3">
            <FileText className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-700">No Appointments Recorded Yet</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              You do not have any active or past appointments for this hospital tenant. Book your first OPD consultation today!
            </p>
          </div>
        ) : (
          appointments.map((appt) => {
            const apptDate = new Date(appt.appointmentDate);
            const isUpcoming = appt.status === 'booked';
            const hoursToAppt = (apptDate.getTime() - Date.now()) / (1000 * 60 * 60);
            const canCancelByPolicy = hoursToAppt >= cutoffHours;

            return (
              <div
                key={appt.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center space-x-2.5">
                    <span className="font-mono font-bold text-xs text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded">
                      {appt.appointmentNumber}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        appt.status === 'booked'
                          ? 'bg-teal-50 text-teal-700 border border-teal-200'
                          : appt.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {appt.status}
                    </span>
                    <span className="text-xs font-extrabold text-slate-800">
                      Token #{appt.tokenNumber}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-slate-800 truncate">
                    Reason: <span className="font-normal text-slate-600">{appt.chiefComplaint}</span>
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span className="flex items-center space-x-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{apptDate.toLocaleDateString()}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {apptDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Actions for upcoming booked appointments */}
                {isUpcoming && (
                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenReschedule(appt)}
                      className="px-3 py-1.5 text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-xl transition-colors flex items-center space-x-1 border border-teal-200"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reschedule</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canCancelByPolicy}
                      onClick={() => {
                        setCancelTarget(appt);
                        setErrorModalMsg(null);
                      }}
                      title={!canCancelByPolicy ? `Cannot cancel within ${cutoffHours} hours of appointment` : 'Cancel booking'}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors border ${
                        canCancelByPolicy
                          ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200'
                          : 'text-slate-400 bg-slate-100 border-slate-200 cursor-not-allowed opacity-60'
                      }`}
                    >
                      {canCancelByPolicy ? 'Cancel' : 'Locked (<2h)'}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* =================================================================== */}
      {/* MODAL: RESCHEDULE APPOINTMENT */}
      {/* =================================================================== */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                Reschedule Appointment {rescheduleTarget.appointmentNumber}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorModalMsg && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
                {errorModalMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Select New Date:
              </label>
              <input
                type="date"
                value={rescheduleDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => handleDateChangeForReschedule(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-slate-50 focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Available Guaranteed Slots: ({availableSlots.length} open)
              </label>
              {availableSlots.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No available slots on this date.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-36 overflow-y-auto p-1">
                  {availableSlots.map((s) => {
                    const label = new Date(s.startTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const isSel = newSelectedSlotId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setNewSelectedSlotId(s.id)}
                        className={`py-1.5 px-2 text-xs font-bold rounded-xl border ${
                          isSel
                            ? 'bg-teal-700 text-white border-teal-800'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Keep Current
              </button>
              <button
                type="button"
                disabled={availableSlots.length === 0 || !newSelectedSlotId}
                onClick={handleExecuteReschedule}
                className="px-4 py-2 text-xs font-bold text-white rounded-xl shadow-sm"
                style={{ backgroundColor: primaryColor }}
              >
                Confirm Reschedule
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CANCEL APPOINTMENT */}
      {/* =================================================================== */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                Cancel Appointment {cancelTarget.appointmentNumber}
              </h3>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorModalMsg && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorModalMsg}</span>
              </div>
            )}

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/70 text-xs text-amber-900 space-y-1">
              <p className="font-bold">Cancellation Policy Verification:</p>
              <p>
                Appointments can only be cancelled at least {cutoffHours} hours prior to scheduled consultation. Once cancelled, your slot is released back to the hospital schedule.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Reason for Cancellation:
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-slate-50 focus:ring-2 focus:ring-teal-500 focus:outline-none"
              >
                <option value="Schedule conflict">Schedule conflict</option>
                <option value="Symptoms resolved">Symptoms resolved</option>
                <option value="Seeking alternate specialist">Seeking alternate specialist</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                onClick={handleExecuteCancel}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
