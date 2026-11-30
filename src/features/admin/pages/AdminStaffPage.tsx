import React, { useCallback, useState, useEffect } from 'react';
import {
  Building2,
  Stethoscope,
  Clock,
  Plus,
  CheckCircle2,
  Calendar,
  Coffee,
  X,
} from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { Department, Doctor } from '../../records/types/data-model';
import {
  fetchDepartments,
  saveDepartment,
  fetchDoctors,
  saveDoctor,
  fetchDoctorSchedules,
  saveDoctorSchedule,
  saveDoctorLeaveDays,
  DoctorScheduleConfig,
} from '../services/adminService';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const AdminStaffPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const primaryColor = hospital?.primaryColor ?? '#0f766e';
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  const [activeTab, setActiveTab] = useState<'departments' | 'doctors' | 'schedules'>('departments');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [notification, setNotification] = useState<string | null>(null);

  // Department Modal State
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [deptForm, setDeptForm] = useState({
    id: '',
    name: '',
    code: '',
    description: '',
    isActive: true,
  });

  // Doctor Modal State
  const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
  const [doctorForm, setDoctorForm] = useState({
    id: '',
    name: '',
    email: '',
    phone: '',
    departmentId: '',
    specialization: '',
    qualificationsText: 'MBBS, MD',
    registrationNumber: '',
    consultationFee: 1000,
    slotDurationMinutes: 15,
    roomNumber: '',
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    languagesText: 'English, Hindi, Telugu',
    avatarUrl: '',
    bio: '',
    isActive: true,
  });

  // Schedule Management State
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [doctorSchedules, setDoctorSchedules] = useState<DoctorScheduleConfig[]>([]);
  const [newLeaveDate, setNewLeaveDate] = useState<string>('');
  const [doctorLeaves, setDoctorLeaves] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    const [deptList, docList] = await Promise.all([
      fetchDepartments(activeHospitalId),
      fetchDoctors(activeHospitalId),
    ]);
    setDepartments(deptList);
    setDoctors(docList);
    setSelectedDoctorId((current) => current || docList[0]?.id || '');
  }, [activeHospitalId]);

  const loadDoctorSchedules = useCallback(
    async (docId: string) => {
      const list = await fetchDoctorSchedules(activeHospitalId, docId);
      setDoctorSchedules(list);
      const leaves = list.find((s) => s.leaveDays && s.leaveDays.length > 0)?.leaveDays || [];
      setDoctorLeaves(leaves);
    },
    [activeHospitalId]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (selectedDoctorId) void loadDoctorSchedules(selectedDoctorId);
  }, [selectedDoctorId, loadDoctorSchedules]);

  const notify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  // =========================================================================
  // DEPARTMENT HANDLERS
  // =========================================================================
  const handleOpenDeptModal = (dept?: Department) => {
    if (dept) {
      setDeptForm({
        id: dept.id,
        name: dept.name,
        code: dept.code,
        description: dept.description || '',
        isActive: dept.isActive,
      });
    } else {
      setDeptForm({
        id: '',
        name: '',
        code: '',
        description: '',
        isActive: true,
      });
    }
    setIsDeptModalOpen(true);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.name || !deptForm.code) return;

    await saveDepartment({
      id: deptForm.id || undefined,
      hospitalId: activeHospitalId,
      name: deptForm.name,
      code: deptForm.code,
      description: deptForm.description,
      isActive: deptForm.isActive,
    });

    setIsDeptModalOpen(false);
    notify(`Department ${deptForm.name} saved and audit logged.`);
    loadData();
  };

  // =========================================================================
  // DOCTOR HANDLERS
  // =========================================================================
  const handleOpenDoctorModal = (doc?: Doctor) => {
    if (doc) {
      setDoctorForm({
        id: doc.id,
        name: doc.name,
        email: doc.email,
        phone: doc.phone,
        departmentId: doc.departmentId,
        specialization: doc.specialization,
        qualificationsText: doc.qualifications.join(', '),
        registrationNumber: doc.registrationNumber,
        consultationFee: doc.consultationFee,
        slotDurationMinutes: doc.slotDurationMinutes,
        roomNumber: doc.roomNumber || '',
        availableDays: doc.availableDays,
        languagesText: (doc.languages ?? []).join(', ') || 'English, Hindi, Telugu',
        avatarUrl: doc.avatarUrl || '',
        bio: doc.bio || '',
        isActive: doc.isActive,
      });
    } else {
      setDoctorForm({
        id: '',
        name: '',
        email: '',
        phone: '',
        departmentId: departments[0]?.id || '',
        specialization: '',
        qualificationsText: 'MBBS, MD',
        registrationNumber: '',
        consultationFee: 1000,
        slotDurationMinutes: 15,
        roomNumber: 'Chamber 101',
        availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        languagesText: 'English, Telugu, Hindi',
        avatarUrl: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=128&auto=format&fit=crop&q=80',
        bio: '',
        isActive: true,
      });
    }
    setIsDoctorModalOpen(true);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorForm.name || !doctorForm.registrationNumber || !doctorForm.departmentId) return;

    const qualifications = doctorForm.qualificationsText
      .split(',')
      .map((q) => q.trim())
      .filter(Boolean);
    const languages = doctorForm.languagesText
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean);

    await saveDoctor({
      id: doctorForm.id || undefined,
      hospitalId: activeHospitalId,
      name: doctorForm.name,
      email: doctorForm.email,
      phone: doctorForm.phone,
      departmentId: doctorForm.departmentId,
      specialization: doctorForm.specialization,
      qualifications,
      languages,
      registrationNumber: doctorForm.registrationNumber,
      consultationFee: Number(doctorForm.consultationFee),
      availableDays: doctorForm.availableDays,
      slotDurationMinutes: Number(doctorForm.slotDurationMinutes),
      roomNumber: doctorForm.roomNumber,
      bio: doctorForm.bio,
      avatarUrl: doctorForm.avatarUrl,
      isActive: doctorForm.isActive,
    });

    setIsDoctorModalOpen(false);
    notify(`Doctor ${doctorForm.name} saved and audit logged.`);
    loadData();
  };

  // =========================================================================
  // SCHEDULE, BREAKS & LEAVE HANDLERS
  // =========================================================================
  const handleUpdateDaySchedule = async (
    dayIndex: number,
    field: string,
    value: string | number | boolean
  ) => {
    const existing = doctorSchedules.find((s) => s.dayOfWeek === dayIndex) || {
      doctorId: selectedDoctorId,
      hospitalId: activeHospitalId,
      dayOfWeek: dayIndex,
      startTime: '09:00',
      endTime: '17:00',
      breakStartTime: '13:00',
      breakEndTime: '14:00',
      slotDurationMinutes: 15,
      isAvailable: true,
      leaveDays: doctorLeaves,
    };

    const updated = { ...existing, [field]: value };
    await saveDoctorSchedule(updated);
    notify(`Schedule for ${DAYS_OF_WEEK[dayIndex]} updated.`);
    loadDoctorSchedules(selectedDoctorId);
  };

  const handleAddLeaveDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeaveDate || doctorLeaves.includes(newLeaveDate)) return;

    const updated = [...doctorLeaves, newLeaveDate].sort();
    setDoctorLeaves(updated);
    await saveDoctorLeaveDays(activeHospitalId, selectedDoctorId, updated);
    setNewLeaveDate('');
    notify(`Leave day ${newLeaveDate} added for doctor.`);
  };

  const handleRemoveLeaveDay = async (dateStr: string) => {
    const updated = doctorLeaves.filter((d) => d !== dateStr);
    setDoctorLeaves(updated);
    await saveDoctorLeaveDays(activeHospitalId, selectedDoctorId, updated);
    notify(`Leave day ${dateStr} removed.`);
  };

  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Hospital Administration: Clinical Staff & Departments
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Configure clinical departments, credentialed doctors, shift working hours, and OPD consultation slots for{' '}
            <strong className="text-slate-700">{hospital?.name}</strong>.
          </p>
        </div>

        {notification && (
          <div className="flex items-center space-x-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-xl text-xs font-semibold animate-fade-in shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{notification}</span>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex space-x-2 border-b border-slate-200 pb-px">
        <button
          type="button"
          onClick={() => setActiveTab('departments')}
          className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-colors border-b-2 ${
            activeTab === 'departments'
              ? 'border-teal-600 text-teal-700 bg-white shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Departments ({departments.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('doctors')}
          className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-colors border-b-2 ${
            activeTab === 'doctors'
              ? 'border-teal-600 text-teal-700 bg-white shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Stethoscope className="w-4 h-4" />
          <span>Doctors Directory ({doctors.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('schedules')}
          className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-colors border-b-2 ${
            activeTab === 'schedules'
              ? 'border-teal-600 text-teal-700 bg-white shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Weekly Hours, Breaks & Leaves</span>
        </button>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: DEPARTMENTS */}
      {/* =================================================================== */}
      {activeTab === 'departments' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-slate-500">
              Manage clinical specialties offered in this hospital.
            </p>
            <button
              type="button"
              onClick={() => handleOpenDeptModal()}
              className="flex items-center space-x-1.5 px-3.5 py-2 text-white rounded-xl text-xs font-bold shadow-sm transition-opacity hover:opacity-90"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="w-4 h-4" />
              <span>Add Department</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2.5 py-0.5 bg-slate-100 text-slate-800 rounded font-mono text-[11px] font-bold">
                      {dept.code}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        dept.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {dept.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-base">{dept.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{dept.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    {doctors.filter((d) => d.departmentId === dept.id).length} Doctors assigned
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenDeptModal(dept)}
                    className="text-xs font-bold text-teal-700 hover:text-teal-800"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: DOCTORS */}
      {/* =================================================================== */}
      {activeTab === 'doctors' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-slate-500">
              Manage physicians, qualification credentials, consultation fees, and OPD chamber assignments.
            </p>
            <button
              type="button"
              onClick={() => handleOpenDoctorModal()}
              className="flex items-center space-x-1.5 px-3.5 py-2 text-white rounded-xl text-xs font-bold shadow-sm transition-opacity hover:opacity-90"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="w-4 h-4" />
              <span>Add Doctor</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {doctors.map((doc) => {
              const dept = departments.find((d) => d.id === doc.departmentId);
              return (
                <div
                  key={doc.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
                >
                  <div className="flex items-start space-x-4">
                    <img
                      src={doc.avatarUrl || 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=128'}
                      alt={doc.name}
                      className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shadow-sm shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="font-extrabold text-slate-900 text-sm truncate">{doc.name}</h3>
                        <span className="text-xs font-bold text-slate-900">
                          ₹{doc.consultationFee}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-teal-700 mt-0.5">
                        {doc.specialization} • {dept?.name || 'General'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 truncate">
                        {doc.qualifications.join(', ')}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
                        <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono font-bold">
                          Reg: {doc.registrationNumber}
                        </span>
                        <span className="bg-teal-50 text-teal-800 px-2 py-0.5 rounded font-bold">
                          Slot: {doc.slotDurationMinutes}m
                        </span>
                        {doc.roomNumber && (
                          <span className="bg-amber-50 text-amber-800 px-2 py-0.5 rounded font-bold">
                            {doc.roomNumber}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-400">
                      Days: {doc.availableDays.join(', ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenDoctorModal(doc)}
                      className="font-bold text-teal-700 hover:text-teal-800"
                    >
                      Edit Profile
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: WORKING HOURS, BREAKS & LEAVES */}
      {/* =================================================================== */}
      {activeTab === 'schedules' && (
        <div className="space-y-6">
          {/* Doctor Selector */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="doctor-select" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Physician to Configure:
              </label>
              <select
                id="doctor-select"
                aria-label="Select Physician to Configure"
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="mt-1 block w-full sm:w-80 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-teal-500 focus:outline-none"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialization})
                  </option>
                ))}
              </select>
            </div>

            {selectedDoctor && (
              <div className="text-xs text-slate-500 sm:text-right">
                <p className="font-bold text-slate-800">{selectedDoctor.name}</p>
                <p>Slot Length: {selectedDoctor.slotDurationMinutes} mins | Fee: ₹{selectedDoctor.consultationFee}</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Weekly Working Hours & Breaks Schedule */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Clock className="w-5 h-5 text-teal-700" />
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Weekly Working Shifts & OPD Break Windows
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400 font-medium">Auto-saves audit log</span>
              </div>

              <div className="space-y-3">
                {DAYS_OF_WEEK.map((dayName, dayIndex) => {
                  const schedule = doctorSchedules.find((s) => s.dayOfWeek === dayIndex) || {
                    dayOfWeek: dayIndex,
                    startTime: '09:00',
                    endTime: '17:00',
                    breakStartTime: '13:00',
                    breakEndTime: '14:00',
                    isAvailable: dayIndex !== 0, // Closed Sundays by default
                  };

                  return (
                    <div
                      key={dayName}
                      className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                        schedule.isAvailable
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-slate-100/60 border-slate-200 opacity-60'
                      }`}
                    >
                      <div className="w-28 flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id={`avail_${dayIndex}`}
                          checked={schedule.isAvailable}
                          onChange={(e) =>
                            handleUpdateDaySchedule(dayIndex, 'isAvailable', e.target.checked)
                          }
                          className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                        />
                        <label
                          htmlFor={`avail_${dayIndex}`}
                          className="text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          {dayName}
                        </label>
                      </div>

                      {schedule.isAvailable ? (
                        <div className="flex-1 flex flex-wrap items-center gap-3 text-xs">
                          {/* Working Hours */}
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[11px] text-slate-500 font-medium">Shift:</span>
                            <input
                              type="time"
                              aria-label={`${dayName} shift start time`}
                              value={schedule.startTime}
                              onChange={(e) =>
                                handleUpdateDaySchedule(dayIndex, 'startTime', e.target.value)
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                            />
                            <span>to</span>
                            <input
                              type="time"
                              aria-label={`${dayName} shift end time`}
                              value={schedule.endTime}
                              onChange={(e) =>
                                handleUpdateDaySchedule(dayIndex, 'endTime', e.target.value)
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                            />
                          </div>

                          {/* Break Window */}
                          <div className="flex items-center space-x-1.5 bg-amber-50/80 border border-amber-200/70 px-2 py-1 rounded-lg">
                            <Coffee className="w-3.5 h-3.5 text-amber-700" />
                            <span className="text-[10px] text-amber-800 font-bold">Break:</span>
                            <input
                              type="time"
                              aria-label={`${dayName} break start time`}
                              value={schedule.breakStartTime || '13:00'}
                              onChange={(e) =>
                                handleUpdateDaySchedule(dayIndex, 'breakStartTime', e.target.value)
                              }
                              className="px-1.5 py-0.5 text-[11px] border border-amber-300 rounded bg-white"
                            />
                            <span className="text-[10px] text-amber-700">-</span>
                            <input
                              type="time"
                              aria-label={`${dayName} break end time`}
                              value={schedule.breakEndTime || '14:00'}
                              onChange={(e) =>
                                handleUpdateDaySchedule(dayIndex, 'breakEndTime', e.target.value)
                              }
                              className="px-1.5 py-0.5 text-[11px] border border-amber-300 rounded bg-white"
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-bold">OPD Not Operational</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Leave Days & Blackout Dates */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Calendar className="w-5 h-5 text-teal-700" />
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Leave Days & Blackout Dates
                  </h3>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Dates when doctor is unavailable for appointment slot booking.
                </p>
              </div>

              {/* Add Leave Date */}
              <form onSubmit={handleAddLeaveDay} className="flex gap-2">
                <input
                  type="date"
                  aria-label="New leave date"
                  value={newLeaveDate}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setNewLeaveDate(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-white rounded-xl text-xs font-bold shadow-sm"
                  style={{ backgroundColor: primaryColor }}
                >
                  Add Leave
                </button>
              </form>

              {/* Leave List */}
              <div className="space-y-2 max-h-60 overflow-y-auto pt-2">
                {doctorLeaves.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No leave dates registered.</p>
                ) : (
                  doctorLeaves.map((dStr) => (
                    <div
                      key={dStr}
                      className="flex items-center justify-between px-3 py-2 bg-rose-50 border border-rose-100 rounded-xl text-xs"
                    >
                      <span className="font-mono font-bold text-rose-900">{dStr}</span>
                      <button
                        type="button"
                        aria-label={`Remove leave date ${dStr}`}
                        onClick={() => handleRemoveLeaveDay(dStr)}
                        className="text-rose-600 hover:text-rose-800 p-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADD / EDIT DEPARTMENT */}
      {/* =================================================================== */}
      {isDeptModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                {deptForm.id ? 'Edit Department' : 'Add Clinical Department'}
              </h3>
              <button
                type="button"
                onClick={() => setIsDeptModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDepartment} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700">Department Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cardiology"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">Department Code</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="e.g. CARD"
                  value={deptForm.code}
                  onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })}
                  className="mt-1 w-full px-3 py-2 text-xs font-mono uppercase border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">Clinical Overview</label>
                <textarea
                  rows={3}
                  placeholder="Brief clinical description of services..."
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="dept-active"
                  checked={deptForm.isActive}
                  onChange={(e) => setDeptForm({ ...deptForm, isActive: e.target.checked })}
                  className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                />
                <label htmlFor="dept-active" className="text-xs font-semibold text-slate-700">
                  Active Department for OPD Appointments
                </label>
              </div>

              <div className="mt-6 flex justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDeptModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white rounded-xl shadow-sm"
                  style={{ backgroundColor: primaryColor }}
                >
                  Save Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADD / EDIT DOCTOR */}
      {/* =================================================================== */}
      {isDoctorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                {doctorForm.id ? 'Edit Doctor Profile' : 'Add Credentialed Doctor'}
              </h3>
              <button
                type="button"
                onClick={() => setIsDoctorModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDoctor} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700">Doctor Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Priya Sharma"
                    value={doctorForm.name}
                    onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Department</label>
                  <select
                    required
                    value={doctorForm.departmentId}
                    onChange={(e) => setDoctorForm({ ...doctorForm, departmentId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  >
                    <option value="">Select Department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Medical Council Reg No (NMC/State)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. NMC-TS-2015-84920"
                    value={doctorForm.registrationNumber}
                    onChange={(e) => setDoctorForm({ ...doctorForm, registrationNumber: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Specialization</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Interventional Cardiology"
                    value={doctorForm.specialization}
                    onChange={(e) => setDoctorForm({ ...doctorForm, specialization: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Qualifications (Comma separated)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="MBBS, MD, DM"
                    value={doctorForm.qualificationsText}
                    onChange={(e) => setDoctorForm({ ...doctorForm, qualificationsText: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Consultation Fee (INR)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="1000"
                    value={doctorForm.consultationFee}
                    onChange={(e) => setDoctorForm({ ...doctorForm, consultationFee: Number(e.target.value) })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Consultation Slot Duration
                  </label>
                  <select
                    value={doctorForm.slotDurationMinutes}
                    onChange={(e) => setDoctorForm({ ...doctorForm, slotDurationMinutes: Number(e.target.value) })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  >
                    <option value={10}>10 minutes</option>
                    <option value={15}>15 minutes (Standard)</option>
                    <option value={20}>20 minutes</option>
                    <option value={30}>30 minutes</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Chamber / Room</label>
                  <input
                    type="text"
                    placeholder="OPD Chamber 104"
                    value={doctorForm.roomNumber}
                    onChange={(e) => setDoctorForm({ ...doctorForm, roomNumber: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Official Email</label>
                  <input
                    type="email"
                    required
                    placeholder="dr.sharma@apollo.medivault.local"
                    value={doctorForm.email}
                    onChange={(e) => setDoctorForm({ ...doctorForm, email: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Phone</label>
                  <input
                    type="text"
                    placeholder="+91 98765 43210"
                    value={doctorForm.phone}
                    onChange={(e) => setDoctorForm({ ...doctorForm, phone: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">Photo Avatar URL</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={doctorForm.avatarUrl}
                  onChange={(e) => setDoctorForm({ ...doctorForm, avatarUrl: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div className="mt-6 flex justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDoctorModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white rounded-xl shadow-sm"
                  style={{ backgroundColor: primaryColor }}
                >
                  Save Doctor Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
