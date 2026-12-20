import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Lock,
  Plus,
  Trophy,
  Unlock,
  XCircle,
} from 'lucide-react';
import { formatCurrency, formatDateTime, timestampToDate } from '../../lib/format';
import { toggleCompetitionStatus, updateSubmissionStatus } from '../../lib/repository';
import { calculateNormalizedScores, detectFinancialAnomalies, getWeightsFromCompetition } from '../../lib/scoring';
import type { AdminSection, Competition, ScoreBreakdown, Submission } from '../../types/aotm';
import { useToast } from '../ui/ToastProvider';
import { StandingsScreenshotModal } from './StandingsScreenshotModal';

type QueueFilter = 'ALL' | 'PENDING' | 'FLAGGED' | 'VERIFIED' | 'REJECTED';

interface AdminOverviewProps {
  competition: Competition | null;
  submissions: Submission[];
  onNavigateSection: (section: AdminSection) => void;
  onQuickCreateDefault: () => void;
  creatingDefault: boolean;
  onRefresh: () => Promise<void>;
  onOpenSubmissionsQueue: (filter: QueueFilter, inspectId?: string) => void;
  onPromoteTopThree: (topThree: ScoreBreakdown[], comp: Competition) => void;
}

export function AdminOverview({
  competition,
  submissions,
  onNavigateSection,
  onQuickCreateDefault,
  creatingDefault,
  onRefresh,
  onOpenSubmissionsQueue,
  onPromoteTopThree,
}: AdminOverviewProps) {
  const { showToast } = useToast();
  const [togglingGate, setTogglingGate] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [ssModalOpen, setSsModalOpen] = useState(false);

  const activeSubs = useMemo(
    () => (competition ? submissions.filter((s) => s.competitionId === competition.id) : submissions),
    [competition, submissions],
  );

  const total = activeSubs.length;
  const verified = activeSubs.filter((s) => s.status === 'VERIFIED').length;
  const pendingList = useMemo(() => activeSubs.filter((s) => s.status === 'PENDING'), [activeSubs]);
  const pending = pendingList.length;
  const rejected = activeSubs.filter((s) => s.status === 'REJECTED').length;
  const flagged = activeSubs.filter((s) => detectFinancialAnomalies(s).length > 0).length;

  const fullRankings = useMemo(() => {
    if (!competition) return [];
    const weights = getWeightsFromCompetition(competition);
    return calculateNormalizedScores(activeSubs, weights);
  }, [activeSubs, competition]);

  const topThree = useMemo(() => fullRankings.slice(0, 3), [fullRankings]);

  const periodEnded = useMemo(() => {
    if (!competition) return false;
    if (competition.status === 'CLOSED') return true;
    const dl = timestampToDate(competition.deadlineAt);
    return dl ? Date.now() >= dl.getTime() : false;
  }, [competition]);

  const handleToggleGate = async () => {
    if (!competition) return;
    const next = competition.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    setTogglingGate(true);
    try {
      await toggleCompetitionStatus(competition, next);
      showToast(`Registration ${next === 'OPEN' ? 'opened' : 'closed'}`, 'success', competition.name);
      await onRefresh();
    } catch (err) {
      showToast('Failed to update status', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setTogglingGate(false);
    }
  };

  const handleQuickVerify = async (sub: Submission) => {
    setVerifyingId(sub.id);
    try {
      await updateSubmissionStatus(sub, 'VERIFIED', sub.adminNote || '');
      showToast('Verified', 'success', sub.airlineName);
      await onRefresh();
    } catch (err) {
      showToast('Verification failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setVerifyingId(null);
    }
  };

  const stats: { label: string; value: number; icon: typeof FileText; color: string; filter: QueueFilter }[] = [
    { label: 'Total Submissions', value: total, icon: FileText, color: 'text-white', filter: 'ALL' },
    { label: 'Pending Review', value: pending, icon: Clock, color: 'text-amber-300', filter: 'PENDING' },
    { label: 'Verified Entries', value: verified, icon: CheckCircle2, color: 'text-emerald-300', filter: 'VERIFIED' },
    { label: 'Rejected Entries', value: rejected, icon: XCircle, color: 'text-rose-300', filter: 'REJECTED' },
  ];

  const workflowSteps = [
    {
      title: 'Competition Period Active',
      done: Boolean(competition),
      detail: competition ? `${competition.name} (${competition.status})` : 'Open your period to accept entries',
      actionLabel: competition ? 'Settings' : 'Open December 2026',
      onClick: competition ? () => onNavigateSection('settings') : onQuickCreateDefault,
    },
    {
      title: 'Review Pending Submissions',
      done: Boolean(competition) && pending === 0 && verified > 0,
      detail: pending > 0 ? `${pending} waiting for verification` : verified > 0 ? 'All entries reviewed' : 'Waiting for participants',
      actionLabel: pending > 0 ? `Review (${pending})` : 'View List',
      onClick: () => onOpenSubmissionsQueue(pending > 0 ? 'PENDING' : 'ALL'),
    },
    {
      title: 'Compute & Check Top 3',
      done: topThree.length > 0,
      detail: topThree.length > 0 ? `Leader: ${topThree[0].submission.airlineName}` : 'Needs at least 1 verified airline',
      actionLabel: 'Open Ranking',
      onClick: () => onNavigateSection('scoring'),
    },
    {
      title: 'Publish Official Winners',
      done: Boolean(competition?.winnersPublished),
      detail: competition?.winnersPublished ? 'Live on Winner Announcement & Hall of Fame' : 'Ready when scoring is finalized',
      actionLabel: topThree.length > 0 && competition ? 'Publish Top 3' : 'Winner Setup',
      onClick: () =>
        topThree.length > 0 && competition
          ? onPromoteTopThree(topThree, competition)
          : onNavigateSection('winners'),
    },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#DFC072]">
            Administrator Command Center
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Streamlined controls to verify entries, monitor top performers, and publish winners in seconds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!competition ? (
            <button
              type="button"
              disabled={creatingDefault}
              onClick={onQuickCreateDefault}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8A24A] px-5 py-2.5 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {creatingDefault ? 'Initializing...' : 'Open December 2026 Period'}
            </button>
          ) : (
            <>
              {periodEnded && fullRankings.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSsModalOpen(true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-400/12 px-4 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-400/25 whitespace-nowrap shrink-0"
                >
                  <Camera className="h-4 w-4" />
                  Standings SS ({fullRankings.length})
                </button>
              ) : null}
              {pending > 0 ? (
                <button
                  type="button"
                  onClick={() => onOpenSubmissionsQueue('PENDING', pendingList[0]?.id)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#C8A24A] px-5 text-xs font-semibold text-[#061126] transition-colors hover:bg-[#DFC072] whitespace-nowrap shrink-0"
                >
                  <Eye className="h-4 w-4" />
                  Start Rapid Review ({pending})
                </button>
              ) : null}
              <button
                type="button"
                disabled={togglingGate}
                onClick={handleToggleGate}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  competition.status === 'OPEN'
                    ? 'border-rose-400/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
                    : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                }`}
              >
                {competition.status === 'OPEN' ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    {togglingGate ? 'Updating...' : 'Close Registration'}
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    {togglingGate ? 'Updating...' : 'Reopen Registration'}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Clickable KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.label}
              type="button"
              onClick={() => onOpenSubmissionsQueue(stat.filter)}
              className="rounded-xl border border-white/10 bg-[#0B1D3A]/65 p-5 text-left transition-all hover:border-[#C8A24A]/45 hover:bg-[#0B1D3A]/85"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-400">{stat.label}</p>
                <Icon className={`h-4 w-4 ${stat.color}`} />
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <p className={`font-mono-tabular text-3xl font-semibold ${stat.color}`}>
                  {stat.value}
                </p>
                <span className="text-[11px] text-slate-500">View</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Guided 4-Step Admin Workflow Checklist */}
      <div className="rounded-2xl border border-white/10 bg-[#0B1D3A]/55 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Guided Monthly Workflow</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Follow these four checkpoints to complete the competition cleanly.
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-[#DFC072]">
            {workflowSteps.filter((s) => s.done).length} / 4 Complete
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {workflowSteps.map((step, i) => (
            <div
              key={step.title}
              className={`flex flex-col justify-between rounded-xl border p-4 ${
                step.done
                  ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
                  : 'border-white/10 bg-[#040B1A]/65'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] text-slate-400">0{i + 1}</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      step.done ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {step.done ? 'Done' : 'Next'}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-white">{step.title}</p>
                <p className="mt-1 text-xs text-slate-400">{step.detail}</p>
              </div>
              <button
                type="button"
                onClick={step.onClick}
                className="mt-4 inline-flex min-h-[34px] items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-[#C8A24A]/50 hover:text-[#F0D998]"
              >
                <span>{step.actionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Pending Queue + Top 3 Live Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Pending Verification Queue */}
        <div className="rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Pending Review Queue</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Quick-verify clean entries or open screenshots with one click.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSubmissionsQueue('PENDING')}
              className="text-xs font-semibold text-[#DFC072] hover:underline whitespace-nowrap shrink-0"
            >
              Open Full Queue
            </button>
          </div>

          {pendingList.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              {total === 0
                ? 'No entries submitted for this period yet.'
                : 'Queue is clear—every submitted airline has been reviewed.'}
            </div>
          ) : (
            <div className="mt-3 divide-y divide-white/10">
              {pendingList.slice(0, 5).map((sub) => {
                const hasFlag = detectFinancialAnomalies(sub).length > 0;
                return (
                  <div
                    key={sub.id}
                    className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-white">
                          {sub.airlineName}
                        </p>
                        {hasFlag ? (
                          <AlertTriangle
                            className="h-3.5 w-3.5 shrink-0 text-amber-300"
                            aria-label="Anomaly flagged"
                          />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {sub.alliance} · Op. Profit{' '}
                        <span className="font-mono-tabular text-slate-200">
                          {formatCurrency(sub.operatingProfit, sub.currency)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenSubmissionsQueue('PENDING', sub.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-[#C8A24A] hover:text-[#F0D998]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </button>
                      <button
                        type="button"
                        disabled={verifyingId === sub.id}
                        onClick={() => handleQuickVerify(sub)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/35 px-3 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500 hover:text-[#041612] disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {verifyingId === sub.id ? '...' : 'Verify'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Top-3 Standings Preview */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#C8A24A]/25 bg-[#0B1D3A]/60 p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Live Top 3 Preview</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Private internal leaders from verified entries.
                </p>
              </div>
              <Trophy className="h-5 w-5 text-[#DFC072]" />
            </div>

            {topThree.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Verify at least one airline submission to compute rankings.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {topThree.map((row) => (
                  <div
                    key={row.submission.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#040B1A]/70 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`font-mono-tabular text-sm font-bold ${
                          row.rank === 1
                            ? 'text-[#F0D998]'
                            : row.rank === 2
                              ? 'text-sky-300'
                              : 'text-amber-300'
                        }`}
                      >
                        #{row.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {row.submission.airlineName}
                        </p>
                        <p className="text-[11px] text-slate-400">{row.submission.alliance}</p>
                      </div>
                    </div>
                    <p className="font-mono-tabular text-sm font-bold text-[#F0D998] shrink-0">
                      {row.finalScore.toFixed(2)} pts
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {fullRankings.length > 0 && competition ? (
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSsModalOpen(true)}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-400/12 px-4 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-400/20"
              >
                <Camera className="h-4 w-4" />
                Standings SS ({fullRankings.length})
              </button>
              <button
                type="button"
                onClick={() => onPromoteTopThree(topThree, competition)}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#C8A24A] px-4 text-xs font-semibold text-[#061126] transition-colors hover:bg-[#DFC072]"
              >
                <Trophy className="h-4 w-4" />
                Promote Top 3
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Active Period Schedule Summary */}
      <div className="rounded-2xl border border-[#C8A24A]/20 bg-[#0B1D3A]/55 p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C8A24A]/15 text-[#DFC072]">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Active Competition Period</p>
              <h2 className="font-display text-2xl font-bold text-white">
                {competition ? competition.name : 'No Active Period Configured'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateSection('settings')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 px-4 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/5 whitespace-nowrap shrink-0"
          >
            Edit Schedule & Rules
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {competition ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-4 text-sm">
            <div>
              <p className="text-xs text-slate-400">Registration Status</p>
              <p
                className={`mt-1 font-semibold tracking-wider ${
                  competition.status === 'OPEN' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {competition.status}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Submission Deadline</p>
              <p className="mt-1 font-medium text-white">
                {formatDateTime(competition.deadlineAt)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Winner Announcement</p>
              <p className="mt-1 font-medium text-sky-300">
                {formatDateTime(competition.announcementAt)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Winners Status</p>
              <p className="mt-1 font-medium text-white">
                {competition.winnersPublished ? 'Published' : 'Unpublished'}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-300">
            Click &ldquo;Open December 2026 Period&rdquo; above or visit Competition Settings to
            launch your monthly awards cycle.
          </p>
        )}
      </div>

      {/* Anomaly Alert Banner if flagged */}
      {flagged > 0 ? (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-500/35 bg-amber-500/10 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <p className="text-sm font-semibold text-amber-200">
                {flagged} {flagged === 1 ? 'entry requires' : 'entries require'} financial anomaly review
              </p>
              <p className="mt-0.5 text-xs text-amber-100/80">
                Inspect margins and attached proof screenshots before approving for scoring.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenSubmissionsQueue('FLAGGED')}
            className="min-h-[38px] rounded-lg bg-amber-400/20 px-4 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/30 whitespace-nowrap shrink-0"
          >
            Inspect Flagged Entries
          </button>
        </div>
      ) : null}

      <StandingsScreenshotModal
        open={ssModalOpen}
        onClose={() => setSsModalOpen(false)}
        competition={competition}
        rankings={fullRankings}
      />
    </div>
  );
}
