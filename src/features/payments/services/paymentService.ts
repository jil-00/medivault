import { addDoc, collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { Appointment, Payment } from '../../records/types/data-model';
import { writeServerAuditLog } from '../../admin/services/adminService';
import { stripUndefined } from '../../../lib/utils';

const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

export type PaymentMethod = Payment['paymentMethod'];

/** Human-readable invoice number: MV-<hospital suffix>-<yyyymmdd>-<sequence>. */
export function buildInvoiceNumber(hospitalId: string, sequence: number, now = new Date()): string {
  const suffix = hospitalId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  return `MV-${suffix}-${date}-${String(sequence).padStart(4, '0')}`;
}

export function totalCollected(payments: Payment[]): number {
  return payments
    .filter((p) => p.status === 'success')
    .reduce((sum, p) => sum + p.amount, 0);
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export async function fetchPatientPayments(
  hospitalId: string,
  patientId: string
): Promise<Payment[]> {
  return loadPayments(hospitalId, patientId);
}

export async function fetchHospitalPayments(hospitalId: string): Promise<Payment[]> {
  return loadPayments(hospitalId, null);
}

async function loadPayments(hospitalId: string, patientId: string | null): Promise<Payment[]> {
  if (isTestEnv) return [];
  try {
    const constraints = [where('hospitalId', '==', hospitalId)];
    if (patientId) constraints.push(where('patientId', '==', patientId));
    const snap = await getDocs(query(collection(db, 'payments'), ...constraints));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Payment))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    return [];
  }
}

/** Appointments still awaiting payment at the counter. */
export async function fetchUnpaidAppointments(
  hospitalId: string,
  existingPayments: Payment[]
): Promise<Appointment[]> {
  if (isTestEnv) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'appointments'), where('hospitalId', '==', hospitalId))
    );
    const paidIds = new Set(existingPayments.map((p) => p.appointmentId));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Appointment))
      .filter(
        (a) =>
          a.paymentStatus === 'pending' &&
          !paidIds.has(a.id) &&
          a.status !== 'cancelled' &&
          a.status !== 'noShow'
      )
      .sort((a, b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime());
  } catch {
    return [];
  }
}

export interface CounterPaymentInput {
  amount: number;
  method: PaymentMethod;
  receivedBy: string;
  sequence: number;
  transactionId?: string;
}

/**
 * Records a payment taken at the counter. Online gateway capture is deliberately
 * out of scope, so this is an explicit manual record with an audit trail.
 */
export async function recordCounterPayment(
  hospitalId: string,
  appointment: Appointment,
  input: CounterPaymentInput
): Promise<Payment> {
  const now = new Date().toISOString();
  const invoiceNumber = buildInvoiceNumber(hospitalId, input.sequence);

  const payment: Omit<Payment, 'id'> = {
    hospitalId,
    appointmentId: appointment.id,
    patientId: appointment.patientId,
    amount: input.amount,
    currency: 'INR',
    paymentMethod: input.method,
    paymentGatewayTxnId: input.transactionId || undefined,
    status: 'success',
    invoiceNumber,
    paidAt: now,
    receivedBy: input.receivedBy,
    createdAt: now,
    updatedAt: now,
  };

  if (isTestEnv) return { id: `pay_${Date.now()}`, ...payment };

  const created = await addDoc(collection(db, 'payments'), stripUndefined(payment));
  await updateDoc(doc(db, 'appointments', appointment.id), {
    paymentStatus: 'completed',
    updatedAt: now,
  });
  await writeServerAuditLog({
    hospitalId,
    action: 'CREATE',
    resourceType: 'appointment',
    resourceId: appointment.id,
    details: { event: 'payment_recorded', amount: input.amount, method: input.method, invoiceNumber },
    actorRole: 'receptionist',
  });

  return { id: created.id, ...payment };
}
