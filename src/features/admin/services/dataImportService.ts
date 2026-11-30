import { Doctor } from '../../records/types/data-model';
import { saveDoctor } from './adminService';

export type ImportKind = 'doctors' | 'departments';

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

export interface ImportError {
  row: number;
  message: string;
}

export interface DoctorImportRow {
  name: string;
  email: string;
  phone: string;
  departmentId: string;
  specialization: string;
  registrationNumber: string;
  consultationFee: number;
  qualifications: string[];
  languages: string[];
  availableDays: string[];
}

export interface ImportPreview<T> {
  valid: T[];
  errors: ImportError[];
}

/** RFC 4180-ish parser: quoted cells, escaped quotes and CRLF all supported. */
export function parseCsv(text: string): CsvTable {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some((value) => value !== '')) rows.push(row);

  const [headers = [], ...body] = rows;
  return {
    headers: headers.map((h) => h.toLowerCase().replace(/\s+/g, '')),
    rows: body,
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateDoctorCsv(
  table: CsvTable,
  departments: { id: string; code: string }[]
): ImportPreview<DoctorImportRow> {
  const required = ['name', 'email', 'phone', 'department', 'specialization', 'registrationnumber', 'fee'];
  const missing = required.filter((column) => !table.headers.includes(column));
  if (missing.length > 0) {
    return { valid: [], errors: [{ row: 1, message: `Missing columns: ${missing.join(', ')}` }] };
  }

  const column = (row: string[], name: string): string =>
    row[table.headers.indexOf(name)]?.trim() ?? '';
  const departmentByCode = new Map(departments.map((d) => [d.code.toLowerCase(), d.id]));
  const departmentById = new Set(departments.map((d) => d.id));

  const valid: DoctorImportRow[] = [];
  const errors: ImportError[] = [];
  const seenEmails = new Set<string>();

  table.rows.forEach((row, index) => {
    const line = index + 2;
    const name = column(row, 'name');
    const email = column(row, 'email').toLowerCase();
    const phone = column(row, 'phone');
    const departmentRaw = column(row, 'department');
    const specialization = column(row, 'specialization');
    const registrationNumber = column(row, 'registrationnumber');
    const fee = Number(column(row, 'fee'));

    if (name.length < 2) return errors.push({ row: line, message: 'Doctor name is too short.' });
    if (!EMAIL.test(email)) return errors.push({ row: line, message: 'Email is invalid.' });
    if (seenEmails.has(email)) return errors.push({ row: line, message: 'Duplicate email in file.' });
    if (phone.replace(/\D/g, '').length < 10) {
      return errors.push({ row: line, message: 'Phone needs at least 10 digits.' });
    }
    const departmentId =
      departmentByCode.get(departmentRaw.toLowerCase()) ??
      (departmentById.has(departmentRaw) ? departmentRaw : undefined);
    if (!departmentId) {
      return errors.push({ row: line, message: `Unknown department "${departmentRaw}".` });
    }
    if (!registrationNumber) {
      return errors.push({ row: line, message: 'Registration number is required.' });
    }
    if (!Number.isFinite(fee) || fee < 0) {
      return errors.push({ row: line, message: 'Fee must be a non-negative number.' });
    }

    seenEmails.add(email);
    valid.push({
      name,
      email,
      phone,
      departmentId,
      specialization: specialization || 'General Medicine',
      registrationNumber,
      consultationFee: fee,
      qualifications: (column(row, 'qualifications') || 'MBBS')
        .split('|')
        .map((q) => q.trim())
        .filter(Boolean),
      languages: (column(row, 'languages') || 'English')
        .split('|')
        .map((l) => l.trim())
        .filter(Boolean),
      availableDays: (column(row, 'availabledays') || 'Monday|Tuesday|Wednesday|Thursday|Friday')
        .split('|')
        .map((d) => d.trim())
        .filter(Boolean),
    });
  });

  return { valid, errors };
}

/** Persists validated rows one by one; a failure is reported per row, never swallowed. */
export async function importDoctors(
  hospitalId: string,
  rows: DoctorImportRow[]
): Promise<{ imported: number; errors: ImportError[] }> {
  const errors: ImportError[] = [];
  let imported = 0;

  for (const [index, row] of rows.entries()) {
    try {
      await saveDoctor({
        ...row,
        hospitalId,
        slotDurationMinutes: 15,
        isActive: true,
      } as Omit<Doctor, 'id' | 'createdAt' | 'updatedAt' | 'userId'>);
      imported++;
    } catch {
      errors.push({ row: index + 2, message: `Could not save ${row.name}.` });
    }
  }

  return { imported, errors };
}

export const DOCTOR_IMPORT_TEMPLATE = [
  'name,email,phone,department,specialization,registrationNumber,fee,qualifications,languages,availableDays',
  'Dr. Meera Iyer,meera.iyer@example.com,+919812340001,CARD,Interventional Cardiology,TSMC-9001,1200,MBBS|MD|DM,English|Telugu,Mon|Tue|Wed|Thu|Fri',
].join('\n');
