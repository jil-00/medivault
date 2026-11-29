import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  CalendarDays,
  FileText,
  Users,
  Building2,
  Clock,
  Settings,
  HelpCircle,
  Stethoscope,
  Globe,
  UserPlus,
  Shield,
  Activity,
} from 'lucide-react';
import { useHospital } from '../../contexts/HospitalContext';
import { useAuth } from '../../contexts/AuthContext';
import { UserRole } from '../../features/auth/types';

interface SidebarItem {
  name: string;
  subpath: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
}

const allNavItems: SidebarItem[] = [
  // Common / Dashboard
  { name: 'Dashboard', subpath: '', icon: Building2 },

  // Patient items
  { name: 'Book Appointment', subpath: '/book', icon: CalendarDays, roles: ['patient'] },
  { name: 'My Appointments', subpath: '/appointments', icon: FileText, roles: ['patient'] },

  // Doctor items
  { name: 'OPD Queue', subpath: '/queue', icon: Users, roles: ['doctor'] },
  { name: 'Consultations', subpath: '/consultations', icon: Stethoscope, roles: ['doctor'] },
  { name: 'Patient Records', subpath: '/records', icon: FileText, roles: ['doctor', 'hospitalAdmin'] },
  { name: 'OPD Schedule', subpath: '/schedule', icon: Clock, roles: ['doctor', 'receptionist', 'hospitalAdmin'] },

  // Receptionist items
  { name: 'Queue Check-In', subpath: '/check-in', icon: Activity, roles: ['receptionist', 'hospitalAdmin'] },
  { name: 'Walk-In Booking', subpath: '/walk-in', icon: UserPlus, roles: ['receptionist', 'hospitalAdmin'] },

  // Hospital Admin items
  { name: 'Staff Management', subpath: '/staff', icon: Users, roles: ['hospitalAdmin', 'superAdmin'] },
  { name: 'Tenant Settings', subpath: '/settings', icon: Settings, roles: ['hospitalAdmin', 'superAdmin'] },
  { name: 'Audit Logs', subpath: '/audit-logs', icon: Shield, roles: ['hospitalAdmin', 'superAdmin'] },
];

export const Sidebar: React.FC = () => {
  const { hospital } = useHospital();
  const { user } = useAuth();

  const basePath = hospital ? `/h/${hospital.slug}` : '';
  const primaryColor = hospital?.primaryColor ?? '#0d9488';
  const userRole: UserRole = user?.role || 'patient';

  // Filter items by active user role
  const filteredNavItems = allNavItems.filter((item) => {
    if (!item.roles) return true;
    return item.roles.includes(userRole);
  });

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 border-r border-slate-800">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            Hospital Tenant
          </p>
          <p className="text-xs font-semibold text-slate-200 truncate max-w-[180px]">
            {hospital?.name ?? 'Directory'}
          </p>
        </div>
        <div
          className="w-2.5 h-2.5 rounded-full shadow-sm"
          style={{ backgroundColor: primaryColor }}
        />
      </div>

      {/* Role Pill */}
      {user && (
        <div className="px-4 py-2 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between text-[11px]">
          <span className="text-slate-400">Current Role:</span>
          <span
            className="font-bold uppercase tracking-wider px-2 py-0.5 rounded text-[10px]"
            style={{
              backgroundColor: `${primaryColor}25`,
              color: primaryColor,
            }}
          >
            {user.role}
          </span>
        </div>
      )}

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {filteredNavItems.map((item) => {
          const targetPath = `${basePath}${item.subpath}`;
          return (
            <NavLink
              key={item.name}
              to={targetPath}
              end={item.subpath === ''}
              style={({ isActive }) =>
                isActive
                  ? { backgroundColor: primaryColor, color: '#ffffff' }
                  : undefined
              }
              className={({ isActive }) =>
                `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'shadow-sm text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2">
        <NavLink
          to="/"
          className="flex items-center space-x-2 text-xs text-slate-400 hover:text-teal-400 transition-colors"
        >
          <Globe className="w-4 h-4" />
          <span>Switch Hospital / Directory</span>
        </NavLink>
        <div className="flex items-center space-x-2 text-xs text-slate-500">
          <HelpCircle className="w-4 h-4" />
          <span>HIPAA & DPDP 2023 Shield</span>
        </div>
      </div>
    </aside>
  );
};
