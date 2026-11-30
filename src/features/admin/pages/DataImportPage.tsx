import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { Department } from '../../records/types/data-model';
import { fetchDepartments } from '../../admin/services/adminService';
import {
  DOCTOR_IMPORT_TEMPLATE,
  ImportError,
  importDoctors,
  parseCsv,
  validateDoctorCsv,
} from '../services/dataImportService';

export const DataImportPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  const [csv, setCsv] = useState('');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [imported, setImported] = useState<number | null>(null);
  const [serverErrors, setServerErrors] = useState<ImportError[]>([]);

  useEffect(() => {
    void (async () => setDepartments(await fetchDepartments(activeHospitalId)))();
  }, [activeHospitalId]);

  const preview = useMemo(() => {
    if (!csv.trim()) return null;
    return validateDoctorCsv(
      parseCsv(csv),
      departments.map((d) => ({ id: d.id, code: d.code }))
    );
  }, [csv, departments]);

  const handleImport = async () => {
    if (!preview || preview.valid.length === 0) return;
    setIsImporting(true);
    setImported(null);
    setServerErrors([]);
    try {
      const result = await importDoctors(activeHospitalId, preview.valid);
      setImported(result.imported);
      setServerErrors(result.errors);
      if (result.errors.length === 0) setCsv('');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
          <FileSpreadsheet className="w-5 h-5 text-teal-600" />
          <span>Data import</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Bulk-load doctors into {hospital?.name ?? 'this hospital'} from a CSV export. Rows are
          validated before anything is written; invalid rows are skipped and listed.
        </p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-900">
        Imported doctors get a placeholder auth uid. Create their staff account and claims before they
        can sign in — importing only creates the clinical profile.
      </div>

      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
            Doctor CSV
          </h3>
          <button
            type="button"
            onClick={() => setCsv(DOCTOR_IMPORT_TEMPLATE)}
            className="text-[11px] font-bold text-teal-700 hover:text-teal-900"
          >
            Load template
          </button>
        </div>
        <p className="text-[11px] text-slate-500">
          Required columns: name, email, phone, department, specialization, registrationNumber, fee.
          Optional: qualifications, languages, availableDays — separate multiple values with <code>|</code>.
          Department accepts a code (e.g. <code>CARD</code>) or an id.
        </p>
        <label className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer w-fit">
          <UploadCloud className="w-3.5 h-3.5" />
          <span>Choose CSV file</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void file.text().then(setCsv);
            }}
          />
        </label>
        <textarea
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          rows={8}
          spellCheck={false}
          placeholder={DOCTOR_IMPORT_TEMPLATE}
          className="w-full px-3 py-2 text-[11px] font-mono border border-slate-300 rounded-xl"
        />
      </section>

      {preview && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
            Preview · {preview.valid.length} ready, {preview.errors.length} rejected
          </h3>

          {preview.valid.length > 0 && (
            <ul className="space-y-1 text-[11px] text-slate-700">
              {preview.valid.slice(0, 5).map((row) => (
                <li key={row.email} className="flex items-center space-x-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>
                    {row.name} · {row.email} · ₹{row.consultationFee}
                  </span>
                </li>
              ))}
              {preview.valid.length > 5 && (
                <li className="text-slate-400">…and {preview.valid.length - 5} more</li>
              )}
            </ul>
          )}

          {preview.errors.length > 0 && (
            <ul className="space-y-1 text-[11px] text-rose-700">
              {preview.errors.map((error) => (
                <li key={`${error.row}-${error.message}`} className="flex items-start space-x-1">
                  <AlertCircle className="w-3 h-3 shrink-0 mt-0.5" />
                  <span>
                    Row {error.row}: {error.message}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            disabled={isImporting || preview.valid.length === 0}
            onClick={() => void handleImport()}
            className="px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-xl"
          >
            {isImporting ? 'Importing...' : `Import ${preview.valid.length} doctors`}
          </button>
        </section>
      )}

      {imported !== null && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-semibold text-emerald-800">
          Imported {imported} doctor{imported === 1 ? '' : 's'}.
          {serverErrors.length > 0 && ` ${serverErrors.length} row(s) failed.`}
        </div>
      )}
    </div>
  );
};
