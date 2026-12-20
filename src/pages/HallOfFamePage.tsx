import { useEffect, useMemo, useState } from 'react';
import { Award, Medal, Plane, Search, Trophy } from 'lucide-react';
import { fetchPublishedHallOfFame } from '../lib/repository';
import { RevealOnScroll } from '../components/ui/RevealOnScroll';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { RUNWAY_IMAGE_PATH, type HallOfFameEntry } from '../types/aotm';

interface HallOfFamePageProps {
  onNavigate: (path: string) => void;
}

export function HallOfFamePage({ onNavigate }: HallOfFamePageProps) {
  const [entries, setEntries] = useState<HallOfFameEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [bannerFailed, setBannerFailed] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await fetchPublishedHallOfFame();
        if (active) setEntries(list);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const years = useMemo(() => {
    const unique = Array.from(new Set(entries.map((e) => String(e.year))));
    return unique.sort((a, b) => Number(b) - Number(a));
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (yearFilter !== 'ALL' && String(entry.year) !== yearFilter) return false;
      if (!q) return true;
      return (
        entry.competitionName.toLowerCase().includes(q) ||
        entry.firstPlaceName.toLowerCase().includes(q) ||
        entry.secondPlaceName.toLowerCase().includes(q) ||
        entry.thirdPlaceName.toLowerCase().includes(q)
      );
    });
  }, [entries, search, yearFilter]);

  return (
    <div className="bg-[#061126] pb-20">
      {/* Runway Gallery Banner */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 overflow-hidden">
          {!bannerFailed ? (
            <img
              src={RUNWAY_IMAGE_PATH}
              alt="Twilight international airport runway with glowing golden centerline lights"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="animate-hero-kenburns h-full w-full object-cover opacity-50"
            />
          ) : (
            <div className="h-full w-full bg-[radial-gradient(ellipse_at_bottom,#103060_0%,#061126_70%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#061126] via-[#061126]/60 to-[#061126]/55" />
          <div className="aviation-grid-bg absolute inset-0 opacity-45" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#DFC072]">
            Permanent Archive
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold text-white">
            Hall of Fame
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            A curated gallery honoring every published monthly champion, runner up,
            and second runner up across Nusantara Alliance history.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        {/* Search & Year Filter */}
        {entries.length > 0 ? (
          <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search month or airline..."
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#040B1A] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-[#C8A24A] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setYearFilter('ALL')}
                className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                  yearFilter === 'ALL'
                    ? 'bg-[#C8A24A] text-[#061126]'
                    : 'border border-white/15 text-slate-300 hover:bg-white/5'
                }`}
              >
                All Years
              </button>
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setYearFilter(y)}
                  className={`min-h-[38px] rounded-lg px-3.5 font-mono-tabular text-xs font-semibold transition-colors ${
                    yearFilter === y
                      ? 'bg-[#C8A24A] text-[#061126]'
                      : 'border border-white/15 text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-white/5" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-10 text-center">
            <Trophy className="mx-auto h-10 w-10 text-[#DFC072]" />
            <h2 className="mt-4 font-display text-3xl font-bold text-white">
              {entries.length === 0 ? 'Gallery Awaits Its First Champion' : 'No Matching Editions'}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {entries.length === 0
                ? 'Published monthly champions will be archived here permanently once announced by the administrator.'
                : 'Try adjusting your search or year filter.'}
            </p>
            {entries.length === 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('/submit')}
                className="mt-7 min-h-[44px] rounded-xl bg-[#C8A24A] px-6 py-2.5 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072]"
              >
                Submit Your Airline
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((entry, idx) => (
              <RevealOnScroll key={entry.id} delayMs={Math.min(idx * 50, 250)}>
                <SpotlightCard
                  className="flex h-full flex-col justify-between rounded-2xl border border-[#C8A24A]/25 bg-gradient-to-b from-[#0E2244]/85 to-[#07142A]/95 p-6 hover:border-[#DFC072]/55"
                >
                <div>
                  <div className="flex items-baseline justify-between gap-3 border-b border-white/10 pb-3.5">
                    <h2 className="font-display text-2xl font-bold text-white">
                      {entry.competitionName}
                    </h2>
                    <span className="font-mono-tabular text-xs text-slate-400">
                      {entry.periodKey}
                    </span>
                  </div>

                  {/* Champion Block */}
                  <div className="mt-5 flex items-center gap-4">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#DFC072]/50 bg-[#040B1A]">
                      {entry.firstPlaceImage ? (
                        <img
                          src={entry.firstPlaceImage}
                          alt={entry.firstPlaceName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#DFC072]">
                          <Plane className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#DFC072]">
                        <Trophy className="h-3.5 w-3.5" />
                        1ST · AIRLINE OF THE MONTH
                      </p>
                      <p className="truncate font-display text-2xl font-bold text-white">
                        {entry.firstPlaceName}
                      </p>
                      <p className="text-xs text-slate-400">
                        {entry.firstPlaceAlliance || 'Nusantara Alliance'}
                        {entry.showScore ? ` · ${entry.firstPlaceScore.toFixed(2)} pts` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Runners Up */}
                  <div className="mt-5 space-y-2.5 border-t border-white/10 pt-4 text-sm">
                    {entry.secondPlaceName ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2 text-slate-200">
                          <Medal className="h-4 w-4 shrink-0 text-sky-300" />
                          <span className="truncate">{entry.secondPlaceName}</span>
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          2nd{entry.showScore ? ` · ${entry.secondPlaceScore.toFixed(1)}` : ''}
                        </span>
                      </div>
                    ) : null}
                    {entry.thirdPlaceName ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2 text-slate-200">
                          <Award className="h-4 w-4 shrink-0 text-amber-300" />
                          <span className="truncate">{entry.thirdPlaceName}</span>
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          3rd{entry.showScore ? ` · ${entry.thirdPlaceScore.toFixed(1)}` : ''}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
                </SpotlightCard>
              </RevealOnScroll>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
