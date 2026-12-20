import { useEffect, useState } from 'react';
import { Award, ImagePlus, Medal, Send, Trophy } from 'lucide-react';
import { saveWinnerAnnouncement } from '../../lib/repository';
import { processImageForPrivateStorage } from '../../lib/media';
import {
  ALLIANCE_OPTIONS,
  type Competition,
  type ScoreBreakdown,
  type WinnerAnnouncement,
} from '../../types/aotm';
import { useToast } from '../ui/ToastProvider';

interface AdminWinnerManagementProps {
  competitions: Competition[];
  winners: WinnerAnnouncement[];
  prefill: { topThree: ScoreBreakdown[]; competition: Competition } | null;
  onClearPrefill: () => void;
  onRefresh: () => Promise<void>;
}

interface SlotState {
  name: string;
  alliance: string;
  score: number;
  image: string;
}

export function AdminWinnerManagement({
  competitions,
  winners,
  prefill,
  onClearPrefill,
  onRefresh,
}: AdminWinnerManagementProps) {
  const { showToast } = useToast();
  const [compId, setCompId] = useState(
    prefill?.competition.id ?? competitions[0]?.id ?? '',
  );
  const [published, setPublished] = useState(false);
  const [showScore, setShowScore] = useState(false);
  const [syncToHallOfFame, setSyncToHallOfFame] = useState(true);
  const [citation, setCitation] = useState('');
  const [first, setFirst] = useState<SlotState>({ name: '', alliance: ALLIANCE_OPTIONS[0], score: 0, image: '' });
  const [second, setSecond] = useState<SlotState>({ name: '', alliance: ALLIANCE_OPTIONS[0], score: 0, image: '' });
  const [third, setThird] = useState<SlotState>({ name: '', alliance: ALLIANCE_OPTIONS[0], score: 0, image: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (prefill) {
      setCompId(prefill.competition.id);
      const [p1, p2, p3] = prefill.topThree;
      if (p1) setFirst({ name: p1.submission.airlineName, alliance: p1.submission.alliance, score: p1.finalScore, image: '' });
      if (p2) setSecond({ name: p2.submission.airlineName, alliance: p2.submission.alliance, score: p2.finalScore, image: '' });
      if (p3) setThird({ name: p3.submission.airlineName, alliance: p3.submission.alliance, score: p3.finalScore, image: '' });
      setCitation(`Congratulations to the top three airlines recognized for excellence in ${prefill.competition.name}.`);
      onClearPrefill();
      return;
    }

    const existing = winners.find((w) => w.competitionId === compId);
    if (existing) {
      setPublished(existing.published);
      setShowScore(existing.showScore);
      setCitation(existing.citation);
      setFirst({ name: existing.firstPlaceName, alliance: existing.firstPlaceAlliance, score: existing.firstPlaceScore, image: existing.firstPlaceImage });
      setSecond({ name: existing.secondPlaceName, alliance: existing.secondPlaceAlliance, score: existing.secondPlaceScore, image: existing.secondPlaceImage });
      setThird({ name: existing.thirdPlaceName, alliance: existing.thirdPlaceAlliance, score: existing.thirdPlaceScore, image: existing.thirdPlaceImage });
    } else {
      setPublished(false);
      setShowScore(false);
      setCitation('');
      setFirst({ name: '', alliance: ALLIANCE_OPTIONS[0], score: 0, image: '' });
      setSecond({ name: '', alliance: ALLIANCE_OPTIONS[0], score: 0, image: '' });
      setThird({ name: '', alliance: ALLIANCE_OPTIONS[0], score: 0, image: '' });
    }
  }, [compId, winners, prefill, onClearPrefill]);

  const activeComp = competitions.find((c) => c.id === compId) ?? null;

  const handleEmblemUpload = async (
    file: File,
    setter: React.Dispatch<React.SetStateAction<SlotState>>,
  ) => {
    try {
      const processed = await processImageForPrivateStorage(file, 360_000, 640);
      setter((prev) => ({ ...prev, image: processed.imageDataUrl }));
      showToast('Emblem attached', 'success');
    } catch (err) {
      showToast('Image error', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSave = async (publishNow: boolean) => {
    if (!activeComp) {
      showToast('Create a competition first', 'error');
      return;
    }
    if (!first.name.trim()) {
      showToast('1st Place airline name is required', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveWinnerAnnouncement({
        competitionId: activeComp.id,
        competitionName: activeComp.name,
        periodKey: activeComp.periodKey,
        published: publishNow,
        showScore,
        firstPlaceName: first.name,
        firstPlaceAlliance: first.alliance,
        firstPlaceScore: Number(first.score) || 0,
        firstPlaceImage: first.image,
        secondPlaceName: second.name,
        secondPlaceAlliance: second.alliance,
        secondPlaceScore: Number(second.score) || 0,
        secondPlaceImage: second.image,
        thirdPlaceName: third.name,
        thirdPlaceAlliance: third.alliance,
        thirdPlaceScore: Number(third.score) || 0,
        thirdPlaceImage: third.image,
        citation,
        syncToHallOfFame,
      });
      setPublished(publishNow);
      showToast(
        publishNow ? 'Winners published!' : 'Winner draft saved',
        'success',
        publishNow ? 'Public Winner Announcement is now live.' : 'Hidden until you publish.',
      );
      await onRefresh();
    } catch (err) {
      showToast('Failed to save winners', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const slots = [
    { label: '1st Place · Airline of the Month', state: first, setter: setFirst, icon: Trophy, tone: 'border-[#DFC072]/45 text-[#F0D998]' },
    { label: '2nd Place · Runner Up', state: second, setter: setSecond, icon: Medal, tone: 'border-sky-400/35 text-sky-300' },
    { label: '3rd Place · Second Runner Up', state: third, setter: setThird, icon: Award, tone: 'border-amber-600/40 text-amber-300' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Winner Management
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Publish only the sanitized top three winners. Private financial figures are never written to public winner records.
          </p>
        </div>
        {competitions.length > 0 ? (
          <select
            value={compId}
            onChange={(e) => setCompId(e.target.value)}
            className="min-h-[42px] rounded-lg border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
          >
            {competitions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {!activeComp ? (
        <div className="rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-10 text-center text-sm text-slate-300">
          Create a competition period in Competition Settings before publishing winners.
        </div>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            {slots.map((slot) => {
              const Icon = slot.icon;
              return (
                <div
                  key={slot.label}
                  className={`rounded-2xl border bg-[#0B1D3A]/60 p-5 space-y-4 ${slot.tone.split(' ')[0]}`}
                >
                  <p className={`flex items-center gap-2 text-xs font-bold tracking-wider ${slot.tone.split(' ')[1]}`}>
                    <Icon className="h-4 w-4" />
                    {slot.label}
                  </p>
                  <div>
                    <label className="text-xs text-slate-300">Airline Name</label>
                    <input
                      value={slot.state.name}
                      onChange={(e) => slot.setter({ ...slot.state, name: e.target.value })}
                      placeholder="Winning airline name"
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300">Alliance</label>
                    <select
                      value={slot.state.alliance}
                      onChange={(e) => slot.setter({ ...slot.state, alliance: e.target.value })}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
                    >
                      {ALLIANCE_OPTIONS.map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300">Final Score (0–100)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      value={slot.state.score}
                      onChange={(e) => slot.setter({ ...slot.state, score: Number(e.target.value) })}
                      className="mt-1 font-mono-tabular min-h-[40px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-3 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300">Optional Emblem / Photo</label>
                    <div className="mt-1.5 flex items-center gap-3">
                      {slot.state.image ? (
                        <img src={slot.state.image} alt="Emblem preview" className="h-12 w-12 rounded-lg border border-white/20 object-cover" />
                      ) : null}
                      <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 hover:bg-white/10">
                        <ImagePlus className="h-3.5 w-3.5" />
                        Upload
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleEmblemUpload(f, slot.setter);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {slot.state.image ? (
                        <button
                          type="button"
                          onClick={() => slot.setter({ ...slot.state, image: '' })}
                          className="text-xs text-rose-300 hover:underline"
                        >
                          Clear
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-6 space-y-4">
            <div>
              <label className="text-sm font-semibold text-white">Official Citation Message</label>
              <textarea
                rows={3}
                maxLength={1000}
                value={citation}
                onChange={(e) => setCitation(e.target.value)}
                placeholder="Write a brief commendation message shown on the Winner Announcement page..."
                className="mt-2 w-full rounded-xl border border-white/15 bg-[#040B1A] p-3.5 text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="flex flex-wrap gap-6 text-sm text-slate-200">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={showScore} onChange={(e) => setShowScore(e.target.checked)} className="h-4 w-4 accent-[#C8A24A]" />
                Display final score publicly
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={syncToHallOfFame} onChange={(e) => setSyncToHallOfFame(e.target.checked)} className="h-4 w-4 accent-[#C8A24A]" />
                Sync automatically to Hall of Fame
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
              <p className="text-xs text-slate-400">
                Current Status:{' '}
                <strong className={published ? 'text-emerald-300' : 'text-amber-300'}>
                  {published ? 'PUBLISHED' : 'DRAFT (HIDDEN)'}
                </strong>
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave(false)}
                  className="min-h-[42px] rounded-xl border border-white/20 px-5 text-xs font-semibold text-white hover:bg-white/5 disabled:opacity-50"
                >
                  Save as Draft / Unpublish
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave(true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#C8A24A] px-6 text-xs font-semibold text-[#061126] hover:bg-[#DFC072] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Publish Winners Now
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
