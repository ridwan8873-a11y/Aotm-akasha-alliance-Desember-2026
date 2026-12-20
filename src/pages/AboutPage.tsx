import { ShieldCheck, Scale, Trophy, Users } from 'lucide-react';
import { BrandMark } from '../components/ui/BrandMark';
import { RevealOnScroll } from '../components/ui/RevealOnScroll';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { DEFAULT_COMPETITION_RULES } from '../lib/repository';
import type { Competition } from '../types/aotm';

interface AboutPageProps {
  competition: Competition | null;
  onNavigate: (path: string) => void;
}

export function AboutPage({ competition, onNavigate }: AboutPageProps) {
  const weights = [
    { label: 'Operating Profit', points: competition?.weightOperatingProfit ?? 30, desc: 'Net operational profitability relative to verified peers.' },
    { label: 'Revenue', points: competition?.weightRevenue ?? 20, desc: 'Scale of commercial operations normalized across entrants.' },
    { label: 'Cost Efficiency', points: competition?.weightCostEfficiency ?? 20, desc: 'Operating Profit divided by Operating Cost (×100%).' },
    { label: 'Codeshare Profit', points: competition?.weightCodeshareProfit ?? 15, desc: 'Alliance network synergy and partnership earnings.' },
    { label: 'Financial Performance', points: competition?.weightFinancialPerformance ?? 15, desc: 'Composite balance of operating margin and profitability health.' },
  ];

  const rulesText = competition?.rules?.trim() || DEFAULT_COMPETITION_RULES;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="flex flex-col gap-6 border-b border-white/10 pb-10 sm:flex-row sm:items-center">
        <BrandMark size="xl" />
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#DFC072]">
            About The Competition
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-bold text-white sm:text-5xl">
            AOTM – Airline of the Month
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Hosted by Nusantara Alliance, Airline of the Month is a monthly aviation
            awards competition celebrating disciplined financial management, efficient
            operations, and alliance collaboration.
          </p>
        </div>
      </div>

      {/* Pillars */}
      <RevealOnScroll>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          <SpotlightCard className="rounded-2xl border border-white/10 bg-[#0B1D3A]/50 p-6 hover:border-[#C8A24A]/40">
            <ShieldCheck className="h-6 w-6 text-[#DFC072]" />
            <h2 className="mt-3 text-lg font-semibold text-white">Private by Design</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              All airline submissions, financial figures, and proof screenshots are kept
              strictly confidential. Server-enforced permissions block public viewing of
              competitor data or interim rankings.
            </p>
          </SpotlightCard>
          <SpotlightCard
            spotlightColor="rgba(56, 189, 248, 0.14)"
            className="rounded-2xl border border-white/10 bg-[#0B1D3A]/50 p-6 hover:border-sky-400/40"
          >
            <Users className="h-6 w-6 text-sky-300" />
            <h2 className="mt-3 text-lg font-semibold text-white">Three Alliances</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Member carriers compete across Akasha alliance, Ulr alliance, and Lanus
              under identical financial reporting standards for each monthly cycle.
            </p>
          </SpotlightCard>
          <SpotlightCard className="rounded-2xl border border-white/10 bg-[#0B1D3A]/50 p-6 hover:border-[#C8A24A]/40">
            <Trophy className="h-6 w-6 text-[#DFC072]" />
            <h2 className="mt-3 text-lg font-semibold text-white">Public Recognition</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Once administrator audits conclude, only the top three honorees—Airline of
              the Month, Runner Up, and Second Runner Up—are inducted into the Winner
              Announcement and Hall of Fame.
            </p>
          </SpotlightCard>
        </div>
      </RevealOnScroll>

      {/* Scoring Criteria Table */}
      <RevealOnScroll delayMs={80}>
        <SpotlightCard className="mt-12 rounded-2xl border border-white/10 bg-[#0B1D3A]/65 p-6 sm:p-8">
          <div className="flex items-center gap-3 border-b border-white/10 pb-4">
            <Scale className="h-5 w-5 text-[#DFC072]" />
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              100-Point Normalized Evaluation Framework
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Victory is never awarded solely on raw revenue size. Every verified metric is
            normalized against the active competition pool so profitability, cost
            discipline, and partnership contributions carry balanced weight.
          </p>

          <div className="mt-6 divide-y divide-white/10">
            {weights.map((item) => (
              <div
                key={item.label}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-4 sm:justify-start">
                    <p className="text-sm font-semibold text-white">{item.label}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{item.desc}</p>
                  <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C8A24A] to-[#7DD3FC]"
                      style={{ width: `${Math.min(100, (item.points / 35) * 100)}%` }}
                    />
                  </div>
                </div>
                <p className="font-mono-tabular text-lg font-semibold text-[#F0D998] shrink-0">
                  {item.points} pts
                </p>
              </div>
            ))}
          </div>

        <div className="mt-5 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2 text-xs text-slate-300">
          <div className="rounded-xl bg-[#040B1A]/70 p-4">
            <p className="font-semibold text-sky-300">Operating Profit Margin</p>
            <p className="mt-1 font-mono-tabular text-slate-200">
              (Operating Profit / Revenue) × 100%
            </p>
          </div>
          <div className="rounded-xl bg-[#040B1A]/70 p-4">
            <p className="font-semibold text-sky-300">Cost Efficiency</p>
            <p className="mt-1 font-mono-tabular text-slate-200">
              (Operating Profit / Operating Cost) × 100%
            </p>
          </div>
        </div>
        </SpotlightCard>
      </RevealOnScroll>

      {/* Competition Rules */}
      <RevealOnScroll delayMs={120}>
        <section className="mt-12 rounded-2xl border border-white/10 bg-[#0B1D3A]/45 p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Official Competition Rules
          </h2>
          <div className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-300">
            {rulesText}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/submit')}
              className="btn-gold-shimmer min-h-[44px] rounded-xl bg-[#C8A24A] px-6 py-2.5 text-sm font-semibold text-[#061126] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#DFC072]"
            >
              Submit Your Airline
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/winners')}
              className="min-h-[44px] rounded-xl border border-white/20 px-6 py-2.5 text-sm font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/5"
            >
              View Winners
            </button>
          </div>
        </section>
      </RevealOnScroll>
    </div>
  );
}
