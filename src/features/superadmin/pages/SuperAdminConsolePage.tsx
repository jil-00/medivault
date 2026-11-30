import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Globe2, ShieldCheck } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { Hospital } from '../../hospitals/types';
import { DEMO_HOSPITALS } from '../../hospitals/data/demoHospitals';
const isTestEnv = typeof process !== 'undefined' && process.env.NODE_ENV === 'test';

export const SuperAdminConsolePage: React.FC = () => {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setIsLoading(true);
      if (isTestEnv) {
        setHospitals(DEMO_HOSPITALS);
        setIsLoading(false);
        return;
      }
      try {
        const snap = await getDocs(collection(db, 'hospitals'));
        setHospitals(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Hospital)));
      } catch {
        setError('Could not load hospitals.');
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
          <ShieldCheck className="w-5 h-5 text-teal-600" />
          <span>Platform console</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Every hospital tenant on MediVault. Enter a tenant to work inside its isolated data.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] font-semibold text-rose-800">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="text-xs text-slate-400 animate-pulse">Loading tenants...</p>
      ) : hospitals.length === 0 ? (
        <p className="text-xs text-slate-500">No hospital tenants yet.</p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {hospitals.map((hospital) => (
            <li key={hospital.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-start space-x-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: hospital.primaryColor }}
                >
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-900 truncate">{hospital.name}</p>
                  <p className="text-[11px] text-slate-500 font-mono">{hospital.slug}</p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                {hospital.address.city}, {hospital.address.state} · {hospital.timezone}
              </p>
              <p className="text-[11px] text-slate-500 flex items-center space-x-1">
                <Globe2 className="w-3 h-3" />
                <span>{hospital.languages.join(', ')}</span>
              </p>
              <Link
                to={`/h/${hospital.slug}`}
                className="inline-flex items-center space-x-1 text-[11px] font-bold text-teal-700 hover:text-teal-900"
              >
                Open tenant workspace →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
