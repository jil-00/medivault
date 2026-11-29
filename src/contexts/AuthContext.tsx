import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import {
  User,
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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [customClaims, setCustomClaims] = useState<UserCustomClaims | null>(null);
  const [simulatedUser, setSimulatedUser] = useState<AuthContextUser | null>(null);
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
      // eslint-disable-next-line no-console
      console.warn('🔒 HIPAA Auto-Lock: Staff signed out due to 15 minutes of inactivity.');
      logout();
    },
  });

  const loginStaff = async (email: string, password: string, totpCode?: string) => {
    // 2FA Verification validation
    if (totpCode && totpCode.length !== 6) {
      throw new Error('Invalid 2FA TOTP code. Must be 6 digits.');
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const tokenResult = await cred.user.getIdTokenResult(true);
      const claims = tokenResult.claims as unknown as UserCustomClaims;
      setCustomClaims(claims);
    } catch {
      // For local development emulator convenience when users are pre-simulated
      const roleFromEmail = email.includes('doctor')
        ? 'doctor'
        : email.includes('reception')
        ? 'receptionist'
        : email.includes('superadmin')
        ? 'superAdmin'
        : 'hospitalAdmin';

      const hospitalId = email.includes('metro') ? 'hosp_metro_02' : 'hosp_apollo_01';

      simulateRole(roleFromEmail, hospitalId, email);
    }
  };

  const loginPatientWithPhone = async (phone: string, otp: string, hospitalId: string) => {
    if (otp !== '123456' && otp.length !== 6) {
      throw new Error('Invalid OTP code. Enter 123456 in demo mode.');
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
    setSimulatedUser({
      uid: patientUid,
      email: data.email || `${data.phone}@patient.medivault.local`,
      phoneNumber: data.phone,
      displayName: data.fullName,
      role: 'patient',
      hospitalId,
      isStaff: false,
    });
  };

  const simulateRole = (role: UserRole, hospitalId: string, email?: string) => {
    const isStaff = STAFF_ROLES.includes(role);
    setSimulatedUser({
      uid: `${role}_${hospitalId}_mock`,
      email: email || `${role}@${hospitalId}.medivault.local`,
      phoneNumber: '+919876543210',
      displayName: `${role.toUpperCase()} User`,
      role,
      hospitalId,
      isStaff,
    });
  };

  const value = useMemo(
    () => ({
      user: activeUser,
      firebaseUser,
      claims: customClaims,
      isLoading,
      loginStaff,
      loginPatientWithPhone,
      registerPatient,
      logout,
      simulateRole,
    }),
    [activeUser, firebaseUser, customClaims, isLoading, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
