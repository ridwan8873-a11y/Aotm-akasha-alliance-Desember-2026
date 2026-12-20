import { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  History,
  Plus,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  downloadJsonBackup,
  exportAotmExcelReport,
  formatDateTime,
} from '../../lib/format';
import { calculateNormalizedScores, getWeightsFromCompetition } from '../../lib/scoring';
import { addAdminMember, removeAdminMember } from '../../lib/repository';
import type {
  AdminMember,
  AuditLog,
  Competition,
  HallOfFameEntry,
  Submission,
  WinnerAnnouncement,
} from '../../types/aotm';
import { PRIMARY_ADMIN_EMAIL } from '../../types/aotm';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useToast } from '../ui/ToastProvider';

interface AdminSettingsPanelProps {
  currentEmail: string;
  currentUid: string;
  isPrimaryAdmin: boolean;
  adminMembers: AdminMember[];
  auditLogs: AuditLog[];
  competitions: Competition[];
  activeCompetition: Competition | null;
  submissions: Submission[];
  winners: WinnerAnnouncement[];
  hallOfFame: HallOfFameEntry[];
  onRefresh: () => Promise<void>;
}

export function AdminSettingsPanel({
  currentEmail,
  currentUid,
  isPrimaryAdmin,
  adminMembers,
  auditLogs,
  competitions,
  activeCompetition,
  submissions,
  winners,
  hallOfFame,
  onRefresh,
}: AdminSettingsPanelProps) {
  const { showToast } = useToast();
  const [newUid, setNewUid] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [logSearch, setLogSearch] = useState('');
  const [removeTarget, setRemoveTarget] = useState<AdminMember | null>(null);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q),
    );
  }, [auditLogs, logSearch]);

  const handleExcelExport = () => {
    const periodSubs = activeCompetition
      ? submissions.filter((s) => s.competitionId === activeCompetition.id)
      : submissions;
    const rankings = calculateNormalizedScores(
      periodSubs,
      getWeightsFromCompetition(activeCompetition),
    );
    exportAotmExcelReport({
      competition: activeCompetition,
      submissions,
      rankings,
      auditLogs,
    });
    showToast('Excel report exported', 'success');
  };

  const handleJsonBackup = () => {
    downloadJsonBackup({
      exportedAt: new Date().toISOString(),
      competitions,
      submissions,
      winners,
      hallOfFame,
      auditLogs,
    });
    showToast('JSON backup downloaded', 'success');
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUid.trim() || !newEmail.trim()) {
      showToast('Enter UID and Email', 'error');
      return;
    }
    setBusy(true);
    try {
      await addAdminMember({ uid: newUid, email: newEmail, displayName: newName });
      showToast('Administrator added', 'success', newEmail);
      setNewUid('');
      setNewEmail('');
      setNewName('');
      await onRefresh();
    } catch (err) {
      showToast('Could not add administrator', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAdmin = async () => {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await removeAdminMember(removeTarget);
      showToast('Administrator removed', 'success');
      setRemoveTarget(null);
      await onRefresh();
    } catch (err) {
      showToast('Failed to remove admin', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
          Admin Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage administrator privileges, export Excel reports, download backups, and audit every action.
        </p>
      </div>

      {/* Exports & Backup */}
      <section className="rounded-2xl border border-[#C8A24A]/25 bg-[#0B1D3A]/60 p-6">
        <h2 className="font-display text-2xl font-bold text-white">Reports & Backups</h2>
        <p className="mt-1 text-xs text-slate-400">
          Download full multi-sheet Excel workbooks or JSON archives for offline record keeping.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExcelExport}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8A24A] px-5 text-xs font-semibold text-[#061126] transition-colors hover:bg-[#DFC072]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Report to Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleJsonBackup}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/20 px-5 text-xs font-semibold text-white transition-colors hover:bg-white/10"
          >
            <Download className="h-4 w-4" />
            Download Database Backup (.json)
          </button>
        </div>
      </section>

      {/* Admin Access Control */}
      <section className="rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-[#DFC072]" />
          <h2 className="font-display text-2xl font-bold text-white">Administrator Access</h2>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#040B1A]/75 p-4 text-xs text-slate-300">
          <p>Signed in as: <strong className="text-white">{currentEmail}</strong></p>
          <p className="mt-1 font-mono-tabular text-slate-400">UID: {currentUid}</p>
          <p className="mt-1">
            Role: <strong className="text-[#F0D998]">{isPrimaryAdmin ? 'Primary Owner Admin' : 'Delegated Admin'}</strong>
            {' '}· Primary Account: {PRIMARY_ADMIN_EMAIL}
          </p>
        </div>

        {isPrimaryAdmin ? (
          <form onSubmit={handleAddAdmin} className="grid gap-3 rounded-xl border border-white/10 bg-[#040B1A]/50 p-4 sm:grid-cols-4">
            <input
              required
              placeholder="Firebase User UID"
              value={newUid}
              onChange={(e) => setNewUid(e.target.value)}
              className="min-h-[40px] rounded-lg border border-white/15 bg-[#08162E] px-3 text-xs text-white"
            />
            <input
              required
              type="email"
              placeholder="Admin Email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="min-h-[40px] rounded-lg border border-white/15 bg-[#08162E] px-3 text-xs text-white"
            />
            <input
              placeholder="Display Name (optional)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="min-h-[40px] rounded-lg border border-white/15 bg-[#08162E] px-3 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#C8A24A] px-4 text-xs font-semibold text-[#061126] hover:bg-[#DFC072] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Grant Admin
            </button>
          </form>
        ) : null}

        {adminMembers.length > 0 ? (
          <div className="divide-y divide-white/10 text-xs">
            {adminMembers.map((m) => (
              <div key={m.uid} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold text-white">{m.email} {m.displayName ? `(${m.displayName})` : ''}</p>
                  <p className="font-mono-tabular text-[11px] text-slate-400">{m.uid}</p>
                </div>
                {isPrimaryAdmin ? (
                  <button
                    type="button"
                    onClick={() => setRemoveTarget(m)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1 text-rose-300 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Immutable Audit Log */}
      <section className="rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-sky-300" />
            <h2 className="font-display text-2xl font-bold text-white">Audit Log</h2>
          </div>
          <input
            type="text"
            value={logSearch}
            onChange={(e) => setLogSearch(e.target.value)}
            placeholder="Filter audit trail..."
            className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#040B1A] px-3 text-xs text-white sm:w-64"
          />
        </div>

        <div className="mt-4 max-h-96 overflow-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-[#040B1A] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Administrator</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    No administrative actions recorded yet.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5 font-mono-tabular text-slate-400 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#F0D998] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">
                      {log.actorEmail}
                    </td>
                    <td className="px-4 py-2.5 text-slate-200">{log.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Revoke Administrator Access?"
        description={`Remove administrator privileges for ${removeTarget?.email ?? ''}?`}
        confirmLabel="Revoke Access"
        destructive
        loading={busy}
        onConfirm={handleRemoveAdmin}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
