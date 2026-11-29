import React, { useState } from 'react';
import {
  Palette,
  Globe2,
  BellRing,
  AlertOctagon,
  Save,
  CheckCircle2,
} from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { updateHospitalSettings } from '../services/adminService';

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST • UTC+05:30)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST • UTC+04:00)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT • UTC+08:00)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST • UTC+00:00)' },
  { value: 'America/New_York', label: 'America/New_York (EST • UTC-05:00)' },
];

export const AdminSettingsPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const primaryColor = hospital?.primaryColor ?? '#0f766e';
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  const [notification, setNotification] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state initialized with active hospital profile
  const [formData, setFormData] = useState({
    name: hospital?.name || 'Apollo Health City',
    slug: hospital?.slug || 'apollo-city',
    logo: hospital?.logo || '',
    primaryColor: hospital?.primaryColor || '#0f766e',
    emergencyNumber: hospital?.emergencyNumber || '+91 1066',
    phone: hospital?.phone || '+91 40 2360 7777',
    timezone: hospital?.timezone || 'Asia/Kolkata',
    street: hospital?.address.street || 'Road No 72, Film Nagar',
    city: hospital?.address.city || 'Hyderabad',
    state: hospital?.address.state || 'Telangana',
    zip: hospital?.address.zip || '500096',
    country: hospital?.address.country || 'India',
    // Cancellation policy
    cancellationCutoffHours: hospital?.cancellationPolicy?.cutoffHours ?? 2,
    refundPercentage: hospital?.cancellationPolicy?.refundPercentage ?? 100,
    allowSelfCancellation: hospital?.cancellationPolicy?.allowSelfCancellation ?? true,
    cancellationNotes:
      hospital?.cancellationPolicy?.notes ||
      'No cancellations permitted within 2 hours of scheduled consultation.',
    // Reminder settings
    reminderSms: hospital?.reminderSettings?.channels.includes('sms') ?? true,
    reminderWhatsapp: hospital?.reminderSettings?.channels.includes('whatsapp') ?? true,
    reminderEmail: hospital?.reminderSettings?.channels.includes('email') ?? false,
    reminderPush: hospital?.reminderSettings?.channels.includes('push') ?? false,
    leadTime24h: hospital?.reminderSettings?.leadTimeHours.includes(24) ?? true,
    leadTime2h: hospital?.reminderSettings?.leadTimeHours.includes(2) ?? true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setNotification(null);

    try {
      const channels: ('sms' | 'whatsapp' | 'email' | 'push')[] = [];
      if (formData.reminderSms) channels.push('sms');
      if (formData.reminderWhatsapp) channels.push('whatsapp');
      if (formData.reminderEmail) channels.push('email');
      if (formData.reminderPush) channels.push('push');

      const leadTimeHours: number[] = [];
      if (formData.leadTime24h) leadTimeHours.push(24);
      if (formData.leadTime2h) leadTimeHours.push(2);

      await updateHospitalSettings(activeHospitalId, {
        name: formData.name,
        logo: formData.logo,
        primaryColor: formData.primaryColor,
        emergencyNumber: formData.emergencyNumber,
        phone: formData.phone,
        timezone: formData.timezone,
        address: {
          street: formData.street,
          city: formData.city,
          state: formData.state,
          zip: formData.zip,
          country: formData.country,
        },
        cancellationPolicy: {
          cutoffHours: Number(formData.cancellationCutoffHours),
          refundPercentage: Number(formData.refundPercentage),
          allowSelfCancellation: formData.allowSelfCancellation,
          notes: formData.cancellationNotes,
        },
        reminderSettings: {
          channels,
          leadTimeHours,
          enabled: channels.length > 0,
        },
      });

      setNotification('Hospital tenant settings updated and audit log recorded.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Tenant Configuration & Hospital Policies
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Configure hospital branding, emergency contacts, localized timezone, cancellation rules, and patient notification dispatch.
          </p>
        </div>

        {notification && (
          <div className="flex items-center space-x-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{notification}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. BRANDING & IDENTITY */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2.5 border-b border-slate-100 pb-3">
            <Palette className="w-5 h-5 text-teal-700" />
            <h3 className="text-sm font-extrabold text-slate-900">Hospital Branding & Identity</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700">Hospital Display Name</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">URL Route Slug</label>
              <input
                type="text"
                disabled
                value={formData.slug}
                className="mt-1 w-full px-3 py-2 text-xs font-mono bg-slate-100 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Primary Brand Color</label>
              <div className="mt-1 flex items-center space-x-3">
                <input
                  type="color"
                  value={formData.primaryColor}
                  onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                  className="w-10 h-10 rounded-xl cursor-pointer border border-slate-300"
                />
                <input
                  type="text"
                  value={formData.primaryColor}
                  onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs font-mono uppercase border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Logo Image URL</label>
              <input
                type="url"
                value={formData.logo}
                onChange={(e) => setFormData({ ...formData, logo: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Emergency Hotline</label>
              <input
                type="text"
                required
                value={formData.emergencyNumber}
                onChange={(e) => setFormData({ ...formData, emergencyNumber: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs font-bold text-red-700 border border-red-300 bg-red-50/50 rounded-xl focus:ring-2 focus:ring-red-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">General Contact Phone</label>
              <input
                type="text"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 2. TIMEZONE & LOCALIZATION */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2.5 border-b border-slate-100 pb-3">
            <Globe2 className="w-5 h-5 text-teal-700" />
            <h3 className="text-sm font-extrabold text-slate-900">Hospital Timezone & Localization</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700">Hospital Timezone</label>
              <select
                value={formData.timezone}
                onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-400 mt-1">
                All appointment timestamps are stored in UTC and rendered in this timezone.
              </p>
            </div>
          </div>
        </div>

        {/* 3. CANCELLATION POLICY */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2.5 border-b border-slate-100 pb-3">
            <AlertOctagon className="w-5 h-5 text-amber-600" />
            <h3 className="text-sm font-extrabold text-slate-900">Appointment Cancellation Policy</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Minimum Cancellation Cutoff (Hours Before Appointment)
              </label>
              <div className="mt-1 flex items-center space-x-2">
                <input
                  type="number"
                  min={0}
                  max={72}
                  required
                  value={formData.cancellationCutoffHours}
                  onChange={(e) =>
                    setFormData({ ...formData, cancellationCutoffHours: Number(e.target.value) })
                  }
                  className="w-28 px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
                <span className="text-xs text-slate-600 font-medium">Hours prior to appointment</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                e.g., set to 2 to enforce no cancellations within 2 hours of consultation.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Refund Percentage on Permitted Cancellation
              </label>
              <div className="mt-1 flex items-center space-x-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={formData.refundPercentage}
                  onChange={(e) =>
                    setFormData({ ...formData, refundPercentage: Number(e.target.value) })
                  }
                  className="w-28 px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
                <span className="text-xs text-slate-600 font-medium">% Refund</span>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">Cancellation Policy Notice</label>
              <textarea
                rows={2}
                value={formData.cancellationNotes}
                onChange={(e) => setFormData({ ...formData, cancellationNotes: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 4. REMINDER SETTINGS */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2.5 border-b border-slate-100 pb-3">
            <BellRing className="w-5 h-5 text-teal-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Automated Patient Reminder Settings
            </h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Dispatch Notification Channels:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="flex items-center space-x-2 p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.reminderSms}
                    onChange={(e) => setFormData({ ...formData, reminderSms: e.target.checked })}
                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs font-bold text-slate-800">SMS</span>
                </label>

                <label className="flex items-center space-x-2 p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.reminderWhatsapp}
                    onChange={(e) => setFormData({ ...formData, reminderWhatsapp: e.target.checked })}
                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs font-bold text-emerald-800">WhatsApp</span>
                </label>

                <label className="flex items-center space-x-2 p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.reminderEmail}
                    onChange={(e) => setFormData({ ...formData, reminderEmail: e.target.checked })}
                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs font-bold text-slate-800">Email</span>
                </label>

                <label className="flex items-center space-x-2 p-3 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.reminderPush}
                    onChange={(e) => setFormData({ ...formData, reminderPush: e.target.checked })}
                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-xs font-bold text-slate-800">Push App</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Scheduled Reminder Delivery Windows:
              </label>
              <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={formData.leadTime24h}
                    onChange={(e) => setFormData({ ...formData, leadTime24h: e.target.checked })}
                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span>24 Hours Prior to Appointment</span>
                </label>
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={formData.leadTime2h}
                    onChange={(e) => setFormData({ ...formData, leadTime2h: e.target.checked })}
                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                  />
                  <span>2 Hours Prior to Appointment</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center space-x-2 px-6 py-3 text-white rounded-xl text-xs font-bold shadow-md transition-opacity hover:opacity-95"
            style={{ backgroundColor: primaryColor }}
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving Settings...' : 'Save Hospital Tenant Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
