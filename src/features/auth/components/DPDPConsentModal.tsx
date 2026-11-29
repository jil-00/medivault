import React from 'react';
import { ShieldCheck, FileText, CheckCircle2, X } from 'lucide-react';

interface DPDPConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept: () => void;
}

export const DPDPConsentModal: React.FC<DPDPConsentModalProps> = ({
  isOpen,
  onClose,
  onAccept,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Data Protection & Privacy Notice
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Compliant with Digital Personal Data Protection (DPDP) Act, 2023
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-600 leading-relaxed">
          <div className="bg-teal-50/60 border border-teal-200/60 rounded-xl p-4 text-teal-900 space-y-1">
            <p className="font-bold flex items-center space-x-1.5">
              <FileText className="w-4 h-4 text-teal-700" />
              <span>Summary of Data Processing</span>
            </p>
            <p className="text-teal-800">
              MediVault operates under strict multi-tenant hospital data isolation. Your health records and identity data are accessible strictly to your registered hospital and consulting physicians.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-slate-800 text-sm mb-1.5">
              1. What Personal Data We Collect
            </h4>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Identity Details:</strong> Full legal name, date of birth, gender.</li>
              <li><strong>Contact Information:</strong> Verified mobile phone number and optional email address.</li>
              <li><strong>Health Identifiers:</strong> Optional Ayushman Bharat Health Account (ABHA ID) for nationwide EHR interoperability.</li>
              <li><strong>Clinical Records:</strong> OPD consultation notes, diagnoses, prescriptions, and lab attachments uploaded by hospital staff.</li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-800 text-sm mb-1.5">
              2. Purpose of Collection
            </h4>
            <p>
              Your data is collected solely for the following specified healthcare purposes:
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-1">
              <li>Facilitating scheduled doctor consultations and issuing OPD queue tokens.</li>
              <li>Maintaining a continuous and confidential digital health record.</li>
              <li>Contacting you or your designated emergency contacts in acute medical situations.</li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-800 text-sm mb-1.5">
              3. Data Principal Rights (Under DPDP Act 2023)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="font-semibold text-slate-700">Right to Information</p>
                <p className="text-[11px] text-slate-500">View all personal data and medical history processed by this hospital.</p>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="font-semibold text-slate-700">Right to Correction</p>
                <p className="text-[11px] text-slate-500">Request updates to outdated or inaccurate demographic information.</p>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="font-semibold text-slate-700">Right to Withdraw</p>
                <p className="text-[11px] text-slate-500">Withdraw consent for non-statutory data processing at any time.</p>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="font-semibold text-slate-700">Grievance Redressal</p>
                <p className="text-[11px] text-slate-500">Contact the hospital Data Protection Officer (DPO) for privacy complaints.</p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-slate-800 text-sm mb-1.5">
              4. Data Retention & Multi-Tenant Boundary
            </h4>
            <p>
              Your personal data is encrypted in transit and at rest. Documents are segregated under this hospital's unique tenant ID (<code className="text-teal-700 font-mono">hospitalId</code>). No cross-hospital sharing occurs without explicit patient authorization.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-6 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Review Later
          </button>
          <button
            type="button"
            onClick={() => {
              onAccept();
              onClose();
            }}
            className="inline-flex items-center space-x-1.5 px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>I Understand & Consent</span>
          </button>
        </div>
      </div>
    </div>
  );
};
