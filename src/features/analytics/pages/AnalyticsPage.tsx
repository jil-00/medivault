import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarCheck2, IndianRupee, TrendingUp, Users } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import {
  AnalyticsSnapshot,
  completedRate,
  countByStatus,
  fetchAnalyticsSnapshot,
  revenueByDay,
  topDoctors,
} from '../services/analyticsService';
import { formatInr, totalCollected } from '../../payments/services/paymentService';

export const AnalyticsPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot>({
    appointments: [],
    payments: [],
    doctors: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      try {
        setSnapshot(await fetchAnalyticsSnapshot(activeHospitalId));
      } finally {
        setIsLoading(false);
      }
    })();
  }, [activeHospitalId]);

  const statuses = useMemo(() => countByStatus(snapshot.appointments), [snapshot.appointments]);
  const revenue = useMemo(() => revenueByDay(snapshot.payments), [snapshot.payments]);
  const leaders = useMemo(
    () => topDoctors(snapshot.appointments, snapshot.doctors),
    [snapshot.appointments, snapshot.doctors]
  );
  const maxRevenue = Math.max(1, ...revenue.map((r) => r.total));

  const kpis = [
    {
      label: 'Appointments',
      value: String(snapshot.appointments.length),
      icon: CalendarCheck2,
    },
    { label: 'Completion rate', value: `${completedRate(snapshot.appointments)}%`, icon: TrendingUp },
    { label: 'Revenue', value: formatInr(totalCollected(snapshot.payments)), icon: IndianRupee },
    { label: 'Active doctors', value: String(snapshot.doctors.filter((d) => d.isActive).length), icon: Users },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
          <BarChart3 className="w-5 h-5 text-teal-600" />
          <span>Hospital analytics</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Operational view for {hospital?.name ?? 'this hospital'} — appointments, completion, revenue and
          doctor load.
        </p>
      </div>

      {isLoading ? (
        <p className="text-xs text-slate-400 animate-pulse">Loading analytics...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                <kpi.icon className="w-4 h-4 text-teal-600" />
                <p className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400">
                  {kpi.label}
                </p>
                <p className="text-lg font-black text-slate-900">{kpi.value}</p>
              </div>
            ))}
          </div>

          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Revenue · last 7 days
            </h3>
            <div className="flex items-end justify-between gap-2 h-36">
              {revenue.map((bucket) => (
                <div key={bucket.day} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                  <span className="text-[9px] font-bold text-slate-500">
                    {bucket.total > 0 ? formatInr(bucket.total) : ''}
                  </span>
                  <div
                    className="w-full bg-teal-500/80 rounded-t-md"
                    style={{ height: `${Math.max(4, (bucket.total / maxRevenue) * 100)}%` }}
                    title={`${bucket.day}: ${formatInr(bucket.total)}`}
                  />
                  <span className="text-[10px] text-slate-500">{bucket.day}</span>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Appointment status
              </h3>
              {Object.keys(statuses).length === 0 ? (
                <p className="text-xs text-slate-400">No appointments recorded.</p>
              ) : (
                <ul className="space-y-2">
                  {Object.entries(statuses)
                    .sort((a, b) => b[1] - a[1])
                    .map(([status, count]) => (
                      <li key={status} className="flex items-center justify-between text-xs">
                        <span className="capitalize text-slate-600">{status}</span>
                        <span className="font-bold text-slate-900">{count}</span>
                      </li>
                    ))}
                </ul>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Busiest doctors
              </h3>
              {leaders.length === 0 ? (
                <p className="text-xs text-slate-400">No completed consultations yet.</p>
              ) : (
                <ul className="space-y-2">
                  {leaders.map((leader) => (
                    <li key={leader.doctorId} className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">{leader.name}</span>
                      <span className="font-bold text-slate-900">{leader.consultations}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
