import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CalendarDays,
  FileText,
  Users,
  Building2,
  Clock,
  Settings,
  Shield,
  Stethoscope,
  Globe,
  UserPlus,
  Activity,
  UserRound,
  CreditCard,
  Star,
  BarChart3,
  UploadCloud,
} from 'lucide-react';
import { useHospital } from '../../contexts/HospitalContext';
import { useAuth } from '../../contexts/AuthContext';
import { UserRole } from '../../features/auth/types';
import { LanguageSwitcher } from '../common/LanguageSwitcher';

interface SidebarItem {
  labelKey: string;
  subpath: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  roles?: UserRole[];
}

const allNavItems: SidebarItem[] = [
  { labelKey: 'nav.dashboard', subpath: '', icon: Building2 },

  // Patient
  { labelKey: 'nav.book', subpath: '/book', icon: CalendarDays, roles: ['patient'] },
  { labelKey: 'nav.appointments', subpath: '/appointments', icon: FileText, roles: ['patient'] },
  { labelKey: 'nav.profile', subpath: '/profile', icon: UserRound, roles: ['patient'] },
  {
    labelKey: 'nav.payments',
    subpath: '/payments',
    icon: CreditCard,
    roles: ['patient', 'receptionist', 'hospitalAdmin'],
  },
  { labelKey: 'nav.feedback', subpath: '/feedback', icon: Star, roles: ['patient'] },

  // Doctor
  { labelKey: 'nav.queue', subpath: '/queue', icon: Users, roles: ['doctor'] },
  { labelKey: 'nav.consultations', subpath: '/consultations', icon: Stethoscope, roles: ['doctor'] },
  { labelKey: 'nav.records', subpath: '/records', icon: FileText, roles: ['patient', 'doctor', 'hospitalAdmin'] },
  {
    labelKey: 'nav.schedule',
    subpath: '/schedule',
    icon: Clock,
    roles: ['doctor', 'receptionist', 'hospitalAdmin'],
  },

  // Reception
  {
    labelKey: 'nav.checkIn',
    subpath: '/check-in',
    icon: Activity,
    roles: ['receptionist', 'hospitalAdmin'],
  },
  {
    labelKey: 'nav.walkIn',
    subpath: '/walk-in',
    icon: UserPlus,
    roles: ['receptionist', 'hospitalAdmin'],
  },

  // Hospital admin
  {
    labelKey: 'nav.staff',
    subpath: '/staff',
    icon: Users,
    roles: ['hospitalAdmin', 'superAdmin'],
  },
  {
    labelKey: 'nav.settings',
    subpath: '/settings',
    icon: Settings,
    roles: ['hospitalAdmin', 'superAdmin'],
  },
  {
    labelKey: 'nav.auditLogs',
    subpath: '/audit-logs',
    icon: Shield,
    roles: ['hospitalAdmin', 'superAdmin'],
  },
  {
    labelKey: 'nav.analytics',
    subpath: '/analytics',
    icon: BarChart3,
    roles: ['hospitalAdmin', 'superAdmin'],
  },
  {
    labelKey: 'nav.import',
    subpath: '/import',
    icon: UploadCloud,
    roles: ['hospitalAdmin', 'superAdmin'],
  },
];

export const Sidebar: React.FC = () => {
  const { hospital } = useHospital();
  const { user } = useAuth();
  const { t } = useTranslation();

  const basePath = hospital ? `/h/${hospital.slug}` : '';
  const primaryColor = hospital?.primaryColor ?? '#0d9488';
  const userRole: UserRole = user?.role || 'patient';

  const filteredNavItems = allNavItems.filter((item) => {
    if (!item.roles) return true;
    return item.roles.includes(userRole);
  });

  return (
    <aside className="hidden md:flex w-64 bg-slate-900 text-slate-300 flex-col shrink-0 border-r border-slate-800">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            {t('app.name')}
          </p>
          <p className="text-xs font-semibold text-slate-200 truncate max-w-[180px]">
            {hospital?.name ?? t('header.directory')}
          </p>
        </div>
        <div
          className="w-2.5 h-2.5 rounded-full shadow-sm shrink-0"
          style={{ backgroundColor: primaryColor }}
          aria-hidden="true"
        />
      </div>

      {user && (
        <div className="px-4 py-2 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between text-[11px]">
          <span className="text-slate-400">{t('auth.title')}</span>
          <span
            className="font-bold uppercase tracking-wider px-2 py-0.5 rounded text-[10px]"
            style={{ backgroundColor: `${primaryColor}25`, color: primaryColor }}
          >
            {user.role}
          </span>
        </div>
      )}

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {filteredNavItems.map((item) => {
          const targetPath = `${basePath}${item.subpath}`;
          return (
            <NavLink
              key={item.labelKey}
              to={targetPath}
              end={item.subpath === ''}
              style={({ isActive }) => (isActive ? { backgroundColor: primaryColor, color: '#ffffff' } : undefined)}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive ? 'shadow-sm text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <item.icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t(item.labelKey)}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-3">
        <LanguageSwitcher className="text-slate-300 [&_select]:text-slate-200 [&_select]:border-slate-700" />
        <NavLink to="/" className="flex items-center space-x-2 text-xs text-slate-400 hover:text-teal-400 transition-colors">
          <Globe className="w-4 h-4" aria-hidden="true" />
          <span>{t('nav.switchHospital')}</span>
        </NavLink>
      </div>
    </aside>
  );
};
