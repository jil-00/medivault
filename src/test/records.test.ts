import { describe, it, expect } from 'vitest';
import { fetchPatientClinicalRecords, sortByDateDesc } from '../features/records/services/recordsService';

describe('Clinical record ordering', () => {
  it('sorts records newest first by createdAt', () => {
    const sorted = sortByDateDesc([
      { id: 'old', createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'new', createdAt: '2026-06-01T00:00:00.000Z' },
      { id: 'mid', createdAt: '2026-03-01T00:00:00.000Z' },
    ]);
    expect(sorted.map((r) => r.id)).toEqual(['new', 'mid', 'old']);
  });

  it('falls back to visitDate when createdAt is missing', () => {
    const sorted = sortByDateDesc([
      { id: 'withDate', visitDate: '2026-05-01T00:00:00.000Z' },
      { id: 'withTimestamp', createdAt: '2026-02-01T00:00:00.000Z' },
    ]);
    expect(sorted.map((r) => r.id)).toEqual(['withDate', 'withTimestamp']);
  });

  it('does not mutate the input array', () => {
    const input = [
      { id: 'a', createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'b', createdAt: '2026-02-01T00:00:00.000Z' },
    ];
    sortByDateDesc(input);
    expect(input.map((r) => r.id)).toEqual(['a', 'b']);
  });
});

describe('Patient clinical records (test runtime)', () => {
  it('returns empty collections instead of throwing', async () => {
    const records = await fetchPatientClinicalRecords('hosp_apollo_01', 'patient_test');
    expect(records).toEqual({ visits: [], prescriptions: [] });
  });
});
