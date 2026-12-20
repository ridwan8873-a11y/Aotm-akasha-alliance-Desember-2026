import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactCurrency, formatCurrency } from '../../lib/format';
import { computeOperatingProfitMargin } from '../../lib/scoring';
import type { Competition, Submission } from '../../types/aotm';

interface AdminFinancialAnalysisProps {
  competition: Competition | null;
  competitions: Competition[];
  submissions: Submission[];
}

export function AdminFinancialAnalysis({
  competition,
  competitions,
  submissions,
}: AdminFinancialAnalysisProps) {
  const [periodFilter, setPeriodFilter] = useState<string>(competition?.id ?? 'ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(true);

  const dataset = useMemo(() => {
    return submissions
      .filter((s) => {
        if (periodFilter !== 'ALL' && s.competitionId !== periodFilter) return false;
        if (verifiedOnly && s.status !== 'VERIFIED') return false;
        return true;
      })
      .map((s) => ({
        name: s.airlineName.length > 16 ? `${s.airlineName.slice(0, 15)}…` : s.airlineName,
        fullName: s.airlineName,
        currency: s.currency,
        revenue: s.revenue,
        operatingProfit: s.operatingProfit,
        operatingCost: s.operatingCost,
        codeshareProfit: s.codeshareProfit,
        profitMargin: Number(computeOperatingProfitMargin(s.operatingProfit, s.revenue).toFixed(2)),
      }));
  }, [submissions, periodFilter, verifiedOnly]);

  const currencyLabel =
    competitions.find((c) => c.id === periodFilter)?.currency ?? competition?.currency ?? 'UNIT';

  const chartCards = [
    { title: 'Revenue Comparison', dataKey: 'revenue', color: '#38BDF8', isPct: false },
    { title: 'Operating Profit Comparison', dataKey: 'operatingProfit', color: '#DFC072', isPct: false },
    { title: 'Operating Cost Comparison', dataKey: 'operatingCost', color: '#94A3B8', isPct: false },
    { title: 'Codeshare Profit Comparison', dataKey: 'codeshareProfit', color: '#34D399', isPct: false },
    { title: 'Profit Margin Comparison (%)', dataKey: 'profitMargin', color: '#C8A24A', isPct: true },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Financial Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Confidential side-by-side financial comparisons restricted strictly to administrators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="min-h-[40px] rounded-lg border border-white/15 bg-[#040B1A] px-3 text-sm text-white focus:border-[#C8A24A] focus:outline-none"
          >
            <option value="ALL">All Periods</option>
            {competitions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`min-h-[40px] rounded-lg border px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              verifiedOnly
                ? 'border-[#C8A24A] bg-[#C8A24A]/15 text-[#F0D998]'
                : 'border-white/15 text-slate-300 hover:bg-white/5'
            }`}
          >
            {verifiedOnly ? 'Verified Only' : 'Including Pending/Rejected'}
          </button>
        </div>
      </div>

      {dataset.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0B1D3A]/55 p-12 text-center text-sm text-slate-300">
          No {verifiedOnly ? 'verified ' : ''}submissions available to graph for this period yet.
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {chartCards.map((chart, idx) => (
            <div
              key={chart.dataKey}
              className={`rounded-2xl border border-white/10 bg-[#0B1D3A]/60 p-5 sm:p-6 ${
                idx === chartCards.length - 1 ? 'xl:col-span-2' : ''
              }`}
            >
              <h2 className="font-display text-2xl font-bold text-white">{chart.title}</h2>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataset} margin={{ top: 10, right: 16, left: 6, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#CBD5E1', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(255,255,255,0.15)' }}
                    />
                    <YAxis
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(255,255,255,0.15)' }}
                      tickFormatter={(v) =>
                        chart.isPct ? `${v}%` : formatCompactCurrency(Number(v), currencyLabel)
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#040B1A',
                        borderColor: 'rgba(200,162,74,0.4)',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                      formatter={(value) => {
                        const num = Number(value ?? 0);
                        return chart.isPct
                          ? [`${num.toFixed(2)}%`, chart.title]
                          : [formatCurrency(num, currencyLabel), chart.title];
                      }}
                      labelFormatter={(_label, items) => {
                        const first = items?.[0]?.payload as { fullName?: string } | undefined;
                        return first?.fullName ?? '';
                      }}
                    />
                    <Bar dataKey={chart.dataKey} fill={chart.color} radius={[6, 6, 0, 0]} maxBarSize={56} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
