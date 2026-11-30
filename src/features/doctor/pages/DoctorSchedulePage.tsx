import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Clock, Coffee, Info, UserX } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import { Doctor } from '../../records/types/data-model';
import {
  type DoctorScheduleConfig,
  fetchDoctorSchedules,
} from '../../admin/services/adminService';
import { fetchAvailableSlots } from '../../appointments/services/bookingService';
import { resolveDoctorProfile } from '../services/consultationService';
import { formatDateInTimeZone } from '../../../lib/timezone';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface DayAvailability {
  date: string;
  dayOfWeek: number;
  availableSlots: number;
}

export const DoctorSchedulePage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();

  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';
  const timeZone = hospital?.timezone || 'Asia/Kolkata';

  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [schedules, setSchedules] = useState<DoctorScheduleConfig[]>([]);
  const [days, setDays] = useState<DayAvailability[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const profile = await resolveDoctorProfile(activeHospitalId, user.uid, user.email);
      setDoctor(profile);
      if (!profile) {
        setSchedules([]);
        setDays([]);
        return;
      }

      const weekly = await fetchDoctorSchedules(activeHospitalId, profile.id);
      setSchedules([...weekly].sort((a, b) => a.dayOfWeek - b.dayOfWeek));

      const upcoming: DayAvailability[] = [];
      for (let offset = 0; offset < 7; offset++) {
        const date = new Date(Date.now() + offset * 24 * 60 * 60 * 1000);
        const dateStr = formatDateInTimeZone(date, timeZone);
        const dayOfWeek = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
        const consulting = weekly.some((s) => s.dayOfWeek === dayOfWeek && s.isAvailable);
        const slots = consulting
          ? await fetchAvailableSlots(activeHospitalId, profile.id, dateStr)
          : [];
        upcoming.push({ date: dateStr, dayOfWeek, availableSlots: slots.length });
      }
      setDays(upcoming);
    } finally {
      setIsLoading(false);
    }
  }, [activeHospitalId, timeZone, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const formatDay = (dateStr: string): string =>
    new Date(`${dateStr}T12:00:00Z`).toLocaleDateString([], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">OPD Schedule</h2>
        <p className="text-xs sm:text-sm text-slate-500">
          {doctor
            ? `${doctor.name} · ${doctor.roomNumber ?? 'OPD'} · ${timeZone}`
            : 'Weekly shifts, break windows and slot availability'}
        </p>
      </div>

      {isLoading ? (
        <p className="text-xs text-slate-400 animate-pulse">Loading schedule...</p>
      ) : !doctor ? (
        <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start space-x-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            No doctor profile is linked to this account at {hospital?.name ?? 'this hospital'}, so
            there is no personal OPD schedule to show. Sign in with a doctor account.
          </span>
        </div>
      ) : (
        <>
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-teal-600" />
              <span>Weekly Working Hours</span>
            </h3>

            <ul className="divide-y divide-slate-100">
              {[1, 2, 3, 4, 5, 6, 0].map((dayOfWeek) => {
                const schedule = schedules.find((s) => s.dayOfWeek === dayOfWeek);
                if (!schedule) {
                  return (
                    <li
                      key={dayOfWeek}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                    >
                      <span className="text-xs font-bold text-slate-800 w-24">
                        {DAY_NAMES[dayOfWeek]}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400 flex items-center space-x-1">
                        <UserX className="w-3 h-3" />
                        <span>No OPD configured</span>
                      </span>
                    </li>
                  );
                }

                return (
                  <li
                    key={`${schedule.dayOfWeek}-${schedule.startTime}`}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                  >
                    <span className="text-xs font-bold text-slate-800 w-24">
                      {DAY_NAMES[schedule.dayOfWeek]}
                    </span>
                    {schedule.isAvailable ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                        <span className="font-mono">
                          {schedule.startTime} – {schedule.endTime}
                        </span>
                        {schedule.breakStartTime && schedule.breakEndTime && (
                          <span className="flex items-center space-x-1 text-amber-700">
                            <Coffee className="w-3 h-3" />
                            <span className="font-mono">
                              Break {schedule.breakStartTime}–{schedule.breakEndTime}
                            </span>
                          </span>
                        )}
                        <span className="text-slate-400">
                          {schedule.slotDurationMinutes} min slots
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-400 flex items-center space-x-1">
                        <UserX className="w-3 h-3" />
                        <span>Not consulting</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <CalendarDays className="w-4 h-4 text-teal-600" />
              <span>Next 7 Days</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {days.map((day) => (
                <div
                  key={day.date}
                  className={`p-3 rounded-xl border text-left ${
                    day.availableSlots > 0
                      ? 'border-teal-200 bg-teal-50/50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <p className="text-[11px] font-bold text-slate-700">{formatDay(day.date)}</p>
                  <p className="text-[10px] text-slate-500">{DAY_NAMES[day.dayOfWeek]}</p>
                  <p
                    className={`text-sm font-black mt-1 ${
                      day.availableSlots > 0 ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  >
                    {day.availableSlots} slots
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
