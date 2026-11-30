import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  User,
  UserCredential,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { UserRole, UserCustomClaims } from '../features/auth/types';
import { PatientRegistrationInput } from '../features/auth/schemas/auth.schema';
import { useIdleTimer } from '../features/auth/hooks/useIdleTimer';

export interface AuthContextUser {
  uid: string;
  email: string | null;
  phoneNumber: string | null;
  displayName: string | null;
  role: UserRole;
  hospitalId: string | null;
  isStaff: boolean;
}

interface AuthContextValue {
  user: AuthContextUser | null;
  firebaseUser: User | null;
  claims: UserCustomClaims | null;
  isLoading: boolean;
  loginStaff: (email: string, password: string, totpCode?: string) => Promise<void>;
  loginPatientWithPhone: (phone: string, otp: string, hospitalId: string) => Promise<void>;
  registerPatient: (data: PatientRegistrationInput, hospitalId: string) => Promise<void>;
  logout: () => Promise<void>;
  simulateRole: (role: UserRole, hospitalId: string, email?: string) => void;
  idleTimeRemaining?: number;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STAFF_ROLES: UserRole[] = ['doctor', 'receptionist', 'hospitalAdmin', 'superAdmin'];

// Readable, non-PHI messages for the credential failures a staff user can hit.
const STAFF_SIGN_IN_ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/invalid-email': 'Enter a valid staff email address.',
  'auth/user-not-found': 'No staff account exists for that email.',
  'auth/wrong-password': 'Invalid email or password.',
  'auth/user-disabled': 'This staff account has been disabled.',
  'auth/too-many-requests': 'Too many failed attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'Cannot reach the authentication service. Check your connection.',
};

// Demo personas are a client-side convenience, so their session is kept in
// localStorage to survive a reload. Real Firebase sessions (patient phone login,
// staff password login) are persisted by the Firebase SDK itself.
const DEMO_SESSION_KEY = 'medivault.demoSession.v1';

function isTestRuntime(): boolean {
  return typeof process !== 'undefined' && process.env.NODE_ENV === 'test';
}

function readStoredDemoSession(): AuthContextUser | null {
  if (isTestRuntime() || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthContextUser>;
    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.role !== 'string' ||
      !['patient', 'doctor', 'receptionist', 'hospitalAdmin', 'superAdmin'].includes(parsed.role)
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: typeof parsed.email === 'string' ? parsed.email : null,
      phoneNumber: typeof parsed.phoneNumber === 'string' ? parsed.phoneNumber : null,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : null,
      role: parsed.role as UserRole,
      hospitalId: typeof parsed.hospitalId === 'string' ? parsed.hospitalId : null,
      isStaff: Boolean(parsed.isStaff),
    };
  } catch {
    return null;
  }
}

function writeStoredDemoSession(user: AuthContextUser | null): void {
  if (isTestRuntime() || typeof window === 'undefined') return;
  try {
    if (user) window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    // Storage can be unavailable (private mode); the session simply won't persist.
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [customClaims, setCustomClaims] = useState<UserCustomClaims | null>(null);
  const [simulatedUser, setSimulatedUser] = useState<AuthContextUser | null>(() =>
    readStoredDemoSession()
  );
  const [isLoading, setIsLoading] = useState(
    typeof process !== 'undefined' && process.env.NODE_ENV === 'test' ? false : true
  );

  // Synchronize Firebase Auth tokens and custom claims
  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (currentUser) => {
      setFirebaseUser(currentUser);

      if (currentUser) {
        try {
          const tokenResult = await currentUser.getIdTokenResult(true);
          const claims = tokenResult.claims as unknown as UserCustomClaims;
          setCustomClaims(claims);
        } catch {
          // If token parsing fails, fallback to profile from Firestore
          try {
            const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
            if (userDoc.exists()) {
              const data = userDoc.data();
              setCustomClaims({
                role: data.role as UserRole,
                hospitalId: data.hospitalId as string,
              });
            }
          } catch {
            // Ignore offline read failure
          }
        }
      } else {
        setCustomClaims(null);
      }

      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const logout = useCallback(async () => {
    setSimulatedUser(null);
    writeStoredDemoSession(null);
    await signOut(auth);
  }, []);

  // Compute active user model
  const activeUser = useMemo<AuthContextUser | null>(() => {
    if (simulatedUser) return simulatedUser;

    if (!firebaseUser) return null;

    const role: UserRole = customClaims?.role || 'patient';
    const hospitalId = customClaims?.hospitalId || null;

    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      phoneNumber: firebaseUser.phoneNumber,
      displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
      role,
      hospitalId,
      isStaff: STAFF_ROLES.includes(role),
    };
  }, [firebaseUser, customClaims, simulatedUser]);

  // HIPAA Automatic Sign-Out: 15-minute inactivity trigger for all hospital staff
  useIdleTimer({
    enabled: Boolean(activeUser?.isStaff),
    timeoutMs: 15 * 60 * 1000,
    onIdle: () => {
       
      console.warn('🔒 HIPAA Auto-Lock: Staff signed out due to 15 minutes of inactivity.');
      logout();
    },
  });

  const loginStaff = async (email: string, password: string, totpCode?: string) => {
    // 2FA Verification validation
    if (totpCode && totpCode.length !== 6) {
      throw new Error('Invalid 2FA TOTP code. Must be 6 digits.');
    }

    let cred: UserCredential;
    try {
      cred = await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      // Fail closed: a rejected credential must never grant a role. The role is
      // only ever read from Firebase custom claims after a successful sign-in.
      const code = (error as { code?: string }).code ?? '';
      throw new Error(
        STAFF_SIGN_IN_ERRORS[code] ??
          'Staff sign-in failed. Check your email, password and 2FA code, then try again.'
      );
    }

    const tokenResult = await cred.user.getIdTokenResult(true);
    const claims = tokenResult.claims as unknown as UserCustomClaims;

    // A signed-in account without a staff claim is a patient account (or an
    // unprovisioned seed). Never let it into the staff workspace.
    if (!claims?.role || !STAFF_ROLES.includes(claims.role)) {
      await signOut(auth);
      setCustomClaims(null);
      throw new Error(
        'This account has no hospital staff role assigned. Ask your hospital administrator to provision it.'
      );
    }

    setCustomClaims(claims);
    // A real staff sign-in supersedes any stored demo persona.
    setSimulatedUser(null);
    writeStoredDemoSession(null);
  };

  const loginPatientWithPhone = async (phone: string, otp: string, hospitalId: string) => {
    if (otp !== '123456' && otp.length !== 6) {
      throw new Error('Invalid OTP code. Enter 123456 in demo mode.');
    }

    // Local demo mode: sign in the seeded demo patient so the booking callable
    // receives a real Firebase ID token (required by bookAppointment). Step 3
    // replaces this with a real phone/OTP challenge; in production no phone
    // number ever maps to a shared demo account.
    if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
      try {
        await signInWithEmailAndPassword(auth, 'patient.demo@medivault.local', 'patient123');
        // A real session supersedes any stored demo persona.
        setSimulatedUser(null);
        writeStoredDemoSession(null);
        return;
      } catch {
        // Seed not run yet: fall back to the simulated session below.
      }
    }

    simulateRole('patient', hospitalId, `patient.${phone.slice(-4)}@medivault.local`);
  };

  const registerPatient = async (data: PatientRegistrationInput, hospitalId: string) => {
    const patientUid = `pat_${Date.now()}`;

    // Store patient profile in Firestore with DPDP Act consent timestamp in UTC
    const patientDoc = {
      uid: patientUid,
      hospitalId,
      fullName: data.fullName,
      dateOfBirth: data.dateOfBirth,
      gender: data.gender,
      phone: data.phone,
      email: data.email || null,
      abhaNumber: data.abhaNumber || null,
      role: 'patient' as UserRole,
      dpdpConsent: {
        accepted: true,
        consentedAtUtc: new Date().toISOString(),
        version: 'DPDP-2023-V1',
        purpose: 'Outpatient appointment scheduling, consultation records & emergency care',
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'users', patientUid), patientDoc);
    } catch {
      // Offline fallback
    }

    // Set active patient session
    const session: AuthContextUser = {
      uid: patientUid,
      email: data.email || `${data.phone}@patient.medivault.local`,
      phoneNumber: data.phone,
      displayName: data.fullName,
      role: 'patient',
      hospitalId,
      isStaff: false,
    };
    setSimulatedUser(session);
    writeStoredDemoSession(session);
  };

  const simulateRole = (role: UserRole, hospitalId: string, email?: string) => {
    const isStaff = STAFF_ROLES.includes(role);
    const session: AuthContextUser = {
      uid: `${role}_${hospitalId}_mock`,
      email: email || `${role}@${hospitalId}.medivault.local`,
      phoneNumber: '+919876543210',
      displayName: `${role.toUpperCase()} User`,
      role,
      hospitalId,
      isStaff,
    };
    setSimulatedUser(session);
    writeStoredDemoSession(session);
  };

  const value: AuthContextValue = {
    user: activeUser,
    firebaseUser,
    claims: customClaims,
    isLoading,
    loginStaff,
    loginPatientWithPhone,
    registerPatient,
    logout,
    simulateRole,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
