import { describe, expect, it } from 'vitest';
import { Appointment, Payment, Rating } from '../features/records/types/data-model';
import { nextTokenNumber, sortByQueuePosition, localDateKey } from '../features/reception/services/receptionService';
import { calculateBmi } from '../features/doctor/services/consultationService';
import { buildInvoiceNumber, totalCollected } from '../features/payments/services/paymentService';
import { isShareLinkExpired, isAllowedDocument } from '../features/records/services/documentService';
import { appointmentsAwaitingRating, averageScore } from '../features/ratings/services/ratingService';
import { completedRate, countByStatus, revenueByDay, topDoctors } from '../features/analytics/services/analyticsService';
import { patientDocId } from '../features/patients/services/patientService';

function appointment(overrides: Partial<Appointment>): Appointment {
  return {
    id: 'apt_1',
    hospitalId: 'hosp_apollo_01',
    appointmentNumber: 'APO-20261201-100',
    patientId: 'pat_1',
    doctorId: 'doc_1',
    departmentId: 'dept_1',
    slotId: 'slot_1',
    appointmentDate: '2026-12-01T03:30:00.000Z',
    type: 'opd',
    status: 'booked',
    sequence: 0,
    chiefComplaint: 'Fever',
    paymentStatus: 'pending',
    bookedBy: 'patient',
    createdAt: '2026-11-30T00:00:00.000Z',
    updatedAt: '2026-11-30T00:00:00.000Z',
    ...overrides,
  } as Appointment;
}

describe('Reception queue tokens', () => {
  it('starts at token 1 on an empty day', () => {
    expect(nextTokenNumber([])).toBe(1);
  });

  it('issues one past the highest token already used', () => {
    const issued = [
      appointment({ id: 'a', tokenNumber: 1 }),
      appointment({ id: 'b', tokenNumber: 4 }),
    ];
    expect(nextTokenNumber(issued)).toBe(5);
  });

  it('ignores zero or missing tokens when computing the next number', () => {
    expect(nextTokenNumber([appointment({ tokenNumber: 0 }), appointment({ id: 'b' })])).toBe(1);
  });

  it('orders the queue by token, then appointment time', () => {
    const rows = [
      appointment({ id: 'late', tokenNumber: 3 }),
      appointment({ id: 'first', tokenNumber: 1 }),
      appointment({ id: 'second', tokenNumber: 2 }),
    ];
    expect(sortByQueuePosition(rows).map((a) => a.id)).toEqual(['first', 'second', 'late']);
  });
});

describe('Hospital-local date', () => {
  it('rolls 20:00 UTC to the next day in Asia/Kolkata', () => {
    expect(localDateKey('2026-12-01T20:00:00.000Z', 'Asia/Kolkata')).toBe('2026-12-02');
  });

  it('keeps 03:30 UTC on the same day in Asia/Kolkata', () => {
    expect(localDateKey('2026-12-01T03:30:00.000Z', 'Asia/Kolkata')).toBe('2026-12-01');
  });
});

describe('Vitals', () => {
  it('computes BMI from metric vitals', () => {
    expect(calculateBmi(70, 175)).toBe(22.9);
  });

  it('returns undefined when weight or height is missing', () => {
    expect(calculateBmi(undefined, 175)).toBeUndefined();
    expect(calculateBmi(70, 0)).toBeUndefined();
  });
});

describe('Billing', () => {
  it('builds a readable invoice number', () => {
    expect(buildInvoiceNumber('hosp_apollo_01', 7, new Date('2026-12-01T06:00:00Z'))).toBe(
      'MV-HOSP-20261201-0007'
    );
  });

  it('counts only successful payments', () => {
    const payments = [
      { amount: 1200, status: 'success' },
      { amount: 500, status: 'refunded' },
      { amount: 300, status: 'success' },
    ] as Payment[];
    expect(totalCollected(payments)).toBe(1500);
  });
});

describe('Secure document sharing', () => {
  it('treats a past expiry as expired', () => {
    expect(isShareLinkExpired({ expiresAt: '2026-01-01T00:00:00Z' }, new Date('2026-06-01'))).toBe(true);
  });

  it('keeps a future expiry valid', () => {
    expect(isShareLinkExpired({ expiresAt: '2026-12-02T00:00:00Z' }, new Date('2026-12-01'))).toBe(false);
  });

  it('rejects executables and oversized files', () => {
    const exe = new File(['x'], 'setup.exe', { type: 'application/x-msdownload' });
    const big = new File([new Uint8Array(11 * 1024 * 1024)], 'scan.pdf', { type: 'application/pdf' });
    const ok = new File(['x'], 'report.pdf', { type: 'application/pdf' });
    expect(isAllowedDocument(exe)).toBe(false);
    expect(isAllowedDocument(big)).toBe(false);
    expect(isAllowedDocument(ok)).toBe(true);
  });
});

describe('Ratings', () => {
  const completed = appointment({ id: 'done', status: 'completed' });
  const other = appointment({ id: 'done2', status: 'completed' });

  it('hides appointments that were already reviewed', () => {
    const ratings = [{ appointmentId: 'done' }] as Rating[];
    expect(appointmentsAwaitingRating([completed, other], ratings).map((a) => a.id)).toEqual(['done2']);
  });

  it('averages scores to one decimal', () => {
    expect(averageScore([{ score: 5 }, { score: 4 }] as Rating[])).toBe(4.5);
    expect(averageScore([])).toBeNull();
  });
});

describe('Analytics', () => {
  it('counts appointments by status and completion rate', () => {
    const rows = [
      appointment({ id: '1', status: 'completed' }),
      appointment({ id: '2', status: 'completed' }),
      appointment({ id: '3', status: 'cancelled' }),
      appointment({ id: '4', status: 'booked' }),
    ];
    expect(countByStatus(rows)).toEqual({ completed: 2, cancelled: 1, booked: 1 });
    expect(completedRate(rows)).toBe(50);
  });

  it('buckets revenue into the last seven days', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    const payments = [
      { status: 'success', paidAt: '2026-12-01T05:00:00Z', amount: 400 },
      { status: 'success', paidAt: '2026-11-25T05:00:00Z', amount: 200 },
      { status: 'refunded', paidAt: '2026-12-01T06:00:00Z', amount: 900 },
    ] as Payment[];
    const series = revenueByDay(payments, 7, now);
    expect(series).toHaveLength(7);
    expect(series.at(-1)).toEqual({ day: '12-01', total: 400 });
    // 25 Nov is inside the 7-day window; the refunded payment is excluded.
    expect(series.reduce((sum, b) => sum + b.total, 0)).toBe(600);
  });

  it('keys a patient profile per hospital, not per uid alone', () => {
    expect(patientDocId('hosp_apollo_01', 'uid_1')).toBe('hosp_apollo_01__uid_1');
    expect(patientDocId('hosp_metro_02', 'uid_1')).toBe('hosp_metro_02__uid_1');
    expect(patientDocId('hosp_apollo_01', 'uid_1')).not.toBe(
      patientDocId('hosp_metro_02', 'uid_1')
    );
    expect(patientDocId('hosp_apollo_01', 'uid_1')).not.toBe('uid_1');
  });

  it('ranks doctors by completed consultations', () => {
    const rows = [
      appointment({ id: '1', status: 'completed', doctorId: 'doc_a' }),
      appointment({ id: '2', status: 'completed', doctorId: 'doc_a' }),
      appointment({ id: '3', status: 'completed', doctorId: 'doc_b' }),
      appointment({ id: '4', status: 'cancelled', doctorId: 'doc_b' }),
    ];
    const leaders = topDoctors(rows, [
      { id: 'doc_a', name: 'Dr A' },
      { id: 'doc_b', name: 'Dr B' },
    ] as never[]);
    expect(leaders[0]).toEqual({ doctorId: 'doc_a', name: 'Dr A', consultations: 2 });
    expect(leaders[1]?.consultations).toBe(1);
  });
});
