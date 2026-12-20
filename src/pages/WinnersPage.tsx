import { useEffect, useState } from 'react';
import { Award, Medal, Plane, Sparkles, Trophy } from 'lucide-react';
import { fetchPublishedWinners } from '../lib/repository';
import { FlightHorizonBackdrop } from '../components/ui/FlightHorizonBackdrop';
import { GoldenConfetti } from '../components/ui/GoldenConfetti';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import {
  DEFAULT_ANNOUNCEMENT_ISO,
  TROPHY_IMAGE_PATH,
  type Competition,
  type WinnerAnnouncement,
} from '../types/aotm';
import { formatDateTime, getCountdown, timestampToDate } from '../lib/format';

interface WinnersPageProps {
  competition: Competition | null;
  onNavigate: (path: string) => void;
}

function AirlineEmblem({
  image,
  name,
  tone,
}: {
  image: string;
  name: string;
  tone: 'gold' | 'silver' | 'bronze';
}) {
  const [failed, setFailed] = useState(false);
  const borderClass =
    tone === 'gold'
      ? 'border-[#DFC072]/60 bg-[#C8A24A]/15 text-[#F0D998]'
      : tone === 'silver'
        ? 'border-sky-300/45 bg-sky-400/10 text-sky-200'
        : 'border-amber-600/50 bg-amber-700/15 text-amber-300';

  if (image && !failed) {
    return (
      <div className={`mx-auto h-20 w-20 overflow-hidden rounded-2xl border ${borderClass}`}>
        <img
          src={image}
          alt={`${name} emblem`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border ${borderClass}`}
    >
      <Plane className="h-9 w-9" />
    </div>
  );
}

export function WinnersPage({ competition, onNavigate }: WinnersPageProps) {
  const [winners, setWinners] = useState<WinnerAnnouncement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trophyFailed, setTrophyFailed] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await fetchPublishedWinners();
        if (!active) return;
        setWinners(list);
        if (list.length > 0) {
          setSelectedId(list[0].id);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load announcements.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const current = winners.find((w) => w.id === selectedId) ?? winners[0] ?? null;
  const announcementTarget =
    timestampToDate(competition?.announcementAt) ?? new Date(DEFAULT_ANNOUNCEMENT_ISO);
  const announcementCountdown = getCountdown(announcementTarget, nowMs);

  return (
    <div className="relative overflow-hidden bg-[#061126] pb-20">
      {current ? <GoldenConfetti active /> : null}

      {/* Ceremonial Hero Backdrop */}
      <section className="relative overflow-hidden border-b border-[#C8A24A]/20 bg-[radial-gradient(ellipse_at_top,#162D5A_0%,#061126_68%)] py-14 sm:py-20">
        <FlightHorizonBackdrop />
        <div className="relative mx-auto max-w-6xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mx-auto mb-6 flex justify-center">
            <div className="animate-float-slow relative h-44 w-44 overflow-hidden rounded-full border border-[#DFC072]/50 bg-[#040B1A] gold-glow sm:h-52 sm:w-52">
              {!trophyFailed ? (
                <img
                  src={TROPHY_IMAGE_PATH}
                  alt="3D Gold Aviation Trophy for Airline of the Month"
                  referrerPolicy="no-referrer"
                  onError={() => setTrophyFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#DFC072]">
                  <Trophy className="h-20 w-20" />
                </div>
              )}
            </div>
          </div>

          <p className="text-xs font-semibold tracking-[0.22em] text-[#DFC072]">
            Nusantara Alliance Official Awards
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.4rem,5vw,4.25rem)] font-bold leading-tight gold-gradient-text">
            AOTM Winner Announcement
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Celebrating the three highest-performing airlines selected through
            verified evaluation. Individual financial records remain permanently private.
          </p>

          {winners.length > 1 ? (
            <div className="mt-7 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#040B1A]/75 p-1.5">
              {winners.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedId(w.id)}
                  className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    w.id === current?.id
                      ? 'bg-[#C8A24A] text-[#061126]'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {w.competitionName}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8">
        {loading ? (
          <div className="grid gap-6 md:grid-cols-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-2xl bg-white/5" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-200">
            Could not load winner announcements right now. Please try again later.
          </div>
        ) : !current ? (
          <SpotlightCard className="mx-auto max-w-2xl rounded-2xl border border-[#C8A24A]/30 bg-[#0B1D3A]/75 p-8 text-center shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] sm:p-10">
            <Sparkles className="mx-auto h-10 w-10 text-[#DFC072]" />
            <h2 className="mt-4 font-display text-3xl font-bold text-white">
              Official Winner Announcement Countdown
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {competition?.name ?? 'December 2026'} winners will be unveiled on{' '}
              <strong className="text-white">{formatDateTime(announcementTarget)}</strong>.
            </p>

            <div className="mx-auto mt-6 grid max-w-md grid-cols-4 gap-3">
              {[
                { label: 'Days', value: announcementCountdown.days },
                { label: 'Hours', value: announcementCountdown.hours },
                { label: 'Minutes', value: announcementCountdown.minutes },
                { label: 'Seconds', value: announcementCountdown.seconds },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="rounded-xl border border-[#C8A24A]/30 bg-[#040B1A]/85 px-2 py-3.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:border-[#DFC072]/55"
                >
                  <p className="font-mono-tabular text-2xl font-semibold text-[#F0D998] sm:text-3xl">
                    {String(unit.value).padStart(2, '0')}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">{unit.label}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/submit')}
                className="btn-gold-shimmer min-h-[44px] rounded-xl bg-[#C8A24A] px-6 py-2.5 text-sm font-semibold text-[#061126] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#DFC072]"
              >
                Submit Your Airline
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/hall-of-fame')}
                className="min-h-[44px] rounded-xl border border-white/20 px-6 py-2.5 text-sm font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/5"
              >
                Visit Hall of Fame
              </button>
            </div>
          </SpotlightCard>
        ) : (
          <div className="animate-winner-reveal">
            <div className="mb-10 text-center">
              <p className="text-xs font-medium text-sky-300">Official Edition</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
                {current.competitionName}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Announced {formatDateTime(current.announcedAt)}
              </p>
            </div>

            {/* Podium Grid: 2nd - 1st (Elevated Center) - 3rd on desktop */}
            <div className="grid items-stretch gap-6 lg:grid-cols-3 lg:items-end">
              {/* 2nd Place */}
              {current.secondPlaceName ? (
                <SpotlightCard
                  spotlightColor="rgba(125, 211, 252, 0.16)"
                  className="order-2 rounded-2xl border border-sky-300/25 bg-gradient-to-b from-[#0E2447]/90 to-[#081630]/95 p-7 text-center lg:order-1"
                >
                  <div className="mx-auto flex items-center justify-center gap-1.5 text-xs font-bold tracking-widest text-sky-300">
                    <Medal className="h-4 w-4" />
                    2ND PLACE
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-300">Runner Up</p>

                  <div className="mt-6">
                    <AirlineEmblem
                      image={current.secondPlaceImage}
                      name={current.secondPlaceName}
                      tone="silver"
                    />
                  </div>

                  <h3 className="mt-5 font-display text-3xl font-bold text-white">
                    {current.secondPlaceName}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {current.secondPlaceAlliance || 'Nusantara Alliance'}
                  </p>
                  {current.showScore ? (
                    <div className="mt-5 border-t border-white/10 pt-4">
                      <p className="text-[11px] text-slate-400">Final Score</p>
                      <p className="mt-0.5 font-mono-tabular text-2xl font-semibold text-sky-200">
                        {current.secondPlaceScore.toFixed(2)} / 100
                      </p>
                    </div>
                  ) : null}
                </SpotlightCard>
              ) : (
                <div className="hidden lg:block lg:order-1" />
              )}

              {/* 1st Place Champion */}
              <SpotlightCard
                spotlightColor="rgba(240, 217, 152, 0.22)"
                className="order-1 rounded-2xl border border-[#DFC072]/60 bg-gradient-to-b from-[#1D3254] via-[#0E2040] to-[#08142A] p-8 text-center gold-glow lg:order-2 lg:py-11"
              >
                <div className="mx-auto flex items-center justify-center gap-2 text-xs font-bold tracking-[0.2em] text-[#F0D998]">
                  <Trophy className="h-5 w-5" />
                  1ST PLACE
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#DFC072]">
                  Airline of the Month
                </p>

                <div className="mt-7">
                  <AirlineEmblem
                    image={current.firstPlaceImage}
                    name={current.firstPlaceName}
                    tone="gold"
                  />
                </div>

                <h3 className="mt-6 font-display text-4xl font-bold gold-gradient-text sm:text-[2.6rem] leading-tight">
                  {current.firstPlaceName}
                </h3>
                <p className="mt-1.5 text-sm text-slate-300">
                  {current.firstPlaceAlliance || 'Nusantara Alliance'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Champion · {current.competitionName}
                </p>
                {current.showScore ? (
                  <div className="mt-6 border-t border-[#C8A24A]/30 pt-5">
                    <p className="text-xs text-[#DFC072]">Final Normalized Score</p>
                    <p className="mt-1 font-mono-tabular text-3xl font-bold text-[#F5E0A3]">
                      {current.firstPlaceScore.toFixed(2)} / 100
                    </p>
                  </div>
                ) : null}
              </SpotlightCard>

              {/* 3rd Place */}
              {current.thirdPlaceName ? (
                <SpotlightCard
                  spotlightColor="rgba(251, 191, 36, 0.14)"
                  className="order-3 rounded-2xl border border-amber-600/30 bg-gradient-to-b from-[#13203A]/90 to-[#081428]/95 p-7 text-center"
                >
                  <div className="mx-auto flex items-center justify-center gap-1.5 text-xs font-bold tracking-widest text-amber-300">
                    <Award className="h-4 w-4" />
                    3RD PLACE
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-300">
                    Second Runner Up
                  </p>

                  <div className="mt-6">
                    <AirlineEmblem
                      image={current.thirdPlaceImage}
                      name={current.thirdPlaceName}
                      tone="bronze"
                    />
                  </div>

                  <h3 className="mt-5 font-display text-3xl font-bold text-white">
                    {current.thirdPlaceName}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {current.thirdPlaceAlliance || 'Nusantara Alliance'}
                  </p>
                  {current.showScore ? (
                    <div className="mt-5 border-t border-white/10 pt-4">
                      <p className="text-[11px] text-slate-400">Final Score</p>
                      <p className="mt-0.5 font-mono-tabular text-2xl font-semibold text-amber-200">
                        {current.thirdPlaceScore.toFixed(2)} / 100
                      </p>
                    </div>
                  ) : null}
                </SpotlightCard>
              ) : (
                <div className="hidden lg:block lg:order-3" />
              )}
            </div>

            {current.citation ? (
              <div className="mx-auto mt-12 max-w-3xl rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-7 text-center">
                <p className="text-xs font-semibold tracking-wider text-[#DFC072]">
                  Official Citation
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-200 sm:text-base">
                  {current.citation}
                </p>
              </div>
            ) : null}

            <div className="mt-12 text-center">
              <button
                type="button"
                onClick={() => onNavigate('/hall-of-fame')}
                className="min-h-[44px] rounded-xl border border-[#C8A24A]/45 px-6 py-2.5 text-sm font-semibold text-[#F0D998] transition-colors hover:bg-[#C8A24A] hover:text-[#061126]"
              >
                Explore All Monthly Champions
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
