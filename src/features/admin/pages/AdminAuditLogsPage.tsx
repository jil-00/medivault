import React, { useCallback, useState, useEffect } from 'react';
import { Shield, RefreshCw } from 'lucide-react';
import { useHospital } from '../../../contexts/HospitalContext';
import { AuditLog } from '../../records/types/data-model';
import { fetchAuditLogs } from '../services/adminService';

export const AdminAuditLogsPage: React.FC = () => {
  const { hospital, hospitalId } = useHospital();
  const activeHospitalId = hospitalId || hospital?.id || 'hosp_apollo_01';

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterAction, setFilterAction] = useState<string>('ALL');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAuditLogs(activeHospitalId);
      setLogs(data);
    } finally {
      setLoading(false);
    }
  }, [activeHospitalId]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filteredLogs = logs.filter((log) => {
    if (filterAction === 'ALL') return true;
    return log.action === filterAction;
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center space-x-2">
            <Shield className="w-5 h-5 text-teal-700" />
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Tenant Immutable Audit Logs
            </h2>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1">
            HIPAA & DPDP Act 2023 Compliance: Server-side audit log entries for{' '}
            <strong className="text-slate-700">{hospital?.name}</strong>.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <select
            value={filterAction}
            aria-label="Filter audit logs by action"
            onChange={(e) => setFilterAction(e.target.value)}
            className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-xl bg-white focus:outline-none"
          >
            <option value="ALL">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
            <option value="VIEW_PHI">VIEW_PHI</option>
          </select>

          <button
            type="button"
            onClick={() => void loadLogs()}
            className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
              <tr>
                <th className="px-5 py-3">Timestamp (UTC)</th>
                <th className="px-5 py-3">Actor / Role</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Resource Type</th>
                <th className="px-5 py-3">Target ID</th>
                <th className="px-5 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400 italic">
                    {loading ? 'Loading audit records...' : 'No audit log entries recorded.'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-slate-600">
                      {new Date(log.timestamp).toISOString().replace('T', ' ').substring(0, 19)}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-800">{log.actorEmail || log.actorUid}</p>
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-slate-100 text-slate-600">
                        {log.actorRole}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                          log.action === 'CREATE'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : log.action === 'UPDATE'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : log.action === 'DELETE'
                            ? 'bg-rose-50 text-rose-800 border border-rose-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-bold text-slate-700 capitalize">
                      {log.resourceType}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500">
                      {log.resourceId}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[10px] text-slate-600 max-w-xs truncate">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
