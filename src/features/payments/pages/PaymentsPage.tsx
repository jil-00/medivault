import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, IndianRupee, Receipt } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { useAuth } from '../../../contexts/AuthContext';
import { Appointment, Payment } from '../../records/types/data-model';
import {
  PaymentMethod,
  fetchHospitalPayments,
  fetchPatientPayments,
  fetchUnpaidAppointments,
  formatInr,
  recordCounterPayment,
  totalCollected,
} from '../services/paymentService';
import { fetchPatientNames, patientLabel } from '../../patients/services/patientService';
import { toUserMessage } from '../../../lib/errors';

const METHODS: PaymentMethod[] = ['cash', 'upi', 'card', 'insurance'];

export const PaymentsPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const { user } = useAuth();
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';
  const isPatient = user?.role === 'patient';

  const [payments, setPayments] = useState<Payment[]>([]);
  const [unpaid, setUnpaid] = useState<Appointment[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [methods, setMethods] = useState<Record<string, PaymentMethod>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const rows = isPatient
        ? await fetchPatientPayments(activeHospitalId, user.uid)
        : await fetchHospitalPayments(activeHospitalId);
      setPayments(rows);

      if (!isPatient) {
        const pending = await fetchUnpaidAppointments(activeHospitalId, rows);
        setUnpaid(pending);
        setNames(await fetchPatientNames(activeHospitalId, pending.map((a) => a.patientId)));
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeHospitalId, isPatient, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRecord = async (appointment: Appointment) => {
    if (!user) return;
    setError(null);
    const amount = Number(amounts[appointment.id]);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid amount before recording the payment.');
      return;
    }
    setBusyId(appointment.id);
    try {
      const record = await recordCounterPayment(activeHospitalId, appointment, {
        amount,
        method: methods[appointment.id] ?? 'cash',
        receivedBy: user.uid,
        sequence: payments.length + 1,
      });
      setFlash(`Payment recorded · invoice ${record.invoiceNumber}`);
      await load();
    } catch (err) {
      setError(toUserMessage(err, 'Could not record this payment.'));
    } finally {
      setBusyId(null);
    }
  };

  const collected = totalCollected(payments);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          {isPatient ? 'Bills & payments' : 'Counter payments'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          {isPatient
            ? 'Consultation fees recorded against your visits at this hospital.'
            : 'Record cash or UPI payments against open invoices. Online gateway capture is not enabled.'}
        </p>
      </div>

      {flash && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-semibold text-emerald-800 flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{flash}</span>
        </div>
      )}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] font-semibold text-rose-800 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400">
            {isPatient ? 'Total paid' : 'Collected'}
          </p>
          <p className="text-lg font-black text-slate-900">{formatInr(collected)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400">Receipts</p>
          <p className="text-lg font-black text-slate-900">{payments.length}</p>
        </div>
        {!isPatient && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <p className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400">
              Awaiting payment
            </p>
            <p className="text-lg font-black text-slate-900">{unpaid.length}</p>
          </div>
        )}
      </div>

      {isLoading ? (
        <p className="text-xs text-slate-400 animate-pulse">Loading payments...</p>
      ) : (
        <>
          {!isPatient && unpaid.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
                <IndianRupee className="w-4 h-4 text-teal-600" />
                <span>Open invoices</span>
              </h3>
              <ul className="space-y-2">
                {unpaid.map((appointment) => (
                  <li
                    key={appointment.id}
                    className="p-3 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center gap-2 justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800">
                        {patientLabel(appointment.patientId, names)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {appointment.appointmentNumber} ·{' '}
                        {new Date(appointment.appointmentDate).toLocaleDateString()} ·{' '}
                        {appointment.status}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        value={amounts[appointment.id] ?? ''}
                        onChange={(e) =>
                          setAmounts((prev) => ({ ...prev, [appointment.id]: e.target.value }))
                        }
                        inputMode="decimal"
                        placeholder="Amount ₹"
                        aria-label={`Amount for ${appointment.appointmentNumber}`}
                        className="w-24 px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <select
                        value={methods[appointment.id] ?? 'cash'}
                        onChange={(e) =>
                          setMethods((prev) => ({
                            ...prev,
                            [appointment.id]: e.target.value as PaymentMethod,
                          }))
                        }
                        aria-label={`Payment method for ${appointment.appointmentNumber}`}
                        className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                      >
                        {METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m.toUpperCase()}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busyId === appointment.id}
                        onClick={() => void handleRecord(appointment)}
                        className="px-3 py-1.5 text-[11px] font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg flex items-center space-x-1"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>{busyId === appointment.id ? 'Saving...' : 'Record'}</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <Receipt className="w-4 h-4 text-teal-600" />
              <span>Payment history</span>
            </h3>
            {payments.length === 0 ? (
              <p className="text-xs text-slate-400">No payments recorded yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {payments.map((payment) => (
                  <li
                    key={payment.id}
                    className="py-2.5 flex items-center justify-between text-xs gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-bold text-slate-700">
                        {payment.invoiceNumber}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {payment.paymentMethod.toUpperCase()} ·{' '}
                        {payment.paidAt ? new Date(payment.paidAt).toLocaleDateString() : 'pending'} ·{' '}
                        {payment.status}
                        {!isPatient && ` · ${patientLabel(payment.patientId, names)}`}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900">{formatInr(payment.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
};
