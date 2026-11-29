export interface HealthRecord {
  id: string;
  hospitalId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  diagnosis: string;
  symptoms: string[];
  prescription: Array<{
    medicine: string;
    dosage: string;
    frequency: string;
    duration: string;
  }>;
  attachmentUrls?: string[];
  createdAt: string; // ISO 8601 UTC timestamp
  updatedAt: string; // ISO 8601 UTC timestamp
}
