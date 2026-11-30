import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, TicketCheck, UserX } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { Appointment } from '../../records/types/data-model';
import { fetchDoctors } from '../../admin/services/adminService';
import {
  checkInAppointment,
  fetchTodayAppointments,
  markNoShow,
  nextTokenNumber,
  sortByQueuePosition,
} from '../services/receptionService';
import { fetchPatientNames, patientLabel } from '../../patients/services/patientService';

export const CheckInPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';
  const timeZone = hospital?.timezone || 'Asia/Kolkata';

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [doctorNames, setDoctorNames] = useState<Map<string, string>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await fetchTodayAppointments(activeHospitalId, timeZone);
      setAppointments(list);
      const [patientMap, doctors] = await Promise.all([
        fetchPatientNames(activeHospitalId, list.map((a) => a.patientId)),
        fetchDoctors(activeHospitalId),
      ]);
      setNames(patientMap);
      setDoctorNames(new Map(doctors.map((d) => [d.id, d.name])));
    } finally {
      setIsLoading(false);
    }
  }, [activeHospitalId, timeZone]);

  useEffect(() => {
    void load();
  }, [load]);

  const waiting = useMemo(
    () => sortByQueuePosition(appointments.filter((a) => a.status === 'booked')),
    [appointments]
  );
  const inQueue = useMemo(
    () => sortByQueuePosition(appointments.filter((a) => a.status === 'checkedIn')),
    [appointments]
  );
  const done = useMemo(
    () => appointments.filter((a) => a.status === 'completed' || a.status === 'noShow'),
    [appointments]
  );

  const handleCheckIn = async (appointment: Appointment) => {
    setError(null);
    setBusyId(appointment.id);
    try {
      const token = nextTokenNumber(inQueue);
      await checkInAppointment(activeHospitalId, appointment, token);
      setFlash(`Token ${token} issued for ${patientLabel(appointment.patientId, names)}.`);
      await load();
    } catch {
      setError('Could not check this patient in. Try again.');
    } finally {
      setBusyId(null);
    }
  };

  const handleNoShow = async (appointment: Appointment) => {
    setError(null);
    setBusyId(appointment.id);
    try {
      await markNoShow(activeHospitalId, appointment);
      await load();
    } catch {
      setError('Could not mark the appointment as no-show.');
    } finally {
      setBusyId(null);
    }
  };

  const row = (appointment: Appointment) => (
    <li
      key={appointment.id}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border border-slate-200 rounded-xl bg-white"
    >
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-bold text-slate-800">
          {patientLabel(appointment.patientId, names)}
          {appointment.tokenNumber && (
            <span className="ml-2 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
              Token {appointment.tokenNumber}
            </span>
          )}
        </p>
        <p className="text-[11px] text-slate-500">
          {new Date(appointment.appointmentDate).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            timeZone,
          })}{' '}
          · {doctorNames.get(appointment.doctorId) ?? appointment.doctorId} ·{' '}
          {appointment.appointmentNumber}
        </p>
        <p className="text-[11px] text-slate-500 truncate">{appointment.chiefComplaint}</p>
      </div>
      {(appointment.status === 'booked' || appointment.status === 'checkedIn') && (
        <div className="flex items-center space-x-2 shrink-0">
          {appointment.status === 'booked' && (
            <>
              <button
                type="button"
                disabled={busyId === appointment.id}
                onClick={() => void handleCheckIn(appointment)}
                className="px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg flex items-center space-x-1"
              >
                <TicketCheck className="w-3.5 h-3.5" />
                <span>Check in</span>
              </button>
              <button
                type="button"
                disabled={busyId === appointment.id}
                onClick={() => void handleNoShow(appointment)}
                className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg flex items-center space-x-1"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>No-show</span>
              </button>
            </>
          )}
          {appointment.status === 'checkedIn' && (
            <span className="text-[11px] font-bold text-emerald-700 flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>In queue</span>
            </span>
          )}
        </div>
      )}
    </li>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          OPD Check-in Desk
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Check booked patients in, issue a queue token and keep the doctor queue accurate for{' '}
          {hospital?.name ?? 'this hospital'}.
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
        <p className="text-xs text-slate-400 animate-pulse">Loading today&apos;s desk...</p>
      ) : (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-teal-600" />
              <span>Awaiting check-in ({waiting.length})</span>
            </h3>
            {waiting.length === 0 ? (
              <p className="text-xs text-slate-400">No booked patients left for today.</p>
            ) : (
              <ul className="space-y-2">{waiting.map(row)}</ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <TicketCheck className="w-4 h-4 text-teal-600" />
              <span>In queue ({inQueue.length})</span>
            </h3>
            {inQueue.length === 0 ? (
              <p className="text-xs text-slate-400">Nobody in the queue yet.</p>
            ) : (
              <ul className="space-y-2">{inQueue.map(row)}</ul>
            )}
          </section>

          {done.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Closed today ({done.length})
              </h3>
              <ul className="space-y-2">{done.map(row)}</ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
