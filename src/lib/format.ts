import * as XLSX from 'xlsx';
import type { Timestamp } from 'firebase/firestore';
import type {
  AuditLog,
  Competition,
  HallOfFameEntry,
  ScoreBreakdown,
  Submission,
  WinnerAnnouncement,
} from '../types/aotm';
import { computeCostEfficiency, computeOperatingProfitMargin } from './scoring';

export function formatNumberWithCommas(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatCurrency(value: number, currency: string): string {
  if (!Number.isFinite(value)) return '0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(abs);
  if (currency === 'EUR') return `${sign}€${formatted}`;
  if (currency === 'GBP') return `${sign}£${formatted}`;
  if (currency === 'IDR') return `${sign}Rp ${formatted}`;
  return `${sign}${formatted}`;
}

export function formatCompactCurrency(value: number, currency: string): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  let short = abs.toFixed(0);
  if (abs >= 1_000_000_000_000) short = `${(abs / 1_000_000_000_000).toFixed(2)}T`;
  else if (abs >= 1_000_000_000) short = `${(abs / 1_000_000_000).toFixed(2)}B`;
  else if (abs >= 1_000_000) short = `${(abs / 1_000_000).toFixed(2)}M`;
  else if (abs >= 1_000) short = `${(abs / 1_000).toFixed(1)}K`;
  if (currency === 'EUR') return `${sign}€${short}`;
  if (currency === 'IDR') return `${sign}Rp${short}`;
  return `${sign}${short}`;
}

/**
 * Formats raw numeric string input with live thousand separators, preserving optional leading minus and decimals.
 */
export function formatNumericInputDisplay(raw: string): string {
  const cleaned = raw.replace(/[^\d.\-]/g, '');
  if (!cleaned) return '';
  const isNegative = cleaned.startsWith('-');
  const withoutSign = cleaned.replace(/-/g, '');
  const parts = withoutSign.split('.');
  const intPart = parts[0].replace(/^0+(?=\d)/, '');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decPart = parts.length > 1 ? `.${parts.slice(1).join('').slice(0, 2)}` : '';
  return `${isNegative ? '-' : ''}${withCommas}${decPart}`;
}

export function parseNumericInput(formatted: string): number {
  const cleaned = formatted.replace(/,/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === '-.') {
    return NaN;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function timestampToDate(ts: Timestamp | Date | null | undefined): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate();
  }
  return null;
}

export function formatDateTime(ts: Timestamp | Date | null | undefined): string {
  const d = timestampToDate(ts);
  if (!d) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(d);
}

export function formatShortDate(ts: Timestamp | Date | null | undefined): string {
  const d = timestampToDate(ts);
  if (!d) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(d);
}

export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

export function getCountdown(target: Date | null, nowMs: number): CountdownParts {
  if (!target) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const diff = target.getTime() - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, expired: false };
}

export function exportAotmExcelReport(params: {
  competition: Competition | null;
  submissions: Submission[];
  rankings: ScoreBreakdown[];
  auditLogs: AuditLog[];
}): void {
  const wb = XLSX.utils.book_new();
  const compName = params.competition?.name ?? 'All Periods';

  const summaryRows = [
    { Metric: 'Competition Period', Value: compName },
    { Metric: 'Registration Status', Value: params.competition?.status ?? 'N/A' },
    { Metric: 'Total Submissions', Value: params.submissions.length },
    { Metric: 'Verified Submissions', Value: params.submissions.filter((s) => s.status === 'VERIFIED').length },
    { Metric: 'Pending Submissions', Value: params.submissions.filter((s) => s.status === 'PENDING').length },
    { Metric: 'Rejected Submissions', Value: params.submissions.filter((s) => s.status === 'REJECTED').length },
    { Metric: 'Exported At', Value: new Date().toISOString() },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Overview');

  const submissionRows = params.submissions.map((s) => ({
    'Submission ID': s.submissionCode,
    'Competition': s.competitionName,
    'Airline Name': s.airlineName,
    'Alliance': s.alliance,
    'Revenue': s.revenue,
    'Operating Profit': s.operatingProfit,
    'Operating Cost': s.operatingCost,
    'Codeshare Profit': s.codeshareProfit,
    'Profit Margin (%)': Number(computeOperatingProfitMargin(s.operatingProfit, s.revenue).toFixed(2)),
    'Cost Efficiency (%)': Number(computeCostEfficiency(s.operatingProfit, s.operatingCost).toFixed(2)),
    'Status': s.status,
    'Anomaly Flag': s.anomalyFlag ? 'YES' : 'NO',
    'Anomaly Notes': s.anomalyReason,
    'Manual Adjustment': s.manualAdjustment,
    'Admin Note': s.adminNote,
    'Submitted At': formatDateTime(s.createdAt),
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(submissionRows.length ? submissionRows : [{ Notice: 'No submissions' }]),
    'Submissions',
  );

  const rankingRows = params.rankings.map((r) => ({
    'Rank': r.rank,
    'Submission ID': r.submission.submissionCode,
    'Airline Name': r.submission.airlineName,
    'Alliance': r.submission.alliance,
    'Operating Profit Pts': r.operatingProfitPoints,
    'Revenue Pts': r.revenuePoints,
    'Cost Efficiency Pts': r.costEfficiencyPoints,
    'Codeshare Profit Pts': r.codesharePoints,
    'Financial Health Pts': r.financialPerformancePoints,
    'Base Score': r.baseScore,
    'Manual Adjustment': r.manualAdjustment,
    'Final Score': r.finalScore,
    'Margin (%)': r.operatingProfitMargin,
    'Cost Efficiency (%)': r.costEfficiency,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(rankingRows.length ? rankingRows : [{ Notice: 'No verified rankings' }]),
    'Internal Ranking',
  );

  const logRows = params.auditLogs.map((l) => ({
    'Timestamp': formatDateTime(l.createdAt),
    'Admin Email': l.actorEmail,
    'Action': l.action,
    'Target Type': l.targetType,
    'Target ID': l.targetId,
    'Summary': l.summary,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(logRows.length ? logRows : [{ Notice: 'No audit entries' }]),
    'Audit Log',
  );

  const slug = (params.competition?.periodKey ?? 'report').replace(/[^a-zA-Z0-9\-]/g, '');
  XLSX.writeFile(wb, `AOTM_Report_${slug}.xlsx`);
}

export function downloadJsonBackup(payload: {
  exportedAt: string;
  competitions: Competition[];
  submissions: Submission[];
  winners: WinnerAnnouncement[];
  hallOfFame: HallOfFameEntry[];
  auditLogs: AuditLog[];
}): void {
  const serialize = (obj: unknown) =>
    JSON.stringify(
      obj,
      (_key, val) => {
        if (val && typeof val === 'object' && typeof (val as Timestamp).toDate === 'function') {
          return (val as Timestamp).toDate().toISOString();
        }
        return val;
      },
      2,
    );
  const blob = new Blob([serialize(payload)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `AOTM_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
