import React, { useCallback, useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  RotateCcw,
  CalendarPlus,
  Ban,
  AlertCircle,
  FileText,
  CalendarX2,
} from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import { Appointment, Doctor, Slot } from '../../records/types/data-model';
import {
  fetchPatientAppointments,
  fetchAvailableSlots,
  rescheduleAppointmentAtomic,
  cancelAppointmentWithPolicy,
} from '../services/bookingService';
import { downloadIcsFile } from '../services/calendarService';
import { fetchDoctors } from '../../admin/services/adminService';

export const MyAppointmentsPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  // Tabs: 'upcoming' | 'past'
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctorsMap, setDoctorsMap] = useState<Record<string, Doctor>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [notification, setNotification] = useState<string | null>(null);
  const [errorModalMsg, setErrorModalMsg] = useState<string | null>(null);

  // Reschedule Modal
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(
    new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().split('T')[0] ?? ''
  );
  const [availableSlots, setAvailableSlots] = useState<Slot[]>([]);
  const [newSelectedSlotId, setNewSelectedSlotId] = useState<string>('');
  const [isRescheduling, setIsRescheduling] = useState(false);

  // Cancel Modal
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('Schedule conflict');
  const [isCancelling, setIsCancelling] = useState(false);

  const loadAppointmentsAndDoctors = useCallback(async () => {
    setIsLoading(true);
    const patientId = user?.uid || 'pat_demo_guest';

    try {
      const [list, docList] = await Promise.all([
        fetchPatientAppointments(activeHospitalId, patientId),
        fetchDoctors(activeHospitalId),
      ]);
      setAppointments(list);
      const map: Record<string, Doctor> = {};
      docList.forEach((d) => {
        map[d.id] = d;
      });
      setDoctorsMap(map);
    } finally {
      setIsLoading(false);
    }
  }, [activeHospitalId, user]);

  useEffect(() => {
    void loadAppointmentsAndDoctors();
  }, [loadAppointmentsAndDoctors]);

  const cutoffHours = hospital?.cancellationPolicy?.cutoffHours ?? 2;

  // Filter into Upcoming vs Past
  const now = Date.now();
  const upcomingAppointments = appointments.filter((a) => {
    if (a.status === 'cancelled') return false;
    const t = new Date(a.appointmentDate).getTime();
    return t >= now && a.status === 'booked';
  });

  const pastAppointments = appointments.filter((a) => {
    if (a.status === 'cancelled') return true;
    const t = new Date(a.appointmentDate).getTime();
    return t < now || a.status !== 'booked';
  });

  const displayedList = activeTab === 'upcoming' ? upcomingAppointments : pastAppointments;

  // Format time in tenant timezone
  const formatTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: hospital?.timezone || 'Asia/Kolkata',
    });
  };

  // Open Reschedule Modal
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
    setIsRescheduling(true);

    try {
      const updated = await rescheduleAppointmentAtomic(
        activeHospitalId,
        rescheduleTarget.id,
        newSelectedSlotId
      );

      setAppointments((prev) =>
        prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a))
      );

      setNotification(
        `Appointment successfully rescheduled to ${new Date(updated.appointmentDate).toLocaleDateString()} at ${formatTime(updated.appointmentDate)}.`
      );
      setRescheduleTarget(null);
    } catch (err) {
      setErrorModalMsg(err instanceof Error ? err.message : 'Failed to reschedule appointment.');
    } finally {
      setIsRescheduling(false);
    }
  };

  const handleExecuteCancel = async () => {
    if (!cancelTarget) return;
    setErrorModalMsg(null);
    setIsCancelling(true);

    try {
      const updated = await cancelAppointmentWithPolicy(
        activeHospitalId,
        cancelTarget.id,
        cancelReason,
        false,
        user?.uid
      );

      setAppointments((prev) =>
        prev.map((a) => (a.id === updated.id ? { ...a, status: 'cancelled' } : a))
      );

      setNotification(`Appointment ${cancelTarget.appointmentNumber} has been cancelled.`);
      setCancelTarget(null);
    } catch (err) {
      setErrorModalMsg(
        err instanceof Error ? err.message : 'Cancellation rejected by hospital policy.'
      );
    } finally {
      setIsCancelling(false);
    }
  };

  // Download .ics calendar event
  const handleDownloadCalendar = (appt: Appointment, method: 'REQUEST' | 'CANCEL' = 'REQUEST') => {
    const doc = doctorsMap[appt.doctorId];
    downloadIcsFile({
      appointment: appt,
      doctor: doc,
      hospital: hospital || undefined,
      method,
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header & Tabs */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              My Appointments
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Manage your upcoming consultations, add to calendar, reschedule, or cancel bookings in {hospital?.name}.
            </p>
          </div>

          {/* Tab Pill Selector */}
          <div className="flex items-center space-x-1.5 p-1 bg-slate-100 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('upcoming')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'upcoming'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Upcoming ({upcomingAppointments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('past')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'past'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Past & Cancelled ({pastAppointments.length})
            </button>
          </div>
        </div>

        {notification && (
          <div className="mt-4 p-3.5 bg-teal-50 border border-teal-200 rounded-xl text-xs font-semibold text-teal-800 flex items-center justify-between">
            <span>{notification}</span>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className="text-teal-600 hover:text-teal-800 font-bold ml-2"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Appointment Cards List */}
      <div className="space-y-3.5">
        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-400 animate-pulse">
            Loading consultation records...
          </div>
        ) : displayedList.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-3">
            <FileText className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-700">
              No {activeTab === 'upcoming' ? 'Upcoming' : 'Past'} Appointments Found
            </p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {activeTab === 'upcoming'
                ? 'You do not have any active upcoming OPD consultations scheduled at this hospital.'
                : 'No historical consultation or cancellation records recorded yet.'}
            </p>
          </div>
        ) : (
          displayedList.map((appt) => {
            const apptDate = new Date(appt.appointmentDate);
            const isUpcoming = appt.status === 'booked';
            const isCancelled = appt.status === 'cancelled';
            const hoursToAppt = (apptDate.getTime() - Date.now()) / (1000 * 60 * 60);
            const canCancelByPolicy = hoursToAppt >= cutoffHours;
            const doctor = doctorsMap[appt.doctorId];

            return (
              <div
                key={appt.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-xs text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded">
                      Ref: {appt.appointmentNumber}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        isUpcoming
                          ? 'bg-teal-50 text-teal-700 border border-teal-200'
                          : isCancelled
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {appt.status}
                    </span>
                    {appt.sequence && appt.sequence > 0 ? (
                      <span className="text-[10px] font-semibold text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                        Rescheduled ({appt.sequence}x)
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-800">
                      {doctor?.name || 'Consultant Physician'}
                    </h4>
                    <p className="text-xs text-slate-500 truncate">
                      {doctor?.specialization || 'Clinical Department'} • Reason:{' '}
                      <span className="font-medium text-slate-700">{appt.chiefComplaint}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span className="flex items-center space-x-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{apptDate.toLocaleDateString()}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{formatTime(appt.appointmentDate)} ({hospital?.timezone || 'IST'})</span>
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Add to Calendar (.ics) */}
                  {isUpcoming && (
                    <button
                      type="button"
                      onClick={() => handleDownloadCalendar(appt, 'REQUEST')}
                      className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center space-x-1.5"
                      title="Download RFC 5545 iCalendar event for Google / Outlook / Apple Calendar"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-slate-600" />
                      <span>Add to Calendar</span>
                    </button>
                  )}

                  {/* Reschedule Button */}
                  {isUpcoming && (
                    <button
                      type="button"
                      onClick={() => handleOpenReschedule(appt)}
                      className="px-3 py-1.5 text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-xl transition-colors flex items-center space-x-1 border border-teal-200"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reschedule</span>
                    </button>
                  )}

                  {/* Cancel Button */}
                  {isUpcoming && (
                    <button
                      type="button"
                      disabled={!canCancelByPolicy}
                      onClick={() => {
                        setCancelTarget(appt);
                        setErrorModalMsg(null);
                      }}
                      title={
                        !canCancelByPolicy
                          ? `Cannot cancel within ${cutoffHours} hours of appointment`
                          : 'Cancel booking'
                      }
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors border ${
                        canCancelByPolicy
                          ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200'
                          : 'text-slate-400 bg-slate-100 border-slate-200 cursor-not-allowed opacity-60'
                      }`}
                    >
                      {canCancelByPolicy ? 'Cancel' : `Locked (<${cutoffHours}h)`}
                    </button>
                  )}

                  {/* Download Cancellation .ics for already cancelled appointments */}
                  {isCancelled && (
                    <button
                      type="button"
                      onClick={() => handleDownloadCalendar(appt, 'CANCEL')}
                      className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors flex items-center space-x-1 border border-rose-200"
                      title="Download METHOD:CANCEL calendar update"
                    >
                      <CalendarX2 className="w-3.5 h-3.5" />
                      <span>Download Cancellation (.ics)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* =================================================================== */}
      {/* MODAL: RESCHEDULE APPOINTMENT */}
      {/* =================================================================== */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-xl space-y-4 border border-slate-100 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <RotateCcw className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-black text-slate-900">
                  Reschedule Appointment {rescheduleTarget.appointmentNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            </div>

            {errorModalMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorModalMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Select New Consultation Date
              </label>
              <input
                type="date"
                value={rescheduleDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => handleDateChangeForReschedule(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Choose New Available Slot ({availableSlots.length} open)
              </label>
              {availableSlots.length === 0 ? (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                  No slots available on this date.
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto p-1">
                  {availableSlots.map((slot) => {
                    const isSelected = newSelectedSlotId === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setNewSelectedSlotId(slot.id)}
                        className={`py-2 px-1 text-center rounded-xl text-xs font-mono font-bold transition-all ${
                          isSelected
                            ? 'bg-teal-600 text-white shadow-sm ring-2 ring-teal-600/30'
                            : 'bg-slate-50 hover:bg-teal-50 hover:text-teal-700 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {formatTime(slot.startTime)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                disabled={isRescheduling || !newSelectedSlotId}
                onClick={handleExecuteReschedule}
                className="px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl shadow-sm transition-all"
              >
                {isRescheduling ? 'Rescheduling...' : 'Confirm Reschedule'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CANCEL APPOINTMENT */}
      {/* =================================================================== */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl space-y-4 border border-slate-100 animate-in fade-in duration-200">
            <div className="flex items-center space-x-2 text-rose-600">
              <Ban className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-black text-slate-900">
                Cancel Appointment {cancelTarget.appointmentNumber}
              </h3>
            </div>

            {errorModalMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorModalMsg}</span>
              </div>
            )}

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 space-y-1">
              <p className="font-bold">Hospital Cancellation Policy:</p>
              <p>
                Cancellations are accepted up to {cutoffHours} hours prior to scheduled consultation. Once cancelled, your slot will be released back to the general OPD pool.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Reason for Cancellation
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="Schedule conflict">Schedule conflict</option>
                <option value="Symptoms improved">Symptoms improved</option>
                <option value="Booked another specialist">Booked another specialist</option>
                <option value="Transportation / Personal emergency">Transportation / Personal emergency</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                disabled={isCancelling}
                onClick={handleExecuteCancel}
                className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl shadow-sm transition-all"
              >
                {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
