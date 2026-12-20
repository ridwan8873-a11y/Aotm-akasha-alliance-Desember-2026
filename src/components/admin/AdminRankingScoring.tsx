import { useMemo, useState } from 'react';
import { AlertTriangle, Camera, Save, SlidersHorizontal, Trophy } from 'lucide-react';
import { timestampToDate } from '../../lib/format';
import {
  calculateNormalizedScores,
  getWeightsFromCompetition,
} from '../../lib/scoring';
import {
  persistCalculatedScores,
  updateManualScoreAdjustment,
} from '../../lib/repository';
import type { Competition, ScoreBreakdown, Submission } from '../../types/aotm';
import { useToast } from '../ui/ToastProvider';
import { StandingsScreenshotModal } from './StandingsScreenshotModal';

interface AdminRankingScoringProps {
  competition: Competition | null;
  competitions: Competition[];
  submissions: Submission[];
  onRefresh: () => Promise<void>;
  onPromoteTopThree: (topThree: ScoreBreakdown[], comp: Competition) => void;
}

export function AdminRankingScoring({
  competition,
  competitions,
  submissions,
  onRefresh,
  onPromoteTopThree,
}: AdminRankingScoringProps) {
  const { showToast } = useToast();
  const [selectedCompId, setSelectedCompId] = useState<string>(competition?.id ?? competitions[0]?.id ?? '');
  const [editing, setEditing] = useState<ScoreBreakdown | null>(null);
  const [adjValue, setAdjValue] = useState('0');
  const [adjReason, setAdjReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [ssModalOpen, setSsModalOpen] = useState(false);

  const activeComp = competitions.find((c) => c.id === selectedCompId) ?? competition;
  const weights = getWeightsFromCompetition(activeComp);

  const periodEnded = useMemo(() => {
    if (!activeComp) return false;
    if (activeComp.status === 'CLOSED') return true;
    const dl = timestampToDate(activeComp.deadlineAt);
    return dl ? Date.now() >= dl.getTime() : false;
  }, [activeComp]);

  const periodSubmissions = useMemo(
    () => (activeComp ? submissions.filter((s) => s.competitionId === activeComp.id) : []),
    [submissions, activeComp],
  );

  const rankings = useMemo(
    () => calculateNormalizedScores(periodSubmissions, weights),
    [periodSubmissions, weights],
  );

  const pendingCount = periodSubmissions.filter((s) => s.status === 'PENDING').length;

  const handleSaveScores = async () => {
    setSaving(true);
    try {
      await persistCalculatedScores(rankings);
      showToast('Scores saved', 'success', `Updated ${rankings.length} verified entries.`);
      await onRefresh();
    } catch (err) {
      showToast('Could not save scores', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const openAdjustModal = (row: ScoreBreakdown) => {
    setEditing(row);
    setAdjValue(String(row.manualAdjustment));
    setAdjReason(row.submission.manualAdjustmentReason || '');
  };

  const handleSaveAdjustment = async () => {
    if (!editing) return;
    const numericAdj = Number(adjValue);
    if (!Number.isFinite(numericAdj) || numericAdj < -100 || numericAdj > 100) {
      showToast('Invalid adjustment', 'error', 'Enter a value between -100 and +100.');
      return;
    }
    setSaving(true);
    try {
      const nextFinal = Math.max(0, Math.min(100, editing.baseScore + numericAdj));
      await updateManualScoreAdjustment(editing.submission, numericAdj, adjReason, nextFinal);
      showToast('Manual adjustment recorded', 'success', `${editing.submission.airlineName} updated and logged.`);
      setEditing(null);
      await onRefresh();
    } catch (err) {
      showToast('Adjustment failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Ranking & Scoring
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Internal normalized ranking calculated exclusively from verified submissions. Never visible to participants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {competitions.length > 0 ? (
            <select
              value={activeComp?.id ?? ''}
              onChange={(e) => setSelectedCompId(e.target.value)}
              className="min-h-[40px] rounded-lg border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
            >
              {competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            disabled={saving || rankings.length === 0}
            onClick={handleSaveScores}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/20 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            Save Calculated Scores
          </button>
          <button
            type="button"
            disabled={rankings.length === 0}
            onClick={() => setSsModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-400/12 px-4 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-400/20 disabled:opacity-50 whitespace-nowrap"
          >
            <Camera className="h-3.5 w-3.5" />
            Standings SS / PNG
          </button>
          <button
            type="button"
            disabled={rankings.length === 0 || !activeComp}
            onClick={() => activeComp && onPromoteTopThree(rankings.slice(0, 3), activeComp)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#C8A24A] px-4 text-xs font-semibold text-[#061126] transition-colors hover:bg-[#DFC072] disabled:opacity-50 whitespace-nowrap"
          >
            <Trophy className="h-3.5 w-3.5" />
            Promote Top 3 to Winners
          </button>
        </div>
      </div>

      {periodEnded && rankings.length > 0 ? (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#C8A24A]/40 bg-[#C8A24A]/10 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-[#F0D998]">
              Period Closed — Full Standings Ready for WhatsApp
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Open the screenshot-ready standings view or download a crisp PNG of all {rankings.length} verified airlines and their scores.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSsModalOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C8A24A] px-4 text-xs font-semibold text-[#061126] hover:bg-[#DFC072] whitespace-nowrap shrink-0"
          >
            <Camera className="h-3.5 w-3.5" />
            Open Standings SS
          </button>
        </div>
      ) : null}

      {/* Active Weights Summary */}
      <div className="grid gap-3 rounded-xl border border-[#C8A24A]/20 bg-[#0B1D3A]/60 p-4 sm:grid-cols-5 text-center text-xs">
        <div>
          <p className="text-slate-400">Operating Profit</p>
          <p className="mt-0.5 font-mono-tabular text-base font-semibold text-[#F0D998]">{weights.operatingProfit} pts</p>
        </div>
        <div>
          <p className="text-slate-400">Revenue</p>
          <p className="mt-0.5 font-mono-tabular text-base font-semibold text-sky-300">{weights.revenue} pts</p>
        </div>
        <div>
          <p className="text-slate-400">Cost Efficiency</p>
          <p className="mt-0.5 font-mono-tabular text-base font-semibold text-emerald-300">{weights.costEfficiency} pts</p>
        </div>
        <div>
          <p className="text-slate-400">Codeshare Profit</p>
          <p className="mt-0.5 font-mono-tabular text-base font-semibold text-white">{weights.codeshareProfit} pts</p>
        </div>
        <div>
          <p className="text-slate-400">Financial Health</p>
          <p className="mt-0.5 font-mono-tabular text-base font-semibold text-[#DFC072]">{weights.financialPerformance} pts</p>
        </div>
      </div>

      {pendingCount > 0 ? (
        <p className="text-xs text-amber-200/90">
          Note: {pendingCount} pending {pendingCount === 1 ? 'submission is' : 'submissions are'} excluded from automatic scoring until verified.
        </p>
      ) : null}

      {/* Internal Ranking Table */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B1D3A]/55">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#040B1A]/75 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3.5">Rank</th>
                <th className="px-4 py-3.5">Airline</th>
                <th className="px-4 py-3.5 text-right">Margin</th>
                <th className="px-4 py-3.5 text-right">Efficiency</th>
                <th className="px-4 py-3.5 text-right">Op. Profit</th>
                <th className="px-4 py-3.5 text-right">Revenue</th>
                <th className="px-4 py-3.5 text-right">Cost Eff.</th>
                <th className="px-4 py-3.5 text-right">Codeshare</th>
                <th className="px-4 py-3.5 text-right">Fin. Health</th>
                <th className="px-4 py-3.5 text-right">Manual Adj.</th>
                <th className="px-4 py-3.5 text-right">Final Score</th>
                <th className="px-4 py-3.5 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rankings.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-6 py-12 text-center text-sm text-slate-400">
                    No verified submissions exist for this period yet. Verify entries in Airline Submissions first.
                  </td>
                </tr>
              ) : (
                rankings.map((row) => (
                  <tr key={row.submission.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-4 py-3.5 font-mono-tabular font-bold text-[#F0D998]">
                      #{row.rank}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="inline-flex items-center gap-1.5 font-semibold text-white">
                        {row.submission.airlineName}
                        {row.anomalyReasons.length > 0 ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-300" aria-label="Anomaly detected" />
                        ) : null}
                      </p>
                      <p className="text-[11px] text-slate-400">{row.submission.alliance}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-200">
                      {row.operatingProfitMargin.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-sky-300">
                      {row.costEfficiency.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-200">
                      {row.operatingProfitPoints.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-200">
                      {row.revenuePoints.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-200">
                      {row.costEfficiencyPoints.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-200">
                      {row.codesharePoints.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-200">
                      {row.financialPerformancePoints.toFixed(2)}
                    </td>
                    <td className={`px-4 py-3.5 text-right font-mono-tabular ${row.manualAdjustment !== 0 ? 'text-amber-300 font-semibold' : 'text-slate-500'}`}>
                      {row.manualAdjustment > 0 ? `+${row.manualAdjustment}` : row.manualAdjustment}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-tabular text-sm font-bold text-[#F0D998]">
                      {row.finalScore.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openAdjustModal(row)}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/15 px-2.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-[#C8A24A] hover:text-[#F0D998]"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Score Adjustment Modal */}
      {editing ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#C8A24A]/30 bg-[#0A1A33] p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">
              Manual Score Adjustment
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {editing.submission.airlineName} · Normalized Base Score:{' '}
              <span className="font-mono-tabular text-[#F0D998]">{editing.baseScore.toFixed(2)}</span>
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-white">
                  Adjustment Points (-100 to +100)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={adjValue}
                  onChange={(e) => setAdjValue(e.target.value)}
                  className="mt-1.5 font-mono-tabular min-h-[42px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white">
                  Justification (logged in Audit Log)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Explain the reason for this manual score adjustment..."
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#040B1A] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[40px] rounded-xl border border-white/15 px-4 text-xs font-medium text-slate-200 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveAdjustment}
                className="min-h-[40px] rounded-xl bg-[#C8A24A] px-5 text-xs font-semibold text-[#061126] hover:bg-[#DFC072] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Adjustment'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <StandingsScreenshotModal
        open={ssModalOpen}
        onClose={() => setSsModalOpen(false)}
        competition={activeComp}
        rankings={rankings}
      />
    </div>
  );
}
