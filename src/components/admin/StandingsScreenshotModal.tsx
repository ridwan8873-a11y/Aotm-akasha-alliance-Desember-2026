import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Trophy,
  X,
} from 'lucide-react';
import { formatShortDate } from '../../lib/format';
import { LOGO_ASSET_PATH, type Competition, type ScoreBreakdown } from '../../types/aotm';
import { useToast } from '../ui/ToastProvider';

interface StandingsScreenshotModalProps {
  open: boolean;
  onClose: () => void;
  competition: Competition | null;
  rankings: ScoreBreakdown[];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function StandingsScreenshotModal({
  open,
  onClose,
  competition,
  rankings,
}: StandingsScreenshotModalProps) {
  const { showToast } = useToast();
  const [showBreakdown, setShowBreakdown] = useState(true);
  const [cleanSsMode, setCleanSsMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  if (!open) return null;

  const periodLabel = competition?.name ?? 'Official Period';
  const periodSlug = (competition?.periodKey ?? 'standings').replace(/[^a-zA-Z0-9-]/g, '');

  const handleCopyText = async () => {
    const lines = [
      `*AOTM — AIRLINE OF THE MONTH (${periodLabel})*`,
      `Nusantara Alliance · Official Verified Standings`,
      '',
      ...rankings.map((r) => {
        const prefix =
          r.rank === 1 ? '🥇 #1' : r.rank === 2 ? '🥈 #2' : r.rank === 3 ? '🥉 #3' : `#${r.rank}`;
        const detail = showBreakdown
          ? ` (OP ${r.operatingProfitPoints.toFixed(1)} | Rev ${r.revenuePoints.toFixed(1)} | Eff ${r.costEfficiencyPoints.toFixed(1)} | CS ${r.codesharePoints.toFixed(1)} | FH ${r.financialPerformancePoints.toFixed(1)})`
          : '';
        return `${prefix} *${r.submission.airlineName}* (${r.submission.alliance}) — *${r.finalScore.toFixed(2)} pts*${detail}`;
      }),
      '',
      `One Month. One Champion. Excellence in Aviation.`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      showToast('Copied for WhatsApp', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy failed', 'error');
    }
  };

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const scale = 2;
      const width = 1080;
      const headerHeight = 205;
      const tableHeaderHeight = 52;
      const rowHeight = showBreakdown ? 74 : 58;
      const footerHeight = 76;
      const bodyPadding = 48;
      const height =
        headerHeight +
        tableHeaderHeight +
        Math.max(1, rankings.length) * rowHeight +
        footerHeight +
        bodyPadding;

      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.scale(scale, scale);

      // Background Navy gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#07152F');
      bgGrad.addColorStop(0.5, '#061126');
      bgGrad.addColorStop(1, '#040B1A');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle gold border around poster
      drawRoundedRect(ctx, 20, 20, width - 40, height - 40, 22);
      ctx.strokeStyle = 'rgba(200, 162, 74, 0.38)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Top gold accent line
      const topGrad = ctx.createLinearGradient(40, 0, width - 40, 0);
      topGrad.addColorStop(0, 'rgba(200, 162, 74, 0)');
      topGrad.addColorStop(0.5, '#DFC072');
      topGrad.addColorStop(1, 'rgba(56, 189, 248, 0.7)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(48, 22, width - 96, 3);

      // Optional Logo
      try {
        const logoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = LOGO_ASSET_PATH;
        });
        ctx.save();
        drawRoundedRect(ctx, 56, 52, 74, 74, 14);
        ctx.clip();
        ctx.drawImage(logoImg, 56, 52, 74, 74);
        ctx.restore();
        drawRoundedRect(ctx, 56, 52, 74, 74, 14);
        ctx.strokeStyle = 'rgba(223, 192, 114, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } catch {
        // Fallback if logo image not loaded
      }

      // Header text
      ctx.fillStyle = '#DFC072';
      ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('NUSANTARA ALLIANCE · OFFICIAL STANDINGS', 148, 74);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 40px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(`Airline of the Month — ${periodLabel}`, 148, 118);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `Verified Participants: ${rankings.length}  ·  Normalized 100-Point Scoring`,
        56,
        166,
      );

      // Right stamp
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7DD3FC';
      ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(formatShortDate(new Date()), width - 56, 166);
      ctx.textAlign = 'left';

      // Table Header
      const tableTop = headerHeight;
      drawRoundedRect(ctx, 48, tableTop, width - 96, tableHeaderHeight, 10);
      ctx.fillStyle = '#0B1D3A';
      ctx.fill();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('RANK', 68, tableTop + 31);
      ctx.fillText('AIRLINE & ALLIANCE', 148, tableTop + 31);
      if (showBreakdown) {
        ctx.textAlign = 'right';
        ctx.fillText('OP. PROFIT', 575, tableTop + 31);
        ctx.fillText('REVENUE', 665, tableTop + 31);
        ctx.fillText('EFFICIENCY', 765, tableTop + 31);
        ctx.fillText('CODESHARE', 865, tableTop + 31);
        ctx.fillText('HEALTH', 935, tableTop + 31);
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = '#F0D998';
      ctx.fillText('TOTAL', width - 68, tableTop + 31);
      ctx.textAlign = 'left';

      // Rows
      rankings.forEach((r, idx) => {
        const y = tableTop + tableHeaderHeight + idx * rowHeight + 6;
        drawRoundedRect(ctx, 48, y, width - 96, rowHeight - 8, 12);

        if (r.rank === 1) {
          ctx.fillStyle = 'rgba(200, 162, 74, 0.16)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(223, 192, 114, 0.5)';
        } else if (r.rank === 2) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
        } else if (r.rank === 3) {
          ctx.fillStyle = 'rgba(217, 119, 6, 0.1)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.3)';
        } else {
          ctx.fillStyle = idx % 2 === 0 ? 'rgba(11, 29, 58, 0.55)' : 'rgba(11, 29, 58, 0.35)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
        }
        ctx.lineWidth = 1;
        ctx.stroke();

        // Rank badge
        ctx.fillStyle =
          r.rank === 1
            ? '#F0D998'
            : r.rank === 2
              ? '#7DD3FC'
              : r.rank === 3
                ? '#FCD34D'
                : '#94A3B8';
        ctx.font = '700 20px "JetBrains Mono", monospace';
        ctx.fillText(`#${r.rank}`, 68, y + (showBreakdown ? 39 : 33));

        // Airline Name & Alliance
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
        const nameMax = showBreakdown ? 27 : 44;
        const displayName =
          r.submission.airlineName.length > nameMax
            ? `${r.submission.airlineName.slice(0, nameMax - 1)}…`
            : r.submission.airlineName;
        ctx.fillText(displayName, 148, y + (showBreakdown ? 31 : 28));

        ctx.fillStyle = '#94A3B8';
        ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
        const adjLabel =
          r.manualAdjustment !== 0
            ? `  ·  Adj ${r.manualAdjustment > 0 ? `+${r.manualAdjustment}` : r.manualAdjustment}`
            : '';
        ctx.fillText(`${r.submission.alliance}${adjLabel}`, 148, y + (showBreakdown ? 51 : 45));

        if (showBreakdown) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#CBD5E1';
          ctx.font = '500 15px "JetBrains Mono", monospace';
          ctx.fillText(r.operatingProfitPoints.toFixed(1), 575, y + 39);
          ctx.fillText(r.revenuePoints.toFixed(1), 665, y + 39);
          ctx.fillText(r.costEfficiencyPoints.toFixed(1), 765, y + 39);
          ctx.fillText(r.codesharePoints.toFixed(1), 865, y + 39);
          ctx.fillText(r.financialPerformancePoints.toFixed(1), 935, y + 39);
        }

        // Total Score
        ctx.textAlign = 'right';
        ctx.fillStyle = r.rank <= 3 ? '#F5E0A3' : '#FFFFFF';
        ctx.font = '700 20px "JetBrains Mono", monospace';
        ctx.fillText(`${r.finalScore.toFixed(2)}`, width - 68, y + (showBreakdown ? 39 : 33));
        ctx.textAlign = 'left';
      });

      // Footer
      const footerY = height - 48;
      ctx.fillStyle = '#64748B';
      ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('One Month. One Champion. Excellence in Aviation.', 56, footerY);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#DFC072';
      ctx.fillText('AOTM Official Results', width - 56, footerY);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `AOTM_Standings_${periodSlug}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('PNG downloaded', 'success', 'Ready to share in your WhatsApp group.');
    } catch (err) {
      showToast('Download failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[85] flex flex-col overflow-y-auto bg-[#030814]/95 p-3 sm:p-6 backdrop-blur-md"
    >
      {/* Controls Bar (hidden when Clean SS Mode is toggled) */}
      {!cleanSsMode ? (
      <div className="mx-auto mb-4 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B1D3A]/90 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBreakdown((v) => !v)}
            className={`min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
              showBreakdown
                ? 'border-[#C8A24A] bg-[#C8A24A]/15 text-[#F0D998]'
                : 'border-white/15 text-slate-300 hover:bg-white/5'
            }`}
          >
            {showBreakdown ? 'Breakdown Points: ON' : 'Compact View: ON'}
          </button>
          <button
            type="button"
            onClick={() => setCleanSsMode((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            {cleanSsMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {cleanSsMode ? 'Exit Clean SS' : 'Clean SS Framing'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/10"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
            Copy WA Text
          </button>
          <button
            type="button"
            disabled={downloading || rankings.length === 0}
            onClick={handleDownloadPng}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#C8A24A] px-4 text-xs font-semibold text-[#061126] transition-colors hover:bg-[#DFC072] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Rendering PNG...' : 'Download PNG (WA Ready)'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close screenshot view"
            className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      ) : (
        <div className="mx-auto mb-3 flex w-full max-w-4xl justify-end">
          <button
            type="button"
            onClick={() => setCleanSsMode(false)}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#040B1A]/70 px-3 text-[11px] font-medium text-slate-300 hover:text-white"
          >
            <Minimize2 className="h-3 w-3" />
            Show Controls
          </button>
        </div>
      )}

      {/* Screenshot-Ready Poster Surface */}
      <div
        className={`mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-[#C8A24A]/45 bg-gradient-to-b from-[#091A38] via-[#061126] to-[#040B1A] shadow-2xl ${
          cleanSsMode ? 'my-auto' : ''
        }`}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#C8A24A] via-[#F0D998] to-[#38BDF8]" />

        <div className="p-5 sm:p-8">
          {/* Poster Header */}
          <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <img
                src={LOGO_ASSET_PATH}
                alt="Nusantara Alliance"
                className="h-14 w-14 rounded-xl border border-[#DFC072]/45 object-cover shadow-lg"
              />
              <div>
                <p className="text-[11px] font-bold tracking-[0.18em] text-[#DFC072]">
                  NUSANTARA ALLIANCE · OFFICIAL STANDINGS
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-bold text-white sm:text-4xl">
                  Airline of the Month — {periodLabel}
                </h2>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="font-mono-tabular text-xs font-semibold text-sky-300">
                {rankings.length} Verified {rankings.length === 1 ? 'Airline' : 'Airlines'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                100-Point Normalized Scoring
              </p>
            </div>
          </div>

          {/* Standings Rows */}
          {rankings.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No verified entries yet for this competition period.
            </div>
          ) : (
            <div className="mt-5 space-y-2.5">
              {rankings.map((r) => {
                const isTop3 = r.rank <= 3;
                const rowStyle =
                  r.rank === 1
                    ? 'border-[#DFC072]/55 bg-[#C8A24A]/15'
                    : r.rank === 2
                      ? 'border-sky-400/40 bg-sky-400/10'
                      : r.rank === 3
                        ? 'border-amber-500/35 bg-amber-500/10'
                        : 'border-white/10 bg-[#0B1D3A]/60';
                const rankColor =
                  r.rank === 1
                    ? 'text-[#F0D998]'
                    : r.rank === 2
                      ? 'text-sky-300'
                      : r.rank === 3
                        ? 'text-amber-300'
                        : 'text-slate-400';

                return (
                  <div
                    key={r.submission.id}
                    className={`rounded-xl border px-4 py-3 ${rowStyle}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className={`font-mono-tabular flex w-9 shrink-0 items-center gap-1 text-base font-bold sm:text-lg ${rankColor}`}
                        >
                          #{r.rank}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-bold text-white sm:text-base">
                              {r.submission.airlineName}
                            </p>
                            {isTop3 ? (
                              <Trophy className={`h-3.5 w-3.5 shrink-0 ${rankColor}`} />
                            ) : null}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {r.submission.alliance}
                            {r.manualAdjustment !== 0
                              ? ` · Manual Adj ${r.manualAdjustment > 0 ? `+${r.manualAdjustment}` : r.manualAdjustment}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`font-mono-tabular text-lg font-bold sm:text-xl ${
                            isTop3 ? 'text-[#F5E0A3]' : 'text-white'
                          }`}
                        >
                          {r.finalScore.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-slate-400">points</p>
                      </div>
                    </div>

                    {showBreakdown ? (
                      <div className="mt-2.5 grid grid-cols-5 gap-1.5 border-t border-white/10 pt-2 text-[10px] sm:text-[11px]">
                        <div>
                          <span className="text-slate-400">Op. Profit </span>
                          <span className="font-mono-tabular font-semibold text-slate-200">
                            {r.operatingProfitPoints.toFixed(1)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400">Revenue </span>
                          <span className="font-mono-tabular font-semibold text-slate-200">
                            {r.revenuePoints.toFixed(1)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400">Cost Eff </span>
                          <span className="font-mono-tabular font-semibold text-slate-200">
                            {r.costEfficiencyPoints.toFixed(1)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400">Codeshare </span>
                          <span className="font-mono-tabular font-semibold text-slate-200">
                            {r.codesharePoints.toFixed(1)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400">Health </span>
                          <span className="font-mono-tabular font-semibold text-slate-200">
                            {r.financialPerformancePoints.toFixed(1)}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {/* Poster Footer */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-slate-400">
            <span>One Month. One Champion. Excellence in Aviation.</span>
            <span className="font-semibold text-[#DFC072]">
              AOTM Official Standings · {formatShortDate(new Date())}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
