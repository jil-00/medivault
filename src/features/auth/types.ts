export type UserRole =
  | 'patient'
  | 'doctor'
  | 'receptionist'
  | 'hospitalAdmin'
  | 'superAdmin';

export interface UserCustomClaims {
  hospitalId?: string;
  role?: UserRole;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: UserRole;
  hospitalId: string;
  createdAt: string; // UTC ISO 8601
  updatedAt: string; // UTC ISO 8601
}
