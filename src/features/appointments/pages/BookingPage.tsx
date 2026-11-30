import React, { useCallback, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  User,
  CheckCircle2,
  Building2,
  ArrowRight,
  ShieldAlert,
  Star,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Users,
} from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import { Appointment, Department, Doctor, Slot, FamilyMember } from '../../records/types/data-model';
import { fetchDepartments, fetchDoctors } from '../../admin/services/adminService';
import {
  fetchAvailableSlots,
  bookAppointmentAtomic,
  fetchPatientAppointments,
  fetchMyDoctors,
} from '../services/bookingService';
import { fetchFamilyMembers } from '../../family/services/familyService';
import { toUserMessage } from '../../../lib/errors';
import { FamilyMemberManager } from '../../family/components/FamilyMemberManager';

export const BookingPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Query Params deep link support (?doctorId=&departmentId=&followUpId=)
  const paramDoctorId = searchParams.get('doctorId');
  const paramDeptId = searchParams.get('departmentId');
  const paramFollowUpId = searchParams.get('followUpId');

  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  // Wizard Navigation Step: 1 = Department, 2 = Doctor, 3 = Date & Slot, 4 = Patient/Dependent, 5 = Confirm
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Clinical & Doctor Data
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [myDoctors, setMyDoctors] = useState<Doctor[]>([]);
  const [, setFamilyMembers] = useState<FamilyMember[]>([]);

  // Selections
  const [selectedDeptId, setSelectedDeptId] = useState<string>(paramDeptId || '');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(paramDoctorId || '');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0] ?? ''
  );
  const [availableSlots, setAvailableSlots] = useState<Slot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [bookingFor, setBookingFor] = useState<'self' | 'family'>('self');
  const [selectedFamilyMember, setSelectedFamilyMember] = useState<FamilyMember | null>(null);

  // Submission & Confirmation
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successBooking, setSuccessBooking] = useState<Appointment | null>(null);
  const [activeBookingsCount, setActiveBookingsCount] = useState(0);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);

  // 1. Initial Load: Departments, Doctors, My Doctors, Dependents
  const loadInitialData = useCallback(async () => {
    const [deptList, docList] = await Promise.all([
      fetchDepartments(activeHospitalId),
      fetchDoctors(activeHospitalId),
    ]);
    setDepartments(deptList);
    setDoctors(docList);

    // Pre-fill department from query or first item
    setSelectedDeptId((current) => paramDeptId || current || deptList[0]?.id || '');

    if (paramDoctorId) {
      setSelectedDoctorId(paramDoctorId);
      const targetDoc = docList.find((d) => d.id === paramDoctorId);
      if (targetDoc) setSelectedDeptId(targetDoc.departmentId);
      setCurrentStep(3); // Jump straight to date/slots if doctor specified
    }

    // Load Family Dependents & "My Doctors"
    if (user?.uid) {
      const famList = await fetchFamilyMembers(activeHospitalId, user.uid);
      setFamilyMembers(famList);
      const famIds = famList.map((f) => f.id);
      const previousDocs = await fetchMyDoctors(activeHospitalId, user.uid, famIds);
      setMyDoctors(previousDocs);

      const appts = await fetchPatientAppointments(activeHospitalId, user.uid);
      const active = appts.filter((a) => a.status === 'booked' || a.status === 'checkedIn');
      setActiveBookingsCount(active.length);
    }
  }, [activeHospitalId, paramDeptId, paramDoctorId, user]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  // 2. Filter Doctors by Selected Department
  const filteredDoctors = selectedDeptId
    ? doctors.filter((d) => d.departmentId === selectedDeptId && d.isActive)
    : doctors.filter((d) => d.isActive);

  // Auto-select doctor when dept changes if none selected
  useEffect(() => {
    if (selectedDeptId && !paramDoctorId) {
      const docsInDept = doctors.filter((d) => d.departmentId === selectedDeptId && d.isActive);
      if (docsInDept.length > 0 && !docsInDept.some((d) => d.id === selectedDoctorId)) {
        setSelectedDoctorId(docsInDept[0]?.id || '');
      }
    }
  }, [selectedDeptId, doctors, paramDoctorId, selectedDoctorId]);

  // 3. Load Slots on Doctor/Date change
  const loadSlots = useCallback(
    async (docId: string, dateStr: string) => {
      setIsLoadingSlots(true);
      try {
        const slots = await fetchAvailableSlots(activeHospitalId, docId, dateStr);
        setAvailableSlots(slots);
        setSelectedSlotId(slots[0]?.id || '');
      } finally {
        setIsLoadingSlots(false);
      }
    },
    [activeHospitalId]
  );

  useEffect(() => {
    if (selectedDoctorId && selectedDate) {
      void loadSlots(selectedDoctorId, selectedDate);
    }
  }, [selectedDoctorId, selectedDate, loadSlots]);

  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId);
  const selectedSlot = availableSlots.find((s) => s.id === selectedSlotId);

  // 4. One-tap Re-booking for "My Doctors"
  const handleRebookDoctor = (doc: Doctor) => {
    setSelectedDoctorId(doc.id);
    setSelectedDeptId(doc.departmentId);
    setCurrentStep(3); // Advance to date & time slot selection
  };

  // 5. Booking Submission with Idempotency Key & Safe Mutex
  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!selectedSlotId || !selectedDoctorId || !selectedDeptId) {
      setErrorMessage('Please select a doctor and appointment slot.');
      return;
    }
    if (!chiefComplaint || chiefComplaint.trim().length < 2) {
      setErrorMessage('Please state your primary symptom or reason for visit.');
      return;
    }
    if (bookingFor === 'family' && !selectedFamilyMember) {
      setErrorMessage('Please select or register a family dependent.');
      return;
    }

    setIsSubmitting(true);

    // Generate unique UUID-style idempotency key per attempt
    const idempotencyKey = `idem_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    try {
      const patientId = user?.uid || 'pat_demo_guest';

      const appointment = await bookAppointmentAtomic({
        hospitalId: activeHospitalId,
        slotId: selectedSlotId,
        doctorId: selectedDoctorId,
        departmentId: selectedDeptId,
        patientId,
        familyMemberId: bookingFor === 'family' ? selectedFamilyMember?.id : undefined,
        chiefComplaint: chiefComplaint.trim(),
        idempotencyKey,
        followUpId: paramFollowUpId || undefined,
        bookedBy: 'patient',
      });

      setSuccessBooking(appointment);
      setActiveBookingsCount((prev) => prev + 1);
    } catch (err) {
      setErrorMessage(toUserMessage(err, 'Failed to book appointment. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // 6. Format time for UI in hospital's timezone
  const formatSlotTime = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: hospital?.timezone || 'Asia/Kolkata',
    });
  };

  // Format next available date/time
  const formatNextAvailable = (isoString?: string) => {
    if (!isoString) return 'Available this week';
    const d = new Date(isoString);
    return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Title & Emergency Safety Disclaimer */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Book Outpatient (OPD) Consultation
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Select department, doctor, and guaranteed appointment time slot at {hospital?.name}.
            </p>
          </div>
          <div className="flex items-center space-x-2 text-xs font-semibold px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl w-fit">
            <User className="w-3.5 h-3.5 text-teal-600" />
            <span>Active Bookings: {activeBookingsCount} / 3 used</span>
          </div>
        </div>

        {paramFollowUpId && (
          <div className="mt-3 p-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center space-x-2 text-xs font-semibold text-teal-800">
            <RotateCcw className="w-4 h-4 shrink-0 text-teal-600" />
            <span>Booking linked to doctor follow-up recommendation #{paramFollowUpId}</span>
          </div>
        )}
      </div>

      {/* Confirmation Screen */}
      {successBooking ? (
        <div className="bg-white border border-teal-200 rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-6 animate-in fade-in duration-300">
          <div className="w-16 h-16 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto ring-8 ring-teal-50/50">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-extrabold uppercase tracking-widest text-teal-700 bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
              Appointment Confirmed
            </span>
            <h3 className="text-2xl font-black text-slate-900 tracking-tight pt-2">
              Booking Ref: {successBooking.appointmentNumber || successBooking.bookingReference}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Your consultation is secured in {hospital?.name}. A digital check-in queue token will be issued when you arrive at reception on the appointment date.
            </p>
          </div>

          {/* Appointment Summary Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 max-w-md mx-auto text-left space-y-3">
            <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
              <span className="text-xs text-slate-500">Physician</span>
              <span className="text-xs font-bold text-slate-800">
                {selectedDoctor?.name || 'Assigned Specialist'}
              </span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
              <span className="text-xs text-slate-500">Consultation Date</span>
              <span className="text-xs font-bold text-slate-800">
                {new Date(successBooking.appointmentDate).toLocaleDateString()}{' '}
                at {formatSlotTime(successBooking.appointmentDate)}
              </span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
              <span className="text-xs text-slate-500">Patient</span>
              <span className="text-xs font-bold text-slate-800">
                {bookingFor === 'family' && selectedFamilyMember
                  ? `${selectedFamilyMember.name} (${selectedFamilyMember.relationship})`
                  : user?.displayName || 'Primary Account Holder'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-xs text-slate-500">Consultation Fee</span>
              <span className="text-xs font-bold text-teal-700">
                ₹{selectedDoctor?.consultationFee || hospital?.consultationFeeDefaults?.general || 800} (Pay at clinic)
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setSuccessBooking(null);
                setChiefComplaint('');
                setCurrentStep(1);
              }}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Book Another
            </button>
            <button
              type="button"
              onClick={() => navigate(`/h/${hospital?.slug || 'apollo-city'}/appointments`)}
              className="w-full sm:w-auto px-6 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-1.5"
            >
              <span>View My Appointments</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Booking Wizard Container */
        <div className="space-y-6">
          {errorMessage && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center space-x-3 text-xs font-semibold text-rose-800">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ================================================================= */}
          {/* "MY DOCTORS" (Doctors who treated this patient or their family)  */}
          {/* ================================================================= */}
          {myDoctors.length > 0 && (
            <div className="bg-gradient-to-r from-teal-50/70 via-emerald-50/50 to-white border border-teal-200/80 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center space-x-2 mb-3">
                <Sparkles className="w-4 h-4 text-teal-600" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  My Doctors (Treated You & Your Family)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myDoctors.map((doc) => (
                  <div
                    key={`my-${doc.id}`}
                    className="bg-white border border-slate-200/90 rounded-xl p-3.5 flex items-center justify-between shadow-2xs hover:shadow-xs transition-shadow"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-teal-100 text-teal-700 font-bold flex items-center justify-center text-xs shrink-0">
                        {doc.avatarUrl ? (
                          <img src={doc.avatarUrl} alt={doc.name} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          doc.name.substring(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">{doc.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{doc.specialization}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRebookDoctor(doc)}
                      className="ml-2 px-3 py-1.5 text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors border border-teal-200 shrink-0 flex items-center space-x-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Book again</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Form Wizard */}
          <form onSubmit={handleBookSubmit} className="space-y-6">
            {/* Step 1: Choose Department */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                  <Building2 className="w-4 h-4 text-teal-600" />
                  <span>1. Choose Specialty / Department</span>
                </label>
                <span className="text-[11px] text-slate-400">Step 1 of 4</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {departments.map((dept) => {
                  const isSelected = selectedDeptId === dept.id;
                  const docCount = doctors.filter((d) => d.departmentId === dept.id && d.isActive).length;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        setSelectedDeptId(dept.id);
                        if (currentStep === 1) setCurrentStep(2);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'border-teal-600 bg-teal-50/60 ring-2 ring-teal-500/20 font-bold'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-800">{dept.name}</p>
                      <p className="text-[10px] text-slate-500">{docCount} doctors available</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Choose Doctor */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                  <User className="w-4 h-4 text-teal-600" />
                  <span>2. Choose Attending Doctor</span>
                </label>
                <span className="text-[11px] text-slate-400">Step 2 of 4</span>
              </div>

              {filteredDoctors.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  No active doctors found for the selected department.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredDoctors.map((doc) => {
                    const isSelected = selectedDoctorId === doc.id;
                    const hasRating = typeof doc.averageRating === 'number' && doc.averageRating > 0;
                    return (
                      <div
                        key={doc.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedDoctorId(doc.id);
                          if (currentStep < 3) setCurrentStep(3);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedDoctorId(doc.id);
                            if (currentStep < 3) setCurrentStep(3);
                          }
                        }}
                        className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                          isSelected
                            ? 'border-teal-600 bg-teal-50/50 ring-2 ring-teal-500/20 shadow-sm'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-start space-x-3.5">
                          <div className="w-12 h-12 rounded-full bg-teal-100 text-teal-700 font-bold flex items-center justify-center text-sm shrink-0 overflow-hidden">
                            {doc.avatarUrl ? (
                              <img src={doc.avatarUrl} alt={doc.name} className="w-full h-full object-cover" />
                            ) : (
                              doc.name.substring(0, 2).toUpperCase()
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-extrabold text-slate-900 truncate">{doc.name}</h4>
                              <span className="text-xs font-bold text-teal-700">₹{doc.consultationFee}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">{doc.specialization}</p>
                            <p className="text-[10px] text-slate-400 truncate mt-0.5">
                              {doc.qualifications.join(', ')}
                            </p>

                            {/* Ratings: Only shown if doctor has ratings per requirement 11 */}
                            {hasRating && (
                              <div className="flex items-center space-x-1 mt-1 text-[11px] text-amber-600 font-bold">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                <span>{doc.averageRating?.toFixed(1)}</span>
                                {doc.ratingCount && (
                                  <span className="text-slate-400 font-normal">({doc.ratingCount})</span>
                                )}
                              </div>
                            )}

                            {/* Denormalized nextAvailableAt */}
                            <div className="mt-2 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md inline-flex items-center space-x-1">
                              <Clock className="w-2.5 h-2.5" />
                              <span>Next: {formatNextAvailable(doc.nextAvailableAt)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 3: Date & Time Slot */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                  <CalendarDays className="w-4 h-4 text-teal-600" />
                  <span>3. Choose Date & Time Slot</span>
                </label>
                <span className="text-[11px] text-slate-400">Step 3 of 4</span>
              </div>

              <div>
                <label htmlFor="booking-date" className="block text-[11px] font-bold text-slate-600 mb-1">
                  Select Consultation Date
                </label>
                <input
                  id="booking-date"
                  type="date"
                  value={selectedDate}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full sm:w-64 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
                />
              </div>

              {/* Slots Grid */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-2">
                  Guaranteed Slots ({availableSlots.length} open for this date)
                </label>
                {isLoadingSlots ? (
                  <div className="py-6 text-center text-xs text-slate-400 animate-pulse">
                    Loading available slots from doctor schedule...
                  </div>
                ) : availableSlots.length === 0 ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                    No available consultation slots for this date. Doctor may be on leave or fully booked.
                  </div>
                ) : (
                  <div
                    role="radiogroup"
                    aria-label="Available appointment time slots"
                    className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2"
                  >
                    {availableSlots.map((slot) => {
                      const isSelected = selectedSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          aria-label={`Time slot at ${formatSlotTime(slot.startTime)}`}
                          onClick={() => setSelectedSlotId(slot.id)}
                          className={`py-2 px-1 text-center rounded-xl text-xs font-mono font-bold transition-all ${
                            isSelected
                              ? 'bg-teal-600 text-white shadow-sm ring-2 ring-teal-600/30'
                              : 'bg-slate-50 hover:bg-teal-50 hover:text-teal-700 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {formatSlotTime(slot.startTime)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Step 4: Patient Details & Family Dependents */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                  <Users className="w-4 h-4 text-teal-600" />
                  <span>4. Patient Details & Family Dependents</span>
                </label>
                <span className="text-[11px] text-slate-400">Step 4 of 4</span>
              </div>

              {/* Self vs Family Toggle */}
              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setBookingFor('self')}
                  className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center space-x-1.5 ${
                    bookingFor === 'self'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 ring-2 ring-teal-500/20'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Booking For Myself</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBookingFor('family')}
                  className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center space-x-1.5 ${
                    bookingFor === 'family'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 ring-2 ring-teal-500/20'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Booking For Family Dependent</span>
                </button>
              </div>

              {bookingFor === 'family' && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-700 mb-2">
                    Select registered family member or add new:
                  </p>
                  <FamilyMemberManager
                    hospitalId={activeHospitalId}
                    patientId={user?.uid || 'pat_demo_guest'}
                    selectedMemberId={selectedFamilyMember?.id}
                    onSelectMember={(member) => setSelectedFamilyMember(member)}
                  />
                </div>
              )}

              {/* Chief Complaint / Symptoms */}
              <div>
                <label htmlFor="chief-complaint" className="block text-[11px] font-bold text-slate-700 mb-1">
                  Reason for Visit / Chief Complaint *
                </label>
                <textarea
                  id="chief-complaint"
                  rows={2}
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="e.g. Chronic chest tightness and mild palpitations during exercise..."
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>
            </div>

            {/* Confirm & Book Actions */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-left">
                <p className="text-xs font-extrabold text-slate-900">
                  {selectedDoctor ? `Consultation with ${selectedDoctor.name}` : 'Select Doctor'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedSlot ? `${selectedDate} at ${formatSlotTime(selectedSlot.startTime)}` : 'Select a time slot'} • Fee: ₹{selectedDoctor?.consultationFee || 800}
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !selectedSlotId || activeBookingsCount >= 3}
                className="w-full sm:w-auto px-6 py-3 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-all flex items-center justify-center space-x-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Securing Slot...</span>
                  </>
                ) : activeBookingsCount >= 3 ? (
                  <span>Active Limit Reached (3)</span>
                ) : (
                  <>
                    <span>Confirm & Book Appointment</span>
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
