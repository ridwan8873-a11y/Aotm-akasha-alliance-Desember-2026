import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Lock,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ALLIANCE_OPTIONS,
  type AllianceOption,
  type Competition,
  type Submission,
  type SubmissionStatus,
} from '../../types/aotm';
import { formatCurrency, formatShortDate } from '../../lib/format';
import {
  batchUpdateSubmissionStatus,
  deleteSubmissionCascade,
  fetchSubmissionEvidence,
  updateSubmissionFinancials,
  updateSubmissionStatus,
} from '../../lib/repository';
import { dataUrlToTempBlobUrl } from '../../lib/media';
import { computeCostEfficiency, computeOperatingProfitMargin, detectFinancialAnomalies } from '../../lib/scoring';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useToast } from '../ui/ToastProvider';

export type SubmissionQueueFilter = 'ALL' | 'PENDING' | 'FLAGGED' | 'VERIFIED' | 'REJECTED';

interface AdminSubmissionsProps {
  competition: Competition | null;
  competitions: Competition[];
  submissions: Submission[];
  onRefresh: () => Promise<void>;
  queueIntent?: { filter: SubmissionQueueFilter; inspectId?: string } | null;
  onClearQueueIntent?: () => void;
}

const SIGNED_VIEW_SECONDS = 300; // 5-minute temporary local view handle

export function AdminSubmissions({
  competition,
  competitions,
  submissions,
  onRefresh,
  queueIntent,
  onClearQueueIntent,
}: AdminSubmissionsProps) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [periodFilter, setPeriodFilter] = useState<string>(competition?.id ?? 'ALL');
  const [allianceFilter, setAllianceFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<SubmissionQueueFilter>('ALL');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Submission | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [editDraft, setEditDraft] = useState({
    airlineName: '',
    alliance: ALLIANCE_OPTIONS[0] as AllianceOption,
    revenue: '',
    operatingProfit: '',
    operatingCost: '',
    codeshareProfit: '',
  });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Submission | null>(null);

  // Temporary revocable Blob URLs for private evidence viewing
  const [profitUrl, setProfitUrl] = useState<string | null>(null);
  const [airlineUrl, setAirlineUrl] = useState<string | null>(null);
  const [loadingEvidence, setLoadingEvidence] = useState(false);
  const [viewSecondsLeft, setViewSecondsLeft] = useState(0);
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const activeUrlsRef = useRef<string[]>([]);

  const revokeActiveUrls = useCallback(() => {
    for (const u of activeUrlsRef.current) {
      URL.revokeObjectURL(u);
    }
    activeUrlsRef.current = [];
    setProfitUrl(null);
    setAirlineUrl(null);
    setZoomUrl(null);
    setViewSecondsLeft(0);
  }, []);

  useEffect(() => {
    return () => {
      revokeActiveUrls();
    };
  }, [revokeActiveUrls]);

  useEffect(() => {
    if (viewSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setViewSecondsLeft((prev) => {
        if (prev <= 1) {
          revokeActiveUrls();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [viewSecondsLeft, revokeActiveUrls]);

  const loadPrivateScreenshots = useCallback(
    async (sub: Submission) => {
      revokeActiveUrls();
      setLoadingEvidence(true);
      try {
        const [pEv, aEv] = await Promise.all([
          fetchSubmissionEvidence(sub.profitEvidenceId),
          fetchSubmissionEvidence(sub.airlineEvidenceId),
        ]);
        const created: string[] = [];
        if (pEv?.imageDataUrl) {
          const u = dataUrlToTempBlobUrl(pEv.imageDataUrl);
          created.push(u);
          setProfitUrl(u);
        }
        if (aEv?.imageDataUrl) {
          const u = dataUrlToTempBlobUrl(aEv.imageDataUrl);
          created.push(u);
          setAirlineUrl(u);
        }
        activeUrlsRef.current = created;
        setViewSecondsLeft(SIGNED_VIEW_SECONDS);
      } catch (err) {
        showToast('Failed to load private screenshots', 'error', err instanceof Error ? err.message : undefined);
      } finally {
        setLoadingEvidence(false);
      }
    },
    [revokeActiveUrls, showToast],
  );

  const openDetail = useCallback(
    (sub: Submission) => {
      revokeActiveUrls();
      setSelected(sub);
      setEditMode(false);
      setAdminNoteDraft(sub.adminNote || '');
      setEditDraft({
        airlineName: sub.airlineName,
        alliance: sub.alliance,
        revenue: String(sub.revenue),
        operatingProfit: String(sub.operatingProfit),
        operatingCost: String(sub.operatingCost),
        codeshareProfit: String(sub.codeshareProfit),
      });
      void loadPrivateScreenshots(sub);
    },
    [loadPrivateScreenshots, revokeActiveUrls],
  );

  useEffect(() => {
    if (!queueIntent) return;
    setStatusFilter(queueIntent.filter);
    if (competition) {
      setPeriodFilter(competition.id);
    }
    if (queueIntent.inspectId) {
      const target = submissions.find((s) => s.id === queueIntent.inspectId);
      if (target) {
        openDetail(target);
      }
    }
    onClearQueueIntent?.();
  }, [queueIntent, competition, submissions, openDetail, onClearQueueIntent]);

  const periodScoped = useMemo(() => {
    return submissions.filter((s) => {
      if (periodFilter !== 'ALL' && s.competitionId !== periodFilter) return false;
      if (allianceFilter !== 'ALL' && s.alliance !== allianceFilter) return false;
      return true;
    });
  }, [submissions, periodFilter, allianceFilter]);

  const tabCounts = useMemo(() => {
    return {
      ALL: periodScoped.length,
      PENDING: periodScoped.filter((s) => s.status === 'PENDING').length,
      FLAGGED: periodScoped.filter((s) => detectFinancialAnomalies(s).length > 0).length,
      VERIFIED: periodScoped.filter((s) => s.status === 'VERIFIED').length,
      REJECTED: periodScoped.filter((s) => s.status === 'REJECTED').length,
    };
  }, [periodScoped]);

  const cleanPending = useMemo(
    () =>
      periodScoped.filter(
        (s) => s.status === 'PENDING' && detectFinancialAnomalies(s).length === 0,
      ),
    [periodScoped],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodScoped.filter((s) => {
      if (statusFilter === 'FLAGGED') {
        if (detectFinancialAnomalies(s).length === 0) return false;
      } else if (statusFilter !== 'ALL' && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.airlineName.toLowerCase().includes(q) ||
        s.submissionCode.toLowerCase().includes(q) ||
        s.alliance.toLowerCase().includes(q)
      );
    });
  }, [periodScoped, search, statusFilter]);

  const closeDetail = () => {
    revokeActiveUrls();
    setSelected(null);
    setEditMode(false);
  };

  const selectedIndex = selected ? filtered.findIndex((s) => s.id === selected.id) : -1;

  const handleStatusChange = async (
    sub: Submission,
    status: SubmissionStatus,
    options?: { note?: string; advanceNext?: boolean },
  ) => {
    const noteToSave = options?.note ?? adminNoteDraft;
    setBusy(true);
    try {
      await updateSubmissionStatus(sub, status, noteToSave);
      showToast(`Marked ${status}`, 'success', sub.airlineName);

      let nextSub: Submission | null = null;
      if (options?.advanceNext && selectedIndex >= 0) {
        nextSub =
          filtered[selectedIndex + 1] ??
          filtered.find((item) => item.id !== sub.id && item.status === 'PENDING') ??
          null;
      }

      await onRefresh();

      if (options?.advanceNext) {
        if (nextSub) {
          openDetail(nextSub);
        } else {
          closeDetail();
          showToast('Review queue complete', 'info');
        }
      } else {
        setSelected((prev) =>
          prev && prev.id === sub.id ? { ...prev, status, adminNote: noteToSave } : prev,
        );
      }
    } catch (err) {
      showToast('Update failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleBatchStatus = async (items: Submission[], status: SubmissionStatus) => {
    if (items.length === 0) return;
    setBusy(true);
    try {
      await batchUpdateSubmissionStatus(items, status);
      showToast(
        `${items.length} ${items.length === 1 ? 'entry' : 'entries'} marked ${status}`,
        'success',
      );
      setSelectedIds(new Set());
      await onRefresh();
    } catch (err) {
      showToast('Batch update failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((s) => selectedIds.has(s.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((s) => s.id)));
    }
  };

  const selectedList = useMemo(
    () => submissions.filter((s) => selectedIds.has(s.id)),
    [submissions, selectedIds],
  );

  const handleSaveEdit = async () => {
    if (!selected) return;
    const rev = Number(editDraft.revenue);
    const op = Number(editDraft.operatingProfit);
    const cost = Number(editDraft.operatingCost);
    const cs = Number(editDraft.codeshareProfit);
    if (!Number.isFinite(rev) || rev <= 0 || !Number.isFinite(cost) || cost <= 0 || !Number.isFinite(op) || !Number.isFinite(cs)) {
      showToast('Invalid figures', 'error', 'Revenue and Operating Cost must be greater than zero.');
      return;
    }
    setBusy(true);
    try {
      await updateSubmissionFinancials(selected, {
        airlineName: editDraft.airlineName,
        alliance: editDraft.alliance,
        revenue: rev,
        operatingProfit: op,
        operatingCost: cost,
        codeshareProfit: cs,
        adminNote: adminNoteDraft,
      });
      showToast('Submission updated', 'success');
      await onRefresh();
      setSelected({
        ...selected,
        airlineName: editDraft.airlineName.trim(),
        alliance: editDraft.alliance,
        revenue: rev,
        operatingProfit: op,
        operatingCost: cost,
        codeshareProfit: cs,
        adminNote: adminNoteDraft,
      });
      setEditMode(false);
    } catch (err) {
      showToast('Save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await deleteSubmissionCascade(confirmDelete);
      showToast('Submission deleted', 'success', `${confirmDelete.airlineName} removed and lock released.`);
      if (selected?.id === confirmDelete.id) closeDetail();
      setConfirmDelete(null);
      await onRefresh();
    } catch (err) {
      showToast('Delete failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const statusTone = (status: SubmissionStatus) => {
    if (status === 'VERIFIED') return 'text-emerald-300';
    if (status === 'REJECTED') return 'text-rose-300';
    return 'text-amber-300';
  };

  const filterTabs: { id: SubmissionQueueFilter; label: string; count: number }[] = [
    { id: 'ALL', label: 'All', count: tabCounts.ALL },
    { id: 'PENDING', label: 'Pending', count: tabCounts.PENDING },
    { id: 'FLAGGED', label: 'Flagged', count: tabCounts.FLAGGED },
    { id: 'VERIFIED', label: 'Verified', count: tabCounts.VERIFIED },
    { id: 'REJECTED', label: 'Rejected', count: tabCounts.REJECTED },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Airline Submissions
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Screenshots auto-load during inspection, with one-click row verification and batch approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {cleanPending.length > 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleBatchStatus(cleanPending, 'VERIFIED')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500 hover:text-[#041612] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <CheckCheck className="h-4 w-4" />
              Verify All Clean Pending ({cleanPending.length})
            </button>
          ) : null}
          {tabCounts.PENDING > 0 ? (
            <button
              type="button"
              onClick={() => {
                const firstPending = periodScoped.find((s) => s.status === 'PENDING');
                if (firstPending) {
                  setStatusFilter('PENDING');
                  openDetail(firstPending);
                }
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C8A24A] px-4 text-xs font-semibold text-[#061126] transition-colors hover:bg-[#DFC072] whitespace-nowrap shrink-0"
            >
              <Eye className="h-4 w-4" />
              Start Rapid Review
            </button>
          ) : null}
        </div>
      </div>

      {/* Quick Queue Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#040B1A]/80 p-1.5">
        {filterTabs.map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setSelectedIds(new Set());
              }}
              className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#C8A24A] text-[#061126]'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {tab.label} <span className="font-mono-tabular opacity-80">({tab.count})</span>
            </button>
          );
        })}
      </div>

      {/* Search & Dropdown Filters */}
      <div className="grid gap-3 rounded-xl border border-white/10 bg-[#0B1D3A]/60 p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search airline, alliance, or ID..."
            className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#040B1A] pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-[#C8A24A] focus:outline-none"
          />
        </div>
        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
          className="min-h-[40px] rounded-lg border border-white/15 bg-[#040B1A] px-3 text-sm text-white focus:border-[#C8A24A] focus:outline-none md:col-span-4"
        >
          <option value="ALL">All Periods</option>
          {competitions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={allianceFilter}
          onChange={(e) => setAllianceFilter(e.target.value)}
          className="min-h-[40px] rounded-lg border border-white/15 bg-[#040B1A] px-3 text-sm text-white focus:border-[#C8A24A] focus:outline-none md:col-span-3"
        >
          <option value="ALL">All Alliances</option>
          {ALLIANCE_OPTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      {/* Multi-Select Batch Action Bar */}
      {selectedList.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8A24A]/40 bg-[#C8A24A]/10 px-4 py-3">
          <p className="text-xs font-semibold text-[#F0D998]">
            {selectedList.length} {selectedList.length === 1 ? 'submission' : 'submissions'} selected
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleBatchStatus(selectedList, 'VERIFIED')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 text-xs font-semibold text-[#041612] hover:bg-emerald-400 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verify Selected
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleBatchStatus(selectedList, 'REJECTED')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="min-h-[34px] rounded-lg px-2.5 text-xs text-slate-300 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}

      {/* Horizontal Scrollable Data Table */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B1D3A]/55">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#040B1A]/75 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    aria-label="Select all visible submissions"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 accent-[#C8A24A]"
                  />
                </th>
                <th className="px-3 py-3.5">Submission ID</th>
                <th className="px-4 py-3.5">Airline Name</th>
                <th className="px-4 py-3.5">Alliance</th>
                <th className="px-4 py-3.5 text-right">Revenue</th>
                <th className="px-4 py-3.5 text-right">Op. Profit</th>
                <th className="px-4 py-3.5 text-right">Op. Cost</th>
                <th className="px-4 py-3.5 text-right">Codeshare</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-6 py-12 text-center text-sm text-slate-400">
                    No submissions match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((sub) => {
                  const anomalies = detectFinancialAnomalies(sub);
                  const checked = selectedIds.has(sub.id);
                  return (
                    <tr
                      key={sub.id}
                      className={`transition-colors hover:bg-white/[0.03] ${
                        checked ? 'bg-[#C8A24A]/[0.06]' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${sub.airlineName}`}
                          checked={checked}
                          onChange={() => toggleSelect(sub.id)}
                          className="h-4 w-4 accent-[#C8A24A]"
                        />
                      </td>
                      <td className="px-3 py-3.5 font-mono-tabular text-slate-300 whitespace-nowrap">
                        {sub.submissionCode}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-white whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {sub.airlineName}
                          {anomalies.length > 0 ? (
                            <AlertTriangle
                              className="h-3.5 w-3.5 text-amber-300"
                              aria-label="Financial anomaly flagged"
                            />
                          ) : null}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-300 whitespace-nowrap">
                        {sub.alliance}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-100 whitespace-nowrap">
                        {formatCurrency(sub.revenue, sub.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-tabular text-[#F0D998] whitespace-nowrap">
                        {formatCurrency(sub.operatingProfit, sub.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-tabular text-slate-300 whitespace-nowrap">
                        {formatCurrency(sub.operatingCost, sub.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-tabular text-sky-300 whitespace-nowrap">
                        {formatCurrency(sub.codeshareProfit, sub.currency)}
                      </td>
                      <td className={`px-4 py-3.5 font-semibold whitespace-nowrap ${statusTone(sub.status)}`}>
                        {sub.status}
                      </td>
                      <td className="px-4 py-3.5 text-slate-400 whitespace-nowrap">
                        {formatShortDate(sub.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {sub.status !== 'VERIFIED' ? (
                            <button
                              type="button"
                              disabled={busy}
                              title="Quick verify"
                              aria-label={`Quick verify ${sub.airlineName}`}
                              onClick={() => handleStatusChange(sub, 'VERIFIED', { note: sub.adminNote || '' })}
                              className="inline-flex min-h-[32px] w-8 items-center justify-center rounded-lg border border-emerald-500/35 text-emerald-300 transition-colors hover:bg-emerald-500 hover:text-[#041612] disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                          {sub.status !== 'REJECTED' ? (
                            <button
                              type="button"
                              disabled={busy}
                              title="Quick reject"
                              aria-label={`Quick reject ${sub.airlineName}`}
                              onClick={() => handleStatusChange(sub, 'REJECTED', { note: sub.adminNote || '' })}
                              className="inline-flex min-h-[32px] w-8 items-center justify-center rounded-lg border border-rose-500/25 text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openDetail(sub)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 px-2.5 text-xs font-medium text-white transition-colors hover:border-[#C8A24A] hover:text-[#F0D998]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(sub)}
                            aria-label={`Delete ${sub.airlineName}`}
                            className="inline-flex min-h-[32px] w-8 items-center justify-center rounded-lg border border-rose-500/25 text-rose-300 transition-colors hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rapid Submission Inspection Drawer Modal */}
      {selected ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-sm"
        >
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#C8A24A]/30 bg-[#08162E] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
              <div>
                <p className="font-mono-tabular text-xs text-[#DFC072]">
                  {selected.submissionCode} · {selected.competitionName}
                  {selectedIndex >= 0 ? ` · ${selectedIndex + 1} of ${filtered.length}` : ''}
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-bold text-white sm:text-3xl">
                  {selected.airlineName}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={selectedIndex <= 0}
                  onClick={() => selectedIndex > 0 && openDetail(filtered[selectedIndex - 1])}
                  aria-label="Previous submission"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-200 transition-colors hover:bg-white/10 disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={selectedIndex < 0 || selectedIndex >= filtered.length - 1}
                  onClick={() =>
                    selectedIndex >= 0 &&
                    selectedIndex < filtered.length - 1 &&
                    openDetail(filtered[selectedIndex + 1])
                  }
                  aria-label="Next submission"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-200 transition-colors hover:bg-white/10 disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={closeDetail}
                  aria-label="Close submission detail"
                  className="ml-1 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Anomaly Warning */}
              {(() => {
                const flags = detectFinancialAnomalies(selected);
                if (flags.length === 0) return null;
                return (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
                    <p className="flex items-center gap-2 font-semibold">
                      <AlertTriangle className="h-4 w-4 text-amber-300" />
                      Anomaly Checks Flagged
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-amber-100/90">
                      {flags.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              {/* Financial Overview or Edit Mode */}
              <div className="rounded-xl border border-white/10 bg-[#040B1A]/70 p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-white">Financial Record</p>
                  <button
                    type="button"
                    onClick={() => setEditMode((prev) => !prev)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {editMode ? 'Cancel Edit' : 'Edit Figures'}
                  </button>
                </div>

                {editMode ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="text-xs text-slate-400">Airline Name</label>
                      <input
                        value={editDraft.airlineName}
                        onChange={(e) => setEditDraft({ ...editDraft, airlineName: e.target.value })}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#08162E] px-3 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Alliance</label>
                      <select
                        value={editDraft.alliance}
                        onChange={(e) => setEditDraft({ ...editDraft, alliance: e.target.value as AllianceOption })}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#08162E] px-3 text-sm text-white"
                      >
                        {ALLIANCE_OPTIONS.map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Revenue</label>
                      <input
                        type="number"
                        value={editDraft.revenue}
                        onChange={(e) => setEditDraft({ ...editDraft, revenue: e.target.value })}
                        className="mt-1 font-mono-tabular min-h-[40px] w-full rounded-lg border border-white/15 bg-[#08162E] px-3 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Operating Profit</label>
                      <input
                        type="number"
                        value={editDraft.operatingProfit}
                        onChange={(e) => setEditDraft({ ...editDraft, operatingProfit: e.target.value })}
                        className="mt-1 font-mono-tabular min-h-[40px] w-full rounded-lg border border-white/15 bg-[#08162E] px-3 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Operating Cost</label>
                      <input
                        type="number"
                        value={editDraft.operatingCost}
                        onChange={(e) => setEditDraft({ ...editDraft, operatingCost: e.target.value })}
                        className="mt-1 font-mono-tabular min-h-[40px] w-full rounded-lg border border-white/15 bg-[#08162E] px-3 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Codeshare Profit</label>
                      <input
                        type="number"
                        value={editDraft.codeshareProfit}
                        onChange={(e) => setEditDraft({ ...editDraft, codeshareProfit: e.target.value })}
                        className="mt-1 font-mono-tabular min-h-[40px] w-full rounded-lg border border-white/15 bg-[#08162E] px-3 text-sm text-white"
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleSaveEdit}
                        className="min-h-[40px] rounded-lg bg-[#C8A24A] px-5 text-xs font-semibold text-[#061126] hover:bg-[#DFC072] disabled:opacity-50"
                      >
                        Save Corrections
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-3 text-sm">
                    <div>
                      <p className="text-xs text-slate-400">Alliance</p>
                      <p className="mt-0.5 font-medium text-white">{selected.alliance}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Operating Margin</p>
                      <p className="mt-0.5 font-mono-tabular font-semibold text-[#F0D998]">
                        {computeOperatingProfitMargin(selected.operatingProfit, selected.revenue).toFixed(2)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Cost Efficiency</p>
                      <p className="mt-0.5 font-mono-tabular font-semibold text-sky-300">
                        {computeCostEfficiency(selected.operatingProfit, selected.operatingCost).toFixed(2)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Revenue</p>
                      <p className="mt-0.5 font-mono-tabular text-white">
                        {formatCurrency(selected.revenue, selected.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Operating Profit</p>
                      <p className="mt-0.5 font-mono-tabular text-[#F0D998]">
                        {formatCurrency(selected.operatingProfit, selected.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Operating Cost</p>
                      <p className="mt-0.5 font-mono-tabular text-slate-200">
                        {formatCurrency(selected.operatingCost, selected.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Codeshare Profit</p>
                      <p className="mt-0.5 font-mono-tabular text-sky-300">
                        {formatCurrency(selected.codeshareProfit, selected.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Current Status</p>
                      <p className={`mt-0.5 font-semibold ${statusTone(selected.status)}`}>
                        {selected.status}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Submitted</p>
                      <p className="mt-0.5 text-slate-300">{formatShortDate(selected.createdAt)}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Private Screenshot Evidence Viewer (Auto-Loaded) */}
              <div className="rounded-xl border border-white/10 bg-[#040B1A]/70 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Lock className="h-4 w-4 text-[#DFC072]" />
                      Private Verification Screenshots
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Click any image to zoom fullscreen. View handles expire automatically after 5 minutes.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {viewSecondsLeft > 0 ? (
                      <span className="font-mono-tabular text-xs text-sky-300">
                        Expires in {Math.floor(viewSecondsLeft / 60)}:{String(viewSecondsLeft % 60).padStart(2, '0')}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      disabled={loadingEvidence}
                      onClick={() => loadPrivateScreenshots(selected)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingEvidence ? 'animate-spin' : ''}`} />
                      {loadingEvidence ? 'Loading...' : 'Reload'}
                    </button>
                  </div>
                </div>

                {loadingEvidence ? (
                  <div className="mt-4 grid gap-4 md:grid-cols-2 animate-pulse">
                    <div className="h-52 rounded-lg bg-white/5" />
                    <div className="h-52 rounded-lg bg-white/5" />
                  </div>
                ) : profitUrl || airlineUrl ? (
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="overflow-hidden rounded-lg border border-white/10 bg-black/50">
                      <p className="border-b border-white/10 px-3 py-2 text-xs font-medium text-slate-300">
                        Screenshot Airline Profit
                      </p>
                      {profitUrl ? (
                        <button type="button" onClick={() => setZoomUrl(profitUrl)} className="block w-full cursor-zoom-in">
                          <img src={profitUrl} alt="Airline Profit Evidence" className="max-h-64 w-full object-contain" />
                        </button>
                      ) : (
                        <p className="p-6 text-center text-xs text-slate-500">Not found</p>
                      )}
                    </div>
                    <div className="overflow-hidden rounded-lg border border-white/10 bg-black/50">
                      <p className="border-b border-white/10 px-3 py-2 text-xs font-medium text-slate-300">
                        Screenshot Airline
                      </p>
                      {airlineUrl ? (
                        <button type="button" onClick={() => setZoomUrl(airlineUrl)} className="block w-full cursor-zoom-in">
                          <img src={airlineUrl} alt="Airline Identity Evidence" className="max-h-64 w-full object-contain" />
                        </button>
                      ) : (
                        <p className="p-6 text-center text-xs text-slate-500">Not found</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-center text-xs text-slate-400">
                    Screenshots unavailable or expired. Click Reload above.
                  </p>
                )}
              </div>

              {/* Admin Note */}
              <div>
                <label htmlFor="admin-note-field" className="block text-sm font-semibold text-white">
                  Administrator Note
                </label>
                <textarea
                  id="admin-note-field"
                  rows={2}
                  maxLength={1000}
                  value={adminNoteDraft}
                  onChange={(e) => setAdminNoteDraft(e.target.value)}
                  placeholder="Optional verification remarks or rejection reason..."
                  className="mt-2 w-full rounded-xl border border-white/15 bg-[#040B1A] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#C8A24A] focus:outline-none"
                />
              </div>
            </div>

            {/* Rapid Verification Action Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#040B1A]/90 px-6 py-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(selected)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/35 px-4 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/15"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange(selected, 'REJECTED', { advanceNext: true })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" />
                  Reject & Next
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange(selected, 'VERIFIED')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-4 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Verify
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange(selected, 'VERIFIED', { advanceNext: true })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-500 px-5 text-xs font-semibold text-[#041612] transition-colors hover:bg-emerald-400 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Verify & Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Fullscreen Zoom Viewer */}
      {zoomUrl ? (
        <div
          onClick={() => setZoomUrl(null)}
          className="fixed inset-0 z-[90] flex cursor-zoom-out items-center justify-center bg-black/90 p-4"
        >
          <img src={zoomUrl} alt="Expanded evidence preview" className="max-h-[92vh] max-w-[92vw] rounded-lg object-contain" />
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Airline Submission?"
        description={
          confirmDelete
            ? `This permanently deletes ${confirmDelete.airlineName} (${confirmDelete.submissionCode}), its private screenshots, and releases its duplicate-airline lock so it may resubmit if permitted.`
            : ''
        }
        confirmLabel="Delete Permanently"
        destructive
        loading={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
