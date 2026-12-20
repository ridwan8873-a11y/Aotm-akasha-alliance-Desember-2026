import { useEffect, useState } from 'react';
import { ArrowRight, Award, Lock, Plane, Scale, ShieldCheck, TrendingUp } from 'lucide-react';
import { BrandMark } from '../components/ui/BrandMark';
import { FlightHorizonBackdrop } from '../components/ui/FlightHorizonBackdrop';
import { RevealOnScroll } from '../components/ui/RevealOnScroll';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { formatDateTime, getCountdown, timestampToDate } from '../lib/format';
import {
  DEFAULT_ANNOUNCEMENT_ISO,
  DEFAULT_DEADLINE_ISO,
  HERO_IMAGE_PATH,
  type Competition,
} from '../types/aotm';

interface HomePageProps {
  competition: Competition | null;
  loading: boolean;
  onNavigate: (path: string) => void;
}

const RUBRIC_PREVIEW = [
  { label: 'Operating Profit', weight: 30, color: 'bg-[#DFC072]' },
  { label: 'Revenue Scale', weight: 20, color: 'bg-sky-400' },
  { label: 'Cost Efficiency', weight: 20, color: 'bg-sky-300' },
  { label: 'Codeshare Profit', weight: 15, color: 'bg-[#C8A24A]' },
  { label: 'Financial Health', weight: 15, color: 'bg-emerald-400' },
];

export function HomePage({ competition, loading, onNavigate }: HomePageProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [heroFailed, setHeroFailed] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const deadlineDate =
    timestampToDate(competition?.deadlineAt) ?? new Date(DEFAULT_DEADLINE_ISO);
  const announcementDate =
    timestampToDate(competition?.announcementAt) ?? new Date(DEFAULT_ANNOUNCEMENT_ISO);

  const deadlineCountdown = getCountdown(deadlineDate, nowMs);
  const announcementCountdown = getCountdown(announcementDate, nowMs);

  const isActuallyOpen = competition
    ? competition.status === 'OPEN' && !deadlineCountdown.expired
    : !deadlineCountdown.expired;

  return (
    <div className="bg-[#061126]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10">
        {/* Background photography with cinematic depth motion + measured scrim */}
        <div className="absolute inset-0 overflow-hidden">
          {!heroFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Commercial widebody airliner parked at an international airport glass terminal at twilight"
              referrerPolicy="no-referrer"
              onError={() => setHeroFailed(true)}
              className="animate-hero-kenburns h-full w-full object-cover object-center opacity-55"
            />
          ) : (
            <div className="h-full w-full bg-[radial-gradient(ellipse_at_top_right,#103060_0%,#061126_65%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#061126] via-[#061126]/65 to-[#061126]/55" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#061126]/95 via-[#061126]/65 to-transparent" />
          <FlightHorizonBackdrop />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8 lg:pt-24">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Dominant Anchor */}
            <div className="flex flex-col justify-center lg:col-span-7 animate-fade-up">
              <div className="flex items-center gap-4">
                <BrandMark size="lg" className="shadow-xl ring-1 ring-[#DFC072]/35" />
                <div className="text-xs tracking-wide text-slate-300">
                  <p className="font-semibold text-[#DFC072]">Nusantara Alliance</p>
                  <p className="mt-0.5 text-slate-300">Monthly Aviation Awards</p>
                </div>
              </div>

              <h1 className="mt-7 font-display text-[clamp(2.6rem,5.4vw,4.65rem)] font-bold leading-[1.02] tracking-tight text-white">
                Airline of the{' '}
                <span className="gold-gradient-text">Month</span>
              </h1>

              <p className="mt-4 max-w-xl text-lg font-medium text-[#DFC072] sm:text-xl">
                One Month. One Champion. Excellence in Aviation.
              </p>

              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-200/90 sm:text-base">
                Airline of the Month is a monthly competition recognizing outstanding
                airline performance, financial efficiency, and operational excellence.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => onNavigate('/submit')}
                  className="btn-gold-shimmer inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#C8A24A] px-7 py-3 text-sm font-semibold text-[#061126] shadow-[0_10px_28px_-10px_rgba(200,162,74,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#DFC072] whitespace-nowrap shrink-0"
                >
                  Submit Your Airline
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/winners')}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C8A24A]/60 hover:bg-white/[0.11] whitespace-nowrap shrink-0"
                >
                  View Winners
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="inline-flex min-h-[48px] items-center justify-center px-5 py-3 text-sm font-medium text-sky-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  About AOTM
                </button>
              </div>
            </div>

            {/* Right Competition Status & Dual Countdown Glass Panel */}
            <div className="flex flex-col justify-end lg:col-span-5 animate-fade-up" style={{ animationDelay: '90ms' }}>
              <SpotlightCard className="glass-panel rounded-2xl p-6 sm:p-7">
                {loading ? (
                  <div className="space-y-4 animate-pulse">
                    <div className="h-4 w-32 rounded bg-white/10" />
                    <div className="h-8 w-56 rounded bg-white/10" />
                    <div className="grid grid-cols-4 gap-3 pt-2">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-16 rounded-xl bg-white/10" />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
                      <div>
                        <p className="text-xs text-slate-400">Active Competition Period</p>
                        <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                          {competition?.name ?? 'December 2026'}
                        </h2>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[11px] text-slate-400">Registration</p>
                        <p
                          className={`mt-1 text-sm font-bold tracking-wider ${
                            isActuallyOpen ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {isActuallyOpen ? 'OPEN' : 'CLOSED'}
                        </p>
                      </div>
                    </div>

                    {/* Timer 1: Submission Deadline */}
                    <div className="mt-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-xs font-medium text-slate-300">
                          {deadlineCountdown.expired
                            ? 'Submission Deadline Closed'
                            : 'Submission Deadline Countdown'}
                        </p>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(deadlineDate)}
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-4 gap-2">
                        {[
                          { label: 'Days', value: deadlineCountdown.days },
                          { label: 'Hours', value: deadlineCountdown.hours },
                          { label: 'Mins', value: deadlineCountdown.minutes },
                          { label: 'Secs', value: deadlineCountdown.seconds },
                        ].map((unit) => (
                          <div
                            key={unit.label}
                            className="rounded-xl border border-white/12 bg-[#040B1A]/80 px-2 py-2.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:border-[#C8A24A]/40"
                          >
                            <p className="font-mono-tabular text-xl font-semibold text-[#F0D998] sm:text-2xl">
                              {String(unit.value).padStart(2, '0')}
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              {unit.label}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Timer 2: Winner Announcement */}
                    <div className="mt-5 border-t border-white/10 pt-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-xs font-medium text-sky-300">
                          {announcementCountdown.expired
                            ? 'Winner Announcement Scheduled'
                            : 'Winner Announcement Countdown'}
                        </p>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(announcementDate)}
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-4 gap-2">
                        {[
                          { label: 'Days', value: announcementCountdown.days },
                          { label: 'Hours', value: announcementCountdown.hours },
                          { label: 'Mins', value: announcementCountdown.minutes },
                          { label: 'Secs', value: announcementCountdown.seconds },
                        ].map((unit) => (
                          <div
                            key={unit.label}
                            className="rounded-xl border border-sky-400/20 bg-[#040B1A]/80 px-2 py-2.5 text-center shadow-[inset_0_1px_0_rgba(125,211,252,0.08)] transition-colors hover:border-sky-400/45"
                          >
                            <p className="font-mono-tabular text-xl font-semibold text-sky-300 sm:text-2xl">
                              {String(unit.value).padStart(2, '0')}
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              {unit.label}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5 text-xs text-slate-300">
                      <span>Nusantara Alliance</span>
                      <span className="text-[#DFC072]">Confidential Blind Review</span>
                    </div>
                  </div>
                )}
              </SpotlightCard>
            </div>
          </div>
        </div>
      </section>

      {/* Modern Bento Competition Standards (Zero participant data / zero counts) */}
      <section className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <RevealOnScroll>
          <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#DFC072]">
                Competition Architecture
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl lg:text-[2.75rem]">
                Built for fair, confidential evaluation
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              Every monthly edition is conducted under blind, private review. Only
              authorized administrators inspect submitted performance records, and
              only the finalized top three winners are publicly announced.
            </p>
          </div>
        </RevealOnScroll>

        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          {/* Bento Card 1: Private Submissions Showcase */}
          <RevealOnScroll className="lg:col-span-7" delayMs={60}>
            <SpotlightCard className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-gradient-to-br from-[#0D2144]/85 via-[#081733]/90 to-[#061126] p-7 sm:p-8 hover:border-[#C8A24A]/45">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#C8A24A]/35 bg-[#C8A24A]/12 text-[#DFC072]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <span className="font-mono-tabular text-xs text-slate-400">01</span>
                </div>
                <h3 className="mt-5 font-display text-2xl font-bold text-white sm:text-3xl">
                  Strict Private Submissions
                </h3>
                <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-300">
                  Your airline identity, financial performance metrics, and supporting
                  proof screenshots are sealed at submission—never exposed to competing
                  airlines, public leaderboards, or count counters.
                </p>
              </div>

              {/* Clean 3-stage privacy workflow visual */}
              <div className="mt-8 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-3">
                <div className="rounded-xl bg-[#040B1A]/70 p-3.5 border border-white/[0.06]">
                  <p className="text-[11px] font-semibold text-[#DFC072]">Step 1 · Entry</p>
                  <p className="mt-1 text-xs text-slate-300">
                    Airline figures & dual proof screenshots sealed privately.
                  </p>
                </div>
                <div className="rounded-xl bg-[#040B1A]/70 p-3.5 border border-white/[0.06]">
                  <p className="text-[11px] font-semibold text-sky-300">Step 2 · Audit</p>
                  <p className="mt-1 text-xs text-slate-300">
                    Verified exclusively by cleared AOTM administrators.
                  </p>
                </div>
                <div className="rounded-xl bg-[#040B1A]/70 p-3.5 border border-white/[0.06]">
                  <p className="text-[11px] font-semibold text-emerald-300">Step 3 · Podium</p>
                  <p className="mt-1 text-xs text-slate-300">
                    Only the top three winners are unveiled publicly.
                  </p>
                </div>
              </div>
            </SpotlightCard>
          </RevealOnScroll>

          {/* Bento Card 2: Normalized 100-Point Rubric Visual */}
          <RevealOnScroll className="lg:col-span-5" delayMs={130}>
            <SpotlightCard
              spotlightColor="rgba(56, 189, 248, 0.14)"
              className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-gradient-to-br from-[#0A1E3D]/90 to-[#061126] p-7 sm:p-8 hover:border-sky-400/40"
            >
              <div>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-400/12 text-sky-300">
                    <Scale className="h-5 w-5" />
                  </div>
                  <span className="font-mono-tabular text-xs text-slate-400">02</span>
                </div>
                <h3 className="mt-5 font-display text-2xl font-bold text-white sm:text-3xl">
                  Normalized 100-Point Rubric
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                  Balanced scoring prevents raw carrier size alone from dominating
                  disciplined efficiency.
                </p>
              </div>

              <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
                {RUBRIC_PREVIEW.map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200">{item.label}</span>
                      <span className="font-mono-tabular font-semibold text-slate-300">
                        {item.weight} pts
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full ${item.color} transition-all duration-500`}
                        style={{ width: `${(item.weight / 35) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </SpotlightCard>
          </RevealOnScroll>

          {/* Bento Card 3: Verified Verification + Participating Alliances */}
          <RevealOnScroll className="lg:col-span-12" delayMs={180}>
            <SpotlightCard className="rounded-2xl border border-white/10 bg-[#0B1D3A]/65 p-7 sm:p-9 hover:border-[#C8A24A]/45">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C8A24A]/35 bg-[#C8A24A]/12 text-[#DFC072]">
                      <TrendingUp className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-semibold tracking-wider text-sky-300">
                      03. Verified Before Scoring
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-bold text-white sm:text-3xl">
                    Akasha alliance · Ulr alliance · Lanus
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                    Every submission undergoes screenshot inspection and anomaly review
                    before entering evaluation across all three Nusantara Group alliances.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end lg:col-span-6">
                  <div className="flex items-center gap-2.5 text-xs text-slate-300 sm:mr-4">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
                    <span>Manual proof verification enforced</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/hall-of-fame')}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#C8A24A]/45 bg-[#C8A24A]/12 px-6 py-2.5 text-sm font-semibold text-[#F0D998] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#C8A24A] hover:text-[#061126] whitespace-nowrap shrink-0"
                  >
                    <Award className="h-4 w-4" />
                    Explore Hall of Fame
                  </button>
                </div>
              </div>
            </SpotlightCard>
          </RevealOnScroll>
        </div>

        {/* Quiet Quick Entry Callout */}
        <RevealOnScroll delayMs={210}>
          <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 text-sm text-slate-300">
              <Plane className="h-4 w-4 text-[#DFC072] shrink-0" />
              <span>Ready to enter your airline&apos;s monthly financial figures?</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/submit')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#DFC072] transition-colors hover:text-[#F0D998] whitespace-nowrap shrink-0"
            >
              Proceed to Submission Portal
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </RevealOnScroll>
      </section>
    </div>
  );
}
