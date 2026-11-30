import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  Info,
  Link2,
  Paperclip,
  Pill,
  Share2,
  Stethoscope,
  Upload,
  X,
} from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import { Doctor, LabReport } from '../types/data-model';
import { fetchDoctors } from '../../admin/services/adminService';
import {
  ClinicalRecords,
  fetchDoctorClinicalRecords,
  fetchHospitalClinicalRecords,
  fetchPatientClinicalRecords,
} from '../services/recordsService';
import { resolveDoctorProfile } from '../../doctor/services/consultationService';
import {
  attachLabReportFile,
  createLabReport,
  fetchDoctorLabReports,
  fetchHospitalLabReports,
  fetchPatientLabReports,
  updateLabReportStatus,
} from '../services/labReportService';
import {
  DocumentCategory,
  PatientDocument,
  createShareLink,
  fetchPatientDocuments,
  formatBytes,
  isAllowedDocument,
  shareUrl,
  uploadPatientDocument,
} from '../services/documentService';
import { downloadPrescriptionPdf } from '../utils/prescriptionPdf';
import { fetchPatientNames, patientLabel } from '../../patients/services/patientService';

type Tab = 'visits' | 'labs' | 'documents';

const card = 'bg-white border border-slate-200 rounded-2xl p-5 space-y-3';

export const HealthRecordsPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();

  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';
  const isPatient = user?.role === 'patient';
  const isDoctor = user?.role === 'doctor';

  const [tab, setTab] = useState<Tab>('visits');
  const [records, setRecords] = useState<ClinicalRecords>({ visits: [], prescriptions: [] });
  const [labs, setLabs] = useState<LabReport[]>([]);
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patientNames, setPatientNames] = useState<Map<string, string>>(new Map());
  const [doctorProfile, setDoctorProfile] = useState<Doctor | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('labReport');
  const [isUploading, setIsUploading] = useState(false);
  const [shareLinkFor, setShareLinkFor] = useState<PatientDocument | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  const [labTestName, setLabTestName] = useState('');
  const [labCategory, setLabCategory] = useState<LabReport['category']>('pathology');
  const [labPatientId, setLabPatientId] = useState('');
  const [isOrderingLab, setIsOrderingLab] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setError(null);
    try {
      let clinical: ClinicalRecords = { visits: [], prescriptions: [] };
      let loadedLabs: LabReport[] = [];

      if (isPatient) {
        [clinical, loadedLabs] = await Promise.all([
          fetchPatientClinicalRecords(activeHospitalId, user.uid),
          fetchPatientLabReports(activeHospitalId, user.uid),
        ]);
        setDocuments(await fetchPatientDocuments(activeHospitalId, user.uid));
      } else if (isDoctor) {
        const profile = await resolveDoctorProfile(activeHospitalId, user.uid, user.email);
        setDoctorProfile(profile);
        if (profile) {
          [clinical, loadedLabs] = await Promise.all([
            fetchDoctorClinicalRecords(activeHospitalId, profile.id),
            fetchDoctorLabReports(activeHospitalId, profile.id),
          ]);
        }
      } else {
        [clinical, loadedLabs] = await Promise.all([
          fetchHospitalClinicalRecords(activeHospitalId),
          fetchHospitalLabReports(activeHospitalId),
        ]);
      }

      const doctorList = await fetchDoctors(activeHospitalId);
      const uids = [...clinical.visits.map((v) => v.patientId), ...loadedLabs.map((l) => l.patientId)];
      const names = await fetchPatientNames(
        activeHospitalId,
        uids.filter((id) => !isPatient || id !== user.uid)
      );

      setRecords(clinical);
      setLabs(loadedLabs);
      setDoctors(doctorList);
      setPatientNames(names);
    } catch {
      setError('Could not load health records. Please refresh.');
    } finally {
      setIsLoading(false);
    }
  }, [activeHospitalId, isPatient, isDoctor, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const doctorName = useMemo(() => {
    const map = new Map(doctors.map((d) => [d.id, d.name]));
    return (id: string): string => map.get(id) ?? `Doctor ${id.slice(0, 10)}`;
  }, [doctors]);

  const patientName = useCallback(
    (id: string): string => (isPatient && id === user?.uid ? 'You' : patientLabel(id, patientNames)),
    [isPatient, patientNames, user?.uid]
  );

  const formatDate = (iso?: string): string => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString([], {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: hospital?.timezone || 'Asia/Kolkata',
    });
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file || !user) return;
    setError(null);
    if (!isAllowedDocument(file)) {
      setError('Upload a PDF or image up to 10 MB.');
      return;
    }
    setIsUploading(true);
    try {
      const patientId = isPatient ? user.uid : user.uid;
      await uploadPatientDocument(activeHospitalId, patientId, user.uid, uploadCategory, file);
      setDocuments(await fetchPatientDocuments(activeHospitalId, patientId));
      setFlash(`${file.name} uploaded to your records.`);
    } catch {
      setError('Upload failed. Check your connection and try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleShare = async (documentRecord: PatientDocument) => {
    if (!user) return;
    setShareLinkFor(documentRecord);
    setGeneratedLink(null);
    try {
      const link = await createShareLink(documentRecord, user.uid, 24);
      setGeneratedLink(shareUrl(link.token));
    } catch {
      setError('Could not create a share link.');
    }
  };

  const handleDownloadPrescription = async (visitId: string) => {
    const visit = records.visits.find((v) => v.id === visitId);
    const prescription = records.prescriptions.find((p) => p.visitId === visitId);
    if (!visit) return;

    await downloadPrescriptionPdf({
      hospitalName: hospital?.name ?? 'MediVault Hospital',
      hospitalAddress: hospital?.address
        ? `${hospital.address.street}, ${hospital.address.city} ${hospital.address.zip}`
        : undefined,
      emergencyPhone: hospital?.emergencyNumber,
      patientName: patientName(visit.patientId),
      patientReference: visit.patientId.slice(0, 10).toUpperCase(),
      doctorName: doctorName(visit.doctorId),
      visitDate: visit.visitDate,
      diagnosis: visit.diagnosis,
      clinicalNotes: visit.clinicalNotes,
      advice: prescription?.advice,
      medications: prescription?.medications ?? [],
      verificationHash: prescription?.qrCodeVerificationHash ?? `MV-${visit.id}`,
      timeZone: hospital?.timezone,
    });
  };

  const handleOrderLab = async () => {
    if (!user || !doctorProfile) return;
    setError(null);
    if (labTestName.trim().length < 2) {
      setError('Enter the lab test name.');
      return;
    }
    if (!labPatientId) {
      setError('Select the patient this test is ordered for.');
      return;
    }
    setIsOrderingLab(true);
    try {
      await createLabReport(activeHospitalId, labPatientId, doctorProfile.id, doctorProfile.id, {
        testName: labTestName.trim(),
        category: labCategory,
        status: 'ordered',
        normalFlag: 'normal',
        results: [],
      });
      setLabTestName('');
      setLabs(await fetchDoctorLabReports(activeHospitalId, doctorProfile.id));
      setFlash('Lab test ordered.');
    } catch {
      setError('Could not order the lab test.');
    } finally {
      setIsOrderingLab(false);
    }
  };

  const handleAttachReport = async (report: LabReport, file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      await attachLabReportFile(activeHospitalId, report.patientId, report.id, file);
      setLabs((prev) =>
        prev.map((r) =>
          r.id === report.id
            ? { ...r, status: 'ready', resultDate: new Date().toISOString() }
            : r
        )
      );
      setFlash('Report file attached and marked ready.');
    } catch {
      setError('Could not attach the report file.');
    }
  };

  const patientOptions = useMemo(() => {
    const ids = new Set(records.visits.map((v) => v.patientId));
    return Array.from(ids);
  }, [records.visits]);

  const total = records.visits.length + records.prescriptions.length;

  const tabButton = (key: Tab, labelText: string, count?: number) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${
        tab === key ? 'bg-teal-600 text-white' : 'bg-white text-slate-600 border border-slate-200'
      }`}
    >
      {labelText}
      {typeof count === 'number' ? ` (${count})` : ''}
    </button>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          {isPatient ? 'My Health Records' : 'Health Records'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          {isPatient
            ? 'Consultation summaries, prescriptions, lab reports and your own uploaded documents.'
            : isDoctor
            ? 'Consultations, prescriptions and diagnostic work you issued at this hospital.'
            : 'All consultations, prescriptions and lab reports recorded at this hospital.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tabButton('visits', 'Visits', total)}
        {tabButton('labs', 'Lab reports', labs.length)}
        {isPatient && tabButton('documents', 'My documents', documents.length)}
      </div>

      {flash && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-semibold text-emerald-800 flex items-center justify-between">
          <span>{flash}</span>
          <button type="button" onClick={() => setFlash(null)} aria-label="Dismiss">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] font-semibold text-rose-800 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <p className="text-xs text-slate-400 animate-pulse">Loading health records...</p>
      ) : tab === 'visits' ? (
        total === 0 ? (
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500 flex items-start space-x-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
            <span>
              No clinical records yet.{' '}
              {isPatient
                ? 'Records appear here after a doctor completes your consultation and issues a prescription.'
                : 'Records appear here after a consultation is saved.'}
            </span>
          </div>
        ) : (
          <ul className="space-y-3">
            {records.visits.map((visit) => {
              const prescriptions = records.prescriptions.filter((p) => p.visitId === visit.id);
              return (
                <li key={visit.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <div className="flex items-center space-x-2">
                      <Stethoscope className="w-4 h-4 text-teal-600" />
                      <h3 className="text-xs font-extrabold text-slate-900">{visit.diagnosis}</h3>
                    </div>
                    <span className="text-[11px] text-slate-500 flex items-center space-x-1">
                      <CalendarDays className="w-3 h-3" />
                      <span>{formatDate(visit.visitDate)}</span>
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    {doctorName(visit.doctorId)}
                    {!isPatient && ` · ${patientName(visit.patientId)}`}
                  </p>

                  <p className="text-xs text-slate-700 leading-relaxed">{visit.clinicalNotes}</p>

                  {visit.vitals && Object.keys(visit.vitals).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(visit.vitals).map(([key, value]) =>
                        value === undefined || value === null || value === '' ? null : (
                          <span
                            key={key}
                            className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-slate-100 text-slate-700"
                          >
                            {key}: {String(value)}
                          </span>
                        )
                      )}
                    </div>
                  )}

                  {prescriptions.map((prescription) => (
                    <div
                      key={prescription.id}
                      className="mt-2 p-3 bg-teal-50/60 border border-teal-200 rounded-xl space-y-2"
                    >
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-teal-800 flex items-center space-x-1">
                        <Pill className="w-3 h-3" />
                        <span>Prescription</span>
                      </p>
                      <ul className="space-y-1">
                        {prescription.medications.map((med) => (
                          <li
                            key={`${med.medicineName}-${med.dosage}`}
                            className="text-xs text-slate-800 flex items-start space-x-2"
                          >
                            <FileText className="w-3 h-3 text-teal-600 shrink-0 mt-0.5" />
                            <span>
                              <strong>{med.medicineName}</strong> · {med.dosage} · {med.frequency} ·{' '}
                              {med.duration}
                              {med.instructions ? ` — ${med.instructions}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {prescription.advice && (
                        <p className="text-[11px] text-teal-900">Advice: {prescription.advice}</p>
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => void handleDownloadPrescription(visit.id)}
                    className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download prescription PDF</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : tab === 'labs' ? (
        <div className="space-y-4">
          {isDoctor && doctorProfile && (
            <section className={card}>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
                <FlaskConical className="w-4 h-4 text-teal-600" />
                <span>Order a lab test</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  value={labTestName}
                  onChange={(e) => setLabTestName(e.target.value)}
                  placeholder="Test name (e.g. Lipid profile)"
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <select
                  value={labCategory}
                  onChange={(e) => setLabCategory(e.target.value as LabReport['category'])}
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="pathology">Pathology</option>
                  <option value="radiology">Radiology</option>
                  <option value="biochemistry">Biochemistry</option>
                  <option value="microbiology">Microbiology</option>
                </select>
                <select
                  value={labPatientId}
                  onChange={(e) => setLabPatientId(e.target.value)}
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="">Select patient</option>
                  {patientOptions.map((id) => (
                    <option key={id} value={id}>
                      {patientLabel(id, patientNames)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isOrderingLab}
                  onClick={() => void handleOrderLab()}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg"
                >
                  {isOrderingLab ? 'Ordering...' : 'Order test'}
                </button>
              </div>
            </section>
          )}

          {labs.length === 0 ? (
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500 flex items-start space-x-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
              <span>No lab reports yet.</span>
            </div>
          ) : (
            <ul className="space-y-3">
              {labs.map((report) => (
                <li key={report.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{report.testName}</p>
                      <p className="text-[11px] text-slate-500">
                        {report.category} · ordered {formatDate(report.orderedDate)} ·{' '}
                        {doctorName(report.doctorId)}
                        {!isPatient && ` · ${patientName(report.patientId)}`}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        report.status === 'ready'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {report.status}
                    </span>
                  </div>

                  {report.results && report.results.length > 0 && (
                    <ul className="text-[11px] text-slate-700 space-y-0.5">
                      {report.results.map((r) => (
                        <li key={`${r.testName}-${r.value}`}>
                          {r.testName}: <strong>{r.value}</strong> {r.unit}{' '}
                          {r.referenceRange && <span className="text-slate-400">({r.referenceRange})</span>}
                          {r.isAbnormal && <span className="text-rose-600 font-bold"> · abnormal</span>}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    {report.reportFileUrl && (
                      <a
                        href={report.reportFileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open report file</span>
                      </a>
                    )}
                    {isDoctor && report.status !== 'ready' && (
                      <label className="text-[11px] font-bold text-slate-700 flex items-center space-x-1 cursor-pointer">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>Attach report</span>
                        <input
                          type="file"
                          accept="application/pdf,image/png,image/jpeg"
                          className="hidden"
                          onChange={(e) => void handleAttachReport(report, e.target.files?.[0])}
                        />
                      </label>
                    )}
                    {isDoctor && report.status === 'ready' && (
                      <button
                        type="button"
                        onClick={() => void updateLabReportStatus(report.id, 'ready')}
                        className="text-[11px] font-bold text-slate-500 flex items-center space-x-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verified</span>
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <section className={card}>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <Upload className="w-4 h-4 text-teal-600" />
              <span>Upload a document</span>
            </h3>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                aria-label="Document category"
              >
                <option value="labReport">Lab report</option>
                <option value="prescription">Old prescription</option>
                <option value="discharge">Discharge summary</option>
                <option value="scan">Scan / X-ray</option>
                <option value="other">Other</option>
              </select>
              <label className="px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer inline-flex items-center space-x-1 w-fit">
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploading ? 'Uploading...' : 'Choose file'}</span>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={isUploading}
                  onChange={(e) => void handleUpload(e.target.files?.[0])}
                />
              </label>
              <p className="text-[10px] text-slate-400">PDF or image, up to 10 MB.</p>
            </div>
          </section>

          {documents.length === 0 ? (
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500 flex items-start space-x-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
              <span>No documents uploaded yet. Old prescriptions, scans and reports can live here.</span>
            </div>
          ) : (
            <ul className="space-y-2">
              {documents.map((documentRecord) => (
                <li
                  key={documentRecord.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{documentRecord.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {documentRecord.category} · {formatBytes(documentRecord.sizeBytes)} ·{' '}
                      {formatDate(documentRecord.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center space-x-3 shrink-0">
                    <a
                      href={documentRecord.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleShare(documentRecord)}
                      className="text-[11px] font-bold text-slate-600 hover:text-slate-900 flex items-center space-x-1"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {shareLinkFor && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 w-full max-w-md space-y-3">
            <div className="flex items-start justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center space-x-2">
                <Link2 className="w-4 h-4 text-teal-600" />
                <span>Secure share link</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShareLinkFor(null);
                  setGeneratedLink(null);
                }}
                aria-label="Close share dialog"
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              One document, time-boxed to 24 hours. The link cannot list your other records.
            </p>
            {generatedLink ? (
              <>
                <input
                  readOnly
                  value={generatedLink}
                  className="w-full px-3 py-2 text-[11px] font-mono border border-slate-300 rounded-xl bg-slate-50"
                  onFocus={(e) => e.target.select()}
                />
                <a
                  href={generatedLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-teal-700 hover:text-teal-900"
                >
                  Open the shared view
                </a>
              </>
            ) : (
              <p className="text-xs text-slate-400 animate-pulse">Creating link...</p>
            )}
            <p className="text-[10px] text-slate-400">{shareLinkFor.name}</p>
          </div>
        </div>
      )}
    </div>
  );
};
