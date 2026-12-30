import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, CheckCircle2, History, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';
import { EmptyPdfButton } from '../components/EmptyPdfButton';

interface AdminUserRow {
  id: number;
  fullName: string;
  email: string;
  status: string;
  role: 'student' | 'faculty' | 'admin';
  preferredLanguage: string;
  createdAt: string;
}

interface AuditLogRow {
  id: number;
  action: string;
  entityType: string;
  entityId: string;
  metadataJson: Record<string, unknown>;
  createdAt: string;
}

export const AdminUsersRoles: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);

  const isAdmin = isAuthenticated && user?.role === 'admin';

  const { data: usersData, isLoading } = useQuery<{ items: AdminUserRow[] }>({
    queryKey: ['admin', 'users'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/users');
      if (!res.ok) throw new Error('Unable to load users');
      return res.json();
    },
    enabled: isAdmin,
  });

  const { data: auditData } = useQuery<{ items: AuditLogRow[] }>({
    queryKey: ['admin', 'audit-logs'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/audit-logs');
      if (!res.ok) throw new Error('Unable to load audit logs');
      return res.json();
    },
    enabled: isAdmin,
  });

  const approveMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await authFetch(`/api/v1/admin/users/${userId}/approve`, { method: 'PATCH' });
      if (!res.ok) throw new Error('Approval failed');
      return res.json();
    },
    onSuccess: () => {
      setNotice(
        isTa
          ? 'பயனர் அங்கீகரிக்கப்பட்டு தணிக்கைப் பதிவில் சேர்க்கப்பட்டார்.'
          : 'User approved and recorded in the audit log.',
      );
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: number; role: 'student' | 'faculty' | 'admin' }) => {
      const res = await authFetch(`/api/v1/admin/users/${userId}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) throw new Error('Role update failed');
      return res.json();
    },
    onSuccess: () => {
      setNotice(isTa ? 'பங்கு புதுப்பிக்கப்பட்டு தணிக்கைப் பதிவில் சேர்க்கப்பட்டது.' : 'Role updated and audited.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">
          {isTa ? 'பயனர்கள் & பங்குகள்' : 'Users & Roles'}
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          {isTa
            ? 'நிலுவையில் உள்ள வளாகக் கணக்குகளை அங்கீகரிக்கவும், பங்குகளை ஒதுக்கவும் மற்றும் நிர்வாகத் தணிக்கைப் பதிவுகளைப் பார்க்கவும்.'
            : 'Approve pending campus accounts, assign roles, and review administrative audit entries.'}
        </p>
      </div>

      {notice && (
        <div className="rounded-[14px] border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {!isAdmin ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-brand mx-auto" />
          <p className="text-sm font-semibold text-ink">
            {isTa ? 'நிர்வாகி அணுகல் தேவை' : 'Administrator access required'}
          </p>
          <p className="text-xs text-ink-muted">
            {isTa
              ? 'பயனர் ஒப்புதல்கள் மற்றும் பங்கு ஒதுக்கீடுகளை நிர்வகிக்க நிர்வாகக் கணக்கில் உள்நுழையவும்.'
              : 'Sign in with an admin account to manage user approvals and role assignments.'}
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink mb-4 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-brand" />
              {isTa ? 'பட்டியல் & பங்கு கட்டுப்பாடுகள்' : 'Directory & Role Controls'}
            </h2>

            {isLoading ? (
              <div className="h-44 animate-pulse rounded-[14px] bg-bg" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-ink-muted">
                      <th className="py-2 pr-3">{isTa ? 'பெயர்' : 'Name'}</th>
                      <th className="py-2 pr-3">{isTa ? 'மின்னஞ்சல்' : 'Email'}</th>
                      <th className="py-2 pr-3">{isTa ? 'நிலை' : 'Status'}</th>
                      <th className="py-2 pr-3">{isTa ? 'பங்கு' : 'Role'}</th>
                      <th className="py-2">{isTa ? 'செயல்' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(usersData?.items ?? []).map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 pr-3 font-semibold text-ink">{row.fullName}</td>
                        <td className="py-3 pr-3 text-xs text-ink-muted">{row.email}</td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                              row.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {isTa ? (row.status === 'active' ? 'செயல்பாட்டில்' : 'நிலுவை') : row.status}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            value={row.role}
                            onChange={(e) =>
                              roleMutation.mutate({
                                userId: row.id,
                                role: e.target.value as 'student' | 'faculty' | 'admin',
                              })
                            }
                            className="rounded-[10px] border border-border bg-bg px-2.5 py-1.5 text-xs font-semibold text-ink capitalize"
                          >
                            <option value="student">{isTa ? 'மாணவர்' : 'Student'}</option>
                            <option value="faculty">{isTa ? 'ஆசிரியர்' : 'Faculty'}</option>
                            <option value="admin">{isTa ? 'நிர்வாகி' : 'Admin'}</option>
                          </select>
                        </td>
                        <td className="py-3">
                          {row.status !== 'active' ? (
                            <button
                              type="button"
                              onClick={() => approveMutation.mutate(row.id)}
                              disabled={approveMutation.isPending}
                              className="rounded-full bg-brand text-white px-3.5 py-1 text-xs font-semibold hover:opacity-95"
                            >
                              {isTa ? 'அங்கீகரி' : 'Approve'}
                            </button>
                          ) : (
                            <span className="text-xs text-ink-muted">{isTa ? 'சரிபார்க்கப்பட்டது' : 'Verified'}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink mb-4 flex items-center gap-2">
              <History className="w-4 h-4 text-brand" />
              {isTa ? 'சமீபத்திய தணிக்கைப் பதிவுகள்' : 'Recent Audit Logs'}
            </h2>
            {(auditData?.items ?? []).length === 0 ? (
              <div className="py-3 flex flex-col items-start gap-3">
                <p className="text-xs text-ink-muted">
                  {isTa ? 'இன்னும் தணிக்கை நிகழ்வுகள் பதிவு செய்யப்படவில்லை.' : 'No audit events recorded yet.'}
                </p>
                <EmptyPdfButton
                  title="Admin Audit Log Sheet"
                  subtitle="Blank printable user & role audit log PDF"
                  filename="EduPartner_Audit_Log_Template"
                  fields={['Administrator', 'Campus Wing', 'Review Period', 'Date']}
                />
              </div>
            ) : (
              <div className="space-y-2">
                {(auditData?.items ?? []).map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-border bg-bg/50 px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="font-bold text-brand mr-2">{log.action}</span>
                      <span className="text-ink-muted">
                        {log.entityType} #{log.entityId}
                      </span>
                    </div>
                    <span className="text-ink-muted">{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
