import { useState } from 'react';
import { Plus, Trash2, Trophy } from 'lucide-react';
import { deleteHallOfFameEntry, saveHallOfFameEntry } from '../../lib/repository';
import { ALLIANCE_OPTIONS, type HallOfFameEntry } from '../../types/aotm';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useToast } from '../ui/ToastProvider';

interface AdminHallOfFameProps {
  entries: HallOfFameEntry[];
  onRefresh: () => Promise<void>;
}

export function AdminHallOfFame({ entries, onRefresh }: AdminHallOfFameProps) {
  const { showToast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HallOfFameEntry | null>(null);
  const [draft, setDraft] = useState({
    competitionName: '',
    periodKey: '2026-11',
    firstPlaceName: '',
    firstPlaceAlliance: ALLIANCE_OPTIONS[0] as string,
    firstPlaceScore: 0,
    secondPlaceName: '',
    secondPlaceAlliance: ALLIANCE_OPTIONS[0] as string,
    secondPlaceScore: 0,
    thirdPlaceName: '',
    thirdPlaceAlliance: ALLIANCE_OPTIONS[0] as string,
    thirdPlaceScore: 0,
    published: true,
    showScore: false,
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.competitionName.trim() || !draft.firstPlaceName.trim()) {
      showToast('Missing required fields', 'error', 'Enter edition name and 1st Place winner.');
      return;
    }
    const year = Number(draft.periodKey.slice(0, 4)) || new Date().getFullYear();
    setSaving(true);
    try {
      await saveHallOfFameEntry({
        competitionId: '',
        competitionName: draft.competitionName.trim(),
        periodKey: draft.periodKey.trim(),
        year,
        published: draft.published,
        showScore: draft.showScore,
        firstPlaceName: draft.firstPlaceName.trim(),
        firstPlaceAlliance: draft.firstPlaceAlliance,
        firstPlaceScore: Number(draft.firstPlaceScore) || 0,
        firstPlaceImage: '',
        secondPlaceName: draft.secondPlaceName.trim(),
        secondPlaceAlliance: draft.secondPlaceAlliance,
        secondPlaceScore: Number(draft.secondPlaceScore) || 0,
        secondPlaceImage: '',
        thirdPlaceName: draft.thirdPlaceName.trim(),
        thirdPlaceAlliance: draft.thirdPlaceAlliance,
        thirdPlaceScore: Number(draft.thirdPlaceScore) || 0,
        thirdPlaceImage: '',
      });
      showToast('Hall of Fame entry added', 'success');
      setShowAdd(false);
      await onRefresh();
    } catch (err) {
      showToast('Save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteHallOfFameEntry(deleteTarget);
      showToast('Entry removed', 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      showToast('Delete failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Hall of Fame Management
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Archive historical monthly champions or manage records synced from Winner Management.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((p) => !p)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C8A24A] px-5 text-xs font-semibold text-[#061126] hover:bg-[#DFC072] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {showAdd ? 'Close Form' : 'Add Past Edition'}
        </button>
      </div>

      {showAdd ? (
        <form onSubmit={handleCreate} className="rounded-2xl border border-[#C8A24A]/30 bg-[#0B1D3A]/70 p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-white">Edition Name</label>
              <input
                required
                placeholder="e.g. November 2026"
                value={draft.competitionName}
                onChange={(e) => setDraft({ ...draft, competitionName: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">Period Key (YYYY-MM)</label>
              <input
                required
                pattern="[0-9]{4}-[0-9]{2}"
                value={draft.periodKey}
                onChange={(e) => setDraft({ ...draft, periodKey: e.target.value })}
                className="mt-1 font-mono-tabular min-h-[40px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">1st Place Airline</label>
              <input
                required
                value={draft.firstPlaceName}
                onChange={(e) => setDraft({ ...draft, firstPlaceName: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">2nd Place Airline</label>
              <input
                value={draft.secondPlaceName}
                onChange={(e) => setDraft({ ...draft, secondPlaceName: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">3rd Place Airline</label>
              <input
                value={draft.thirdPlaceName}
                onChange={(e) => setDraft({ ...draft, thirdPlaceName: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
              />
            </div>
            <div className="flex items-end gap-5 pb-2 text-xs text-slate-200">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={draft.published} onChange={(e) => setDraft({ ...draft, published: e.target.checked })} className="h-4 w-4 accent-[#C8A24A]" />
                Published
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={draft.showScore} onChange={(e) => setDraft({ ...draft, showScore: e.target.checked })} className="h-4 w-4 accent-[#C8A24A]" />
                Show Score
              </label>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="min-h-[40px] rounded-xl bg-[#C8A24A] px-6 text-xs font-semibold text-[#061126] hover:bg-[#DFC072]">
              {saving ? 'Saving...' : 'Save Archive Entry'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B1D3A]/55">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#040B1A]/75 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3.5">Edition</th>
                <th className="px-4 py-3.5">1st Place</th>
                <th className="px-4 py-3.5">2nd Place</th>
                <th className="px-4 py-3.5">3rd Place</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-400">
                    <Trophy className="mx-auto mb-2 h-6 w-6 text-[#DFC072]" />
                    No Hall of Fame entries archived yet.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3.5 font-semibold text-white whitespace-nowrap">
                      {entry.competitionName}
                      <span className="ml-2 font-mono-tabular text-[11px] font-normal text-slate-400">
                        {entry.periodKey}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#F0D998] whitespace-nowrap">{entry.firstPlaceName}</td>
                    <td className="px-4 py-3.5 text-slate-200 whitespace-nowrap">{entry.secondPlaceName || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-200 whitespace-nowrap">{entry.thirdPlaceName || '—'}</td>
                    <td className={`px-4 py-3.5 font-semibold ${entry.published ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {entry.published ? 'PUBLISHED' : 'DRAFT'}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(entry)}
                        aria-label={`Delete ${entry.competitionName}`}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 text-xs text-rose-300 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Hall of Fame Record?"
        description={`Delete the archived record for ${deleteTarget?.competitionName ?? ''}?`}
        confirmLabel="Remove"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
