import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  Plus,
  Stethoscope,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import { Appointment, Doctor } from '../../records/types/data-model';
import {
  ConsultationInputSchema,
  ConsultationMedication,
  fetchDoctorAppointments,
  groupAppointments,
  markAppointmentStatus,
  resolveDoctorProfile,
  saveConsultation,
} from '../services/consultationService';
import { toUserMessage } from '../../../lib/errors';
import { fetchPatientNames, patientLabel } from '../../patients/services/patientService';

const EMPTY_MEDICATION: ConsultationMedication = {
  medicineName: '',
  dosage: '',
  frequency: '',
  duration: '',
  instructions: '',
};

export const DoctorWorkspacePage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();

  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';
  const timeZone = hospital?.timezone || 'Asia/Kolkata';

  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patientNames, setPatientNames] = useState<Map<string, string>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [activeAppointment, setActiveAppointment] = useState<Appointment | null>(null);

  const [bloodPressure, setBloodPressure] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [temperatureC, setTemperatureC] = useState('');
  const [spo2, setSpo2] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [advice, setAdvice] = useState('');
  const [medications, setMedications] = useState<ConsultationMedication[]>([{ ...EMPTY_MEDICATION }]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedVisitId, setSavedVisitId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const profile = await resolveDoctorProfile(activeHospitalId, user.uid, user.email);
      setDoctor(profile);
      if (profile) {
        const list = await fetchDoctorAppointments(activeHospitalId, profile.id);
        setAppointments(list);
        setPatientNames(await fetchPatientNames(activeHospitalId, list.map((a) => a.patientId)));
      } else {
        setAppointments([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeHospitalId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(
    () => groupAppointments(appointments, timeZone),
    [appointments, timeZone]
  );

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone });

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString([], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone,
    });

  const openConsultation = async (appointment: Appointment) => {
    setActiveAppointment(appointment);
    setBloodPressure('');
    setHeartRate('');
    setTemperatureC('');
    setSpo2('');
    setWeightKg('');
    setHeightCm('');
    setDiagnosis('');
    setClinicalNotes('');
    setAdvice('');
    setMedications([{ ...EMPTY_MEDICATION }]);
    setErrorMessage(null);
    setSavedVisitId(null);
    if (appointment.status === 'booked') {
      try {
        await markAppointmentStatus(activeHospitalId, appointment.id, 'inConsultation');
        setAppointments((prev) =>
          prev.map((a) => (a.id === appointment.id ? { ...a, status: 'inConsultation' } : a))
        );
      } catch {
        // Status is cosmetic here; the prescription save is what matters.
      }
    }
  };

  const updateMedication = (index: number, patch: Partial<ConsultationMedication>) => {
    setMedications((prev) => prev.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  };

  const handleSave = async () => {
    if (!activeAppointment || !doctor) return;
    setErrorMessage(null);

    const parsed = ConsultationInputSchema.safeParse({
      hospitalId: activeHospitalId,
      doctorId: doctor.id,
      appointmentId: activeAppointment.id,
      patientId: activeAppointment.patientId,
      diagnosis,
      clinicalNotes,
      advice,
      vitals: {
        bloodPressure: bloodPressure.trim() || undefined,
        heartRate: heartRate ? Number(heartRate) : undefined,
        temperatureC: temperatureC ? Number(temperatureC) : undefined,
        spo2: spo2 ? Number(spo2) : undefined,
        weightKg: weightKg ? Number(weightKg) : undefined,
        heightCm: heightCm ? Number(heightCm) : undefined,
      },
      medications,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Please complete the consultation form.');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveConsultation(parsed.data);
      setSavedVisitId(saved.visitId);
      setAppointments((prev) =>
        prev.map((a) => (a.id === activeAppointment.id ? { ...a, status: 'completed' } : a))
      );
    } catch (err) {
      setErrorMessage(toUserMessage(err, 'Could not save the consultation. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  const renderAppointment = (appointment: Appointment) => (
    <li
      key={appointment.id}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border border-slate-200 rounded-xl bg-white"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-bold text-slate-800 font-mono">
            {formatTime(appointment.appointmentDate)}
          </span>
          <span className="text-[11px] text-slate-400">
            {formatDate(appointment.appointmentDate)}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            {appointment.status}
          </span>
        </div>
        <p className="text-xs text-slate-700 font-semibold truncate">
          {appointment.appointmentNumber} · {patientLabel(appointment.patientId, patientNames)}
        </p>
        <p className="text-[11px] text-slate-500 truncate">{appointment.chiefComplaint}</p>
      </div>
      <button
        type="button"
        onClick={() => void openConsultation(appointment)}
        className="shrink-0 px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg"
      >
        {appointment.status === 'completed' ? 'Open record' : 'Start consultation'}
      </button>
    </li>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Doctor Workspace
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          {doctor
            ? `${doctor.name} · ${doctor.specialization} · ${doctor.roomNumber ?? 'OPD'}`
            : 'Consultation queue and prescription desk'}
        </p>
      </div>

      {!doctor && !isLoading && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl">
          No doctor profile is linked to this account in {hospital?.name ?? 'this hospital'}. Sign in
          with the seeded doctor account to see the booking queue.
        </div>
      )}

      {isLoading ? (
        <p className="text-xs text-slate-400 animate-pulse">Loading consultation queue...</p>
      ) : (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <Activity className="w-4 h-4 text-teal-600" />
              <span>Today&apos;s Queue ({grouped.today.length})</span>
            </h3>
            {grouped.today.length === 0 ? (
              <p className="text-xs text-slate-400">No patients booked for today.</p>
            ) : (
              <ul className="space-y-2">{grouped.today.map(renderAppointment)}</ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <CalendarDays className="w-4 h-4 text-teal-600" />
              <span>Upcoming Appointments ({grouped.upcoming.length})</span>
            </h3>
            {grouped.upcoming.length === 0 ? (
              <p className="text-xs text-slate-400">No upcoming appointments.</p>
            ) : (
              <ul className="space-y-2">{grouped.upcoming.map(renderAppointment)}</ul>
            )}
          </section>

          {grouped.finished.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Completed ({grouped.finished.length})</span>
              </h3>
              <ul className="space-y-2">{grouped.finished.map(renderAppointment)}</ul>
            </section>
          )}
        </div>
      )}

      {activeAppointment && (
        <section className="bg-white border border-teal-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-black text-slate-900 flex items-center space-x-2">
                <Stethoscope className="w-4 h-4 text-teal-600" />
                <span>Consultation · {activeAppointment.appointmentNumber}</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-1 flex items-center space-x-2">
                <Clock className="w-3 h-3" />
                <span>
                  {formatDate(activeAppointment.appointmentDate)} at{' '}
                  {formatTime(activeAppointment.appointmentDate)}
                </span>
                <User className="w-3 h-3 ml-2" />
                <span>{patientLabel(activeAppointment.patientId, patientNames)}</span>
              </p>
              <p className="text-[11px] text-slate-600 mt-1">
                Chief complaint: {activeAppointment.chiefComplaint}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveAppointment(null)}
              className="p-1.5 text-slate-400 hover:text-slate-700"
              aria-label="Close consultation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {savedVisitId ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Consultation saved and prescription issued.</p>
                <p className="font-mono text-[11px] mt-1">Visit ID: {savedVisitId}</p>
                <p className="mt-1">
                  The appointment is marked completed and the prescription is stored against the
                  patient record.
                </p>
              </div>
            </div>
          ) : (
            <>
              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] font-semibold text-rose-800">
                  {errorMessage}
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <span>Vitals</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  <input
                    value={bloodPressure}
                    onChange={(e) => setBloodPressure(e.target.value)}
                    placeholder="BP (120/80)"
                    aria-label="Blood pressure"
                    className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    value={heartRate}
                    onChange={(e) => setHeartRate(e.target.value)}
                    inputMode="numeric"
                    placeholder="HR bpm"
                    aria-label="Heart rate"
                    className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    value={temperatureC}
                    onChange={(e) => setTemperatureC(e.target.value)}
                    inputMode="decimal"
                    placeholder="Temp °C"
                    aria-label="Temperature in Celsius"
                    className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    value={spo2}
                    onChange={(e) => setSpo2(e.target.value)}
                    inputMode="numeric"
                    placeholder="SpO2 %"
                    aria-label="SpO2 percent"
                    className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    inputMode="decimal"
                    placeholder="Weight kg"
                    aria-label="Weight in kilograms"
                    className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    inputMode="decimal"
                    placeholder="Height cm"
                    aria-label="Height in centimetres"
                    className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Diagnosis *
                  </label>
                  <input
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g. Stable angina"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Clinical notes *
                  </label>
                  <input
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    placeholder="Examination findings, vitals, plan"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
                    <ClipboardList className="w-4 h-4 text-teal-600" />
                    <span>Prescription</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setMedications((prev) => [...prev, { ...EMPTY_MEDICATION }])}
                    className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add medicine</span>
                  </button>
                </div>

                {medications.map((med, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <input
                      value={med.medicineName}
                      onChange={(e) => updateMedication(index, { medicineName: e.target.value })}
                      placeholder="Medicine"
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <input
                      value={med.dosage}
                      onChange={(e) => updateMedication(index, { dosage: e.target.value })}
                      placeholder="Dosage (5 mg)"
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <input
                      value={med.frequency}
                      onChange={(e) => updateMedication(index, { frequency: e.target.value })}
                      placeholder="Frequency (1-0-1)"
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <div className="flex items-center space-x-1">
                      <input
                        value={med.duration}
                        onChange={(e) => updateMedication(index, { duration: e.target.value })}
                        placeholder="Duration"
                        className="flex-1 px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                      {medications.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMedications((prev) => prev.filter((_, i) => i !== index))
                          }
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          aria-label="Remove medicine"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Advice</label>
                <textarea
                  value={advice}
                  onChange={(e) => setAdvice(e.target.value)}
                  rows={2}
                  placeholder="Diet, activity, follow-up timing"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={isSaving}
                className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-xl flex items-center justify-center space-x-2"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>{isSaving ? 'Saving...' : 'Save consultation & issue prescription'}</span>
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
};
