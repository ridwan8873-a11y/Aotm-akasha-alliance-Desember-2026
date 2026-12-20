import { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { timestampToDate, toDateTimeLocalValue } from '../../lib/format';
import { DEFAULT_COMPETITION_RULES, saveCompetition } from '../../lib/repository';
import {
  DEFAULT_ANNOUNCEMENT_ISO,
  DEFAULT_DEADLINE_ISO,
  type Competition,
} from '../../types/aotm';
import { useToast } from '../ui/ToastProvider';

interface AdminCompetitionSettingsProps {
  competitions: Competition[];
  activeCompetition: Competition | null;
  onRefresh: () => Promise<void>;
}

function buildEmptyForm() {
  const now = new Date();
  const defaultDeadline = new Date(DEFAULT_DEADLINE_ISO);
  const defaultAnnouncement = new Date(DEFAULT_ANNOUNCEMENT_ISO);
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const label = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(now);
  return {
    id: undefined as string | undefined,
    name: label,
    periodKey: ym,
    status: 'OPEN' as 'OPEN' | 'CLOSED',
    isCurrent: true,
    openAt: toDateTimeLocalValue(new Date(now.getTime() - 60_000)),
    deadlineAt: toDateTimeLocalValue(
      defaultDeadline.getTime() > now.getTime()
        ? defaultDeadline
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14),
    ),
    announcementAt: toDateTimeLocalValue(
      defaultAnnouncement.getTime() > now.getTime()
        ? defaultAnnouncement
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 16),
    ),
    currency: 'UNIT',
    description: 'Official monthly airline excellence competition hosted by Nusantara Alliance.',
    rules: DEFAULT_COMPETITION_RULES,
    weightOperatingProfit: 30,
    weightRevenue: 20,
    weightCostEfficiency: 20,
    weightCodeshareProfit: 15,
    weightFinancialPerformance: 15,
    winnersPublished: false,
    showScoreOnAnnouncement: false,
  };
}

export function AdminCompetitionSettings({
  competitions,
  activeCompetition,
  onRefresh,
}: AdminCompetitionSettingsProps) {
  const { showToast } = useToast();
  const [selectedId, setSelectedId] = useState<string>(activeCompetition?.id ?? 'NEW');
  const [form, setForm] = useState(() => buildEmptyForm());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (selectedId === 'NEW') {
      setForm(buildEmptyForm());
      return;
    }
    const target = competitions.find((c) => c.id === selectedId);
    if (!target) return;
    setForm({
      id: target.id,
      name: target.name,
      periodKey: target.periodKey,
      status: target.status,
      isCurrent: target.isCurrent,
      openAt: toDateTimeLocalValue(timestampToDate(target.openAt) ?? new Date()),
      deadlineAt: toDateTimeLocalValue(timestampToDate(target.deadlineAt) ?? new Date(DEFAULT_DEADLINE_ISO)),
      announcementAt: toDateTimeLocalValue(timestampToDate(target.announcementAt) ?? new Date(DEFAULT_ANNOUNCEMENT_ISO)),
      currency: target.currency,
      description: target.description,
      rules: target.rules,
      weightOperatingProfit: target.weightOperatingProfit,
      weightRevenue: target.weightRevenue,
      weightCostEfficiency: target.weightCostEfficiency,
      weightCodeshareProfit: target.weightCodeshareProfit,
      weightFinancialPerformance: target.weightFinancialPerformance,
      winnersPublished: target.winnersPublished,
      showScoreOnAnnouncement: target.showScoreOnAnnouncement,
    });
  }, [selectedId, competitions]);

  const weightSum =
    Number(form.weightOperatingProfit) +
    Number(form.weightRevenue) +
    Number(form.weightCostEfficiency) +
    Number(form.weightCodeshareProfit) +
    Number(form.weightFinancialPerformance);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}$/.test(form.periodKey)) {
      showToast('Invalid Period Key', 'error', 'Use YYYY-MM format (e.g. 2026-12).');
      return;
    }
    if (weightSum !== 100) {
      showToast('Weights must equal 100', 'error', `Current total is ${weightSum} points.`);
      return;
    }
    const openDate = new Date(form.openAt);
    const deadlineDate = new Date(form.deadlineAt);
    const announcementDate = new Date(form.announcementAt);
    if (
      Number.isNaN(openDate.getTime()) ||
      Number.isNaN(deadlineDate.getTime()) ||
      Number.isNaN(announcementDate.getTime())
    ) {
      showToast('Invalid dates', 'error', 'Please verify opening, deadline, and announcement timestamps.');
      return;
    }

    setSaving(true);
    try {
      const savedId = await saveCompetition(
        {
          id: form.id,
          name: form.name,
          periodKey: form.periodKey,
          status: form.status,
          isCurrent: form.isCurrent,
          openAt: openDate,
          deadlineAt: deadlineDate,
          announcementAt: announcementDate,
          currency: form.currency,
          description: form.description,
          rules: form.rules,
          weightOperatingProfit: Number(form.weightOperatingProfit),
          weightRevenue: Number(form.weightRevenue),
          weightCostEfficiency: Number(form.weightCostEfficiency),
          weightCodeshareProfit: Number(form.weightCodeshareProfit),
          weightFinancialPerformance: Number(form.weightFinancialPerformance),
          winnersPublished: form.winnersPublished,
          showScoreOnAnnouncement: form.showScoreOnAnnouncement,
        },
        competitions,
      );
      showToast('Competition settings saved', 'success', `${form.name} (${form.status})`);
      await onRefresh();
      setSelectedId(savedId);
    } catch (err) {
      showToast('Save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Competition Settings
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure monthly periods, opening/deadline times, registration gate, rules, and scoring weights.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSelectedId('NEW')}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#C8A24A]/50 bg-[#C8A24A]/12 px-4 text-xs font-semibold text-[#F0D998] hover:bg-[#C8A24A] hover:text-[#061126] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Competition Period
        </button>
      </div>

      {/* Period Picker */}
      {competitions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {competitions.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedId === c.id
                  ? 'bg-[#C8A24A] text-[#061126]'
                  : 'border border-white/15 bg-[#040B1A] text-slate-300 hover:bg-white/5'
              }`}
            >
              {c.name} {c.isCurrent ? '(Active)' : ''}
            </button>
          ))}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-6 space-y-5">
          <h2 className="font-display text-2xl font-bold text-white">
            {selectedId === 'NEW' ? 'Create New Competition Period' : 'Period Details'}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-white">Period Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. December 2026"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">Period Key (YYYY-MM)</label>
              <input
                required
                pattern="[0-9]{4}-[0-9]{2}"
                value={form.periodKey}
                onChange={(e) => setForm({ ...form, periodKey: e.target.value })}
                placeholder="2026-12"
                className="mt-1.5 font-mono-tabular min-h-[42px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">Opening Date & Time</label>
              <input
                type="datetime-local"
                required
                value={form.openAt}
                onChange={(e) => setForm({ ...form, openAt: e.target.value })}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">Registration Deadline</label>
              <input
                type="datetime-local"
                required
                value={form.deadlineAt}
                onChange={(e) => setForm({ ...form, deadlineAt: e.target.value })}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">Winner Announcement Date & Time</label>
              <input
                type="datetime-local"
                required
                value={form.announcementAt}
                onChange={(e) => setForm({ ...form, announcementAt: e.target.value })}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-white">Registration Status</label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(['OPEN', 'CLOSED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setForm({ ...form, status: st })}
                    className={`min-h-[42px] rounded-xl border text-xs font-bold tracking-wider transition-colors ${
                      form.status === st
                        ? st === 'OPEN'
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-rose-400 bg-rose-500/20 text-rose-200'
                        : 'border-white/15 bg-[#040B1A] text-slate-400'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3 text-sm">
            <label className="flex cursor-pointer items-center gap-2.5 text-slate-200">
              <input
                type="checkbox"
                checked={form.isCurrent}
                onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })}
                className="h-4 w-4 accent-[#C8A24A]"
              />
              Set as Active Homepage Period
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-slate-200">
              <input
                type="checkbox"
                checked={form.winnersPublished}
                onChange={(e) => setForm({ ...form, winnersPublished: e.target.checked })}
                className="h-4 w-4 accent-[#C8A24A]"
              />
              Winners Published
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-slate-200">
              <input
                type="checkbox"
                checked={form.showScoreOnAnnouncement}
                onChange={(e) => setForm({ ...form, showScoreOnAnnouncement: e.target.checked })}
                className="h-4 w-4 accent-[#C8A24A]"
              />
              Show Final Score Publicly
            </label>
          </div>
        </div>

        {/* Scoring Weights */}
        <div className="rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-6">
          <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl font-bold text-white">Scoring Weights</h2>
            <p className={`font-mono-tabular text-sm font-bold ${weightSum === 100 ? 'text-emerald-300' : 'text-rose-300'}`}>
              Total: {weightSum} / 100
            </p>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { key: 'weightOperatingProfit', label: 'Operating Profit' },
              { key: 'weightRevenue', label: 'Revenue' },
              { key: 'weightCostEfficiency', label: 'Cost Efficiency' },
              { key: 'weightCodeshareProfit', label: 'Codeshare Profit' },
              { key: 'weightFinancialPerformance', label: 'Financial Health' },
            ].map((w) => (
              <div key={w.key}>
                <label className="text-xs text-slate-300">{w.label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form[w.key as keyof typeof form] as number}
                  onChange={(e) => setForm({ ...form, [w.key]: Number(e.target.value) })}
                  className="mt-1.5 font-mono-tabular min-h-[42px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Rules */}
        <div className="rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-6">
          <label className="font-display text-2xl font-bold text-white">Competition Rules</label>
          <textarea
            rows={7}
            maxLength={5000}
            value={form.rules}
            onChange={(e) => setForm({ ...form, rules: e.target.value })}
            className="mt-3 w-full rounded-xl border border-white/15 bg-[#040B1A] p-4 text-sm leading-relaxed text-slate-200"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || weightSum !== 100}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#C8A24A] px-7 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving Settings...' : 'Save Competition Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
