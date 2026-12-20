import type { Competition, ScoreBreakdown, Submission } from '../types/aotm';

export interface WeightConfig {
  operatingProfit: number;
  revenue: number;
  costEfficiency: number;
  codeshareProfit: number;
  financialPerformance: number;
}

export const DEFAULT_WEIGHTS: WeightConfig = {
  operatingProfit: 30,
  revenue: 20,
  costEfficiency: 20,
  codeshareProfit: 15,
  financialPerformance: 15,
};

export function getWeightsFromCompetition(comp: Competition | null): WeightConfig {
  if (!comp) return DEFAULT_WEIGHTS;
  return {
    operatingProfit: comp.weightOperatingProfit,
    revenue: comp.weightRevenue,
    costEfficiency: comp.weightCostEfficiency,
    codeshareProfit: comp.weightCodeshareProfit,
    financialPerformance: comp.weightFinancialPerformance,
  };
}

export function computeOperatingProfitMargin(operatingProfit: number, revenue: number): number {
  if (!Number.isFinite(revenue) || revenue <= 0) return 0;
  return (operatingProfit / revenue) * 100;
}

export function computeCostEfficiency(operatingProfit: number, operatingCost: number): number {
  if (!Number.isFinite(operatingCost) || operatingCost <= 0) return 0;
  return (operatingProfit / operatingCost) * 100;
}

export function detectFinancialAnomalies(input: {
  revenue: number;
  operatingProfit: number;
  operatingCost: number;
  codeshareProfit: number;
}): string[] {
  const flags: string[] = [];
  const margin = computeOperatingProfitMargin(input.operatingProfit, input.revenue);
  const efficiency = computeCostEfficiency(input.operatingProfit, input.operatingCost);

  if (input.operatingProfit > input.revenue) {
    flags.push('Operating Profit exceeds total Revenue');
  }
  if (input.revenue > 0 && Math.abs(input.revenue - input.operatingCost - input.operatingProfit) > input.revenue * 0.25) {
    flags.push('Revenue minus Cost differs significantly (>25%) from Operating Profit');
  }
  if (margin > 85) {
    flags.push(`Unusually high profit margin (${margin.toFixed(1)}%)`);
  }
  if (margin < -80) {
    flags.push(`Severe negative profit margin (${margin.toFixed(1)}%)`);
  }
  if (efficiency > 300) {
    flags.push(`Extreme cost efficiency ratio (${efficiency.toFixed(1)}%)`);
  }
  if (input.codeshareProfit > input.revenue) {
    flags.push('Codeshare Profit exceeds total Revenue');
  }
  if (input.operatingCost < input.revenue * 0.05) {
    flags.push('Operating Cost is less than 5% of Revenue');
  }
  return flags;
}

function minMaxNormalize(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  if (max === min) {
    return value > 0 ? 1 : value === 0 ? 0.5 : 0;
  }
  const normalized = (value - min) / (max - min);
  return Math.max(0, Math.min(1, normalized));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Calculates normalized 0-100 internal scores exclusively for VERIFIED submissions.
 * Balances raw profitability, revenue scale, cost efficiency, codeshare contribution,
 * and composite margin/financial health so large revenue alone never guarantees victory.
 */
export function calculateNormalizedScores(
  submissions: Submission[],
  weights: WeightConfig,
): ScoreBreakdown[] {
  const verified = submissions.filter((s) => s.status === 'VERIFIED');
  if (verified.length === 0) return [];

  const metrics = verified.map((sub) => {
    const operatingProfitMargin = computeOperatingProfitMargin(sub.operatingProfit, sub.revenue);
    const costEfficiency = computeCostEfficiency(sub.operatingProfit, sub.operatingCost);
    const codeshareRatio = sub.revenue > 0 ? (sub.codeshareProfit / sub.revenue) * 100 : 0;
    // Composite financial health blends operating margin with codeshare uplift and positive cash flow
    const positiveBalanceBonus = sub.operatingProfit > 0 ? 10 : -10;
    const financialHealthIndex = operatingProfitMargin * 0.7 + codeshareRatio * 0.3 + positiveBalanceBonus;
    const anomalyReasons = detectFinancialAnomalies(sub);
    return {
      sub,
      operatingProfitMargin,
      costEfficiency,
      codeshareRatio,
      financialHealthIndex,
      anomalyReasons,
    };
  });

  const opValues = metrics.map((m) => m.sub.operatingProfit);
  const revValues = metrics.map((m) => m.sub.revenue);
  const effValues = metrics.map((m) => m.costEfficiency);
  const csValues = metrics.map((m) => m.sub.codeshareProfit);
  const finValues = metrics.map((m) => m.financialHealthIndex);

  const bounds = {
    op: { min: Math.min(...opValues), max: Math.max(...opValues) },
    rev: { min: Math.min(...revValues), max: Math.max(...revValues) },
    eff: { min: Math.min(...effValues), max: Math.max(...effValues) },
    cs: { min: Math.min(...csValues), max: Math.max(...csValues) },
    fin: { min: Math.min(...finValues), max: Math.max(...finValues) },
  };

  const results: ScoreBreakdown[] = metrics.map((m) => {
    const opNorm = minMaxNormalize(m.sub.operatingProfit, bounds.op.min, bounds.op.max);
    const revNorm = minMaxNormalize(m.sub.revenue, bounds.rev.min, bounds.rev.max);
    const effNorm = minMaxNormalize(m.costEfficiency, bounds.eff.min, bounds.eff.max);
    const csNorm = minMaxNormalize(m.sub.codeshareProfit, bounds.cs.min, bounds.cs.max);
    const finNorm = minMaxNormalize(m.financialHealthIndex, bounds.fin.min, bounds.fin.max);

    const operatingProfitPoints = round2(opNorm * weights.operatingProfit);
    const revenuePoints = round2(revNorm * weights.revenue);
    const costEfficiencyPoints = round2(effNorm * weights.costEfficiency);
    const codesharePoints = round2(csNorm * weights.codeshareProfit);
    const financialPerformancePoints = round2(finNorm * weights.financialPerformance);

    const baseScore = round2(
      operatingProfitPoints +
        revenuePoints +
        costEfficiencyPoints +
        codesharePoints +
        financialPerformancePoints,
    );
    const manualAdjustment = Number.isFinite(m.sub.manualAdjustment) ? m.sub.manualAdjustment : 0;
    const finalScore = round2(Math.max(0, Math.min(100, baseScore + manualAdjustment)));

    return {
      submission: m.sub,
      operatingProfitMargin: round2(m.operatingProfitMargin),
      costEfficiency: round2(m.costEfficiency),
      codeshareRatio: round2(m.codeshareRatio),
      operatingProfitPoints,
      revenuePoints,
      costEfficiencyPoints,
      codesharePoints,
      financialPerformancePoints,
      baseScore,
      manualAdjustment,
      finalScore,
      rank: 0,
      anomalyReasons: m.anomalyReasons,
    };
  });

  results.sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    if (b.operatingProfitMargin !== a.operatingProfitMargin) {
      return b.operatingProfitMargin - a.operatingProfitMargin;
    }
    return b.costEfficiency - a.costEfficiency;
  });

  results.forEach((item, index) => {
    item.rank = index + 1;
  });

  return results;
}
