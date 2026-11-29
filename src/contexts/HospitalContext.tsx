import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Hospital, HospitalSchema } from '../features/hospitals/types';
import { DEMO_HOSPITALS } from '../features/hospitals/data/demoHospitals';

interface HospitalContextValue {
  hospital: Hospital | null;
  hospitalId: string | null;
  isLoading: boolean;
  error: Error | null;
}

const HospitalContext = createContext<HospitalContextValue>({
  hospital: null,
  hospitalId: null,
  isLoading: true,
  error: null,
});

/**
 * Promise wrapper with strict timeout to prevent Firestore offline hanging
 */
function withTimeout<T>(promise: Promise<T>, ms = 1200): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Firestore connection timeout')), ms);
    promise
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Extracts hospital slug from hostname subdomain if present
 * e.g., 'apollo-city.medivault.com' -> 'apollo-city'
 */
function getSlugFromSubdomain(): string | null {
  if (typeof window === 'undefined') return null;
  const hostname = window.location.hostname;
  const parts = hostname.split('.');
  if (parts.length >= 2 && parts[0] && parts[0] !== 'www' && parts[0] !== 'localhost') {
    return parts[0];
  }
  return null;
}

interface HospitalProviderProps {
  children: React.ReactNode;
}

export const HospitalProvider: React.FC<HospitalProviderProps> = ({ children }) => {
  const { hospitalSlug } = useParams<{ hospitalSlug?: string }>();
  const activeSlug = hospitalSlug || getSlugFromSubdomain();

  const {
    data: hospital,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['hospital', activeSlug],
    queryFn: async (): Promise<Hospital | null> => {
      if (!activeSlug) return null;

      // In testing environments, resolve directly from demo fixtures
      if (typeof process !== 'undefined' && process.env.NODE_ENV === 'test') {
        const found = DEMO_HOSPITALS.find((h) => h.slug === activeSlug);
        return found ?? null;
      }

      try {
        // Attempt query from Firestore with strict 1.2s timeout
        const q = query(
          collection(db, 'hospitals'),
          where('slug', '==', activeSlug)
        );
        const snapshot = await withTimeout(getDocs(q), 1200);

        if (!snapshot.empty && snapshot.docs[0]) {
          const docData = snapshot.docs[0].data();
          const parsed = HospitalSchema.safeParse({
            id: snapshot.docs[0].id,
            ...docData,
          });
          if (parsed.success) {
            return parsed.data;
          }
        }
      } catch {
        // Fall back to in-memory demo hospital matching slug when emulator is offline
      }

      const foundDemo = DEMO_HOSPITALS.find((h) => h.slug === activeSlug);
      return foundDemo ?? null;
    },
    enabled: Boolean(activeSlug),
    initialData: () => {
      if (!activeSlug) return undefined;
      return DEMO_HOSPITALS.find((h) => h.slug === activeSlug);
    },
    staleTime: 1000 * 60 * 10, // 10 minutes
  });

  // Apply Dynamic Branding (CSS Variables & Document Title)
  useEffect(() => {
    if (!hospital) {
      document.title = 'MediVault - Multi-Tenant Hospital System';
      return;
    }

    // Dynamic Title
    document.title = `${hospital.name} | MediVault`;

    // Dynamic CSS Color Variables
    const root = document.documentElement;
    root.style.setProperty('--tenant-primary', hospital.primaryColor);
    root.style.setProperty('--tenant-emergency', '#dc2626');

    return () => {
      root.style.removeProperty('--tenant-primary');
      root.style.removeProperty('--tenant-emergency');
    };
  }, [hospital]);

  const value = useMemo(
    () => ({
      hospital: hospital ?? null,
      hospitalId: hospital?.id ?? null,
      isLoading,
      error: error as Error | null,
    }),
    [hospital, isLoading, error]
  );

  return (
    <HospitalContext.Provider value={value}>
      {children}
    </HospitalContext.Provider>
  );
};

export const useHospital = () => useContext(HospitalContext);
