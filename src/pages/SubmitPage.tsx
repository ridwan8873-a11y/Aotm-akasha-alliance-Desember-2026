import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  ImagePlus,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  ALLIANCE_OPTIONS,
  MAX_UPLOAD_BYTES,
  type AllianceOption,
  type Competition,
} from '../types/aotm';
import {
  formatBytes,
  formatDateTime,
  formatNumericInputDisplay,
  parseNumericInput,
  timestampToDate,
} from '../lib/format';
import {
  processImageForPrivateStorage,
  type ProcessedImageResult,
} from '../lib/media';
import { computeCostEfficiency, computeOperatingProfitMargin } from '../lib/scoring';
import { submitAirlineEntry } from '../lib/repository';
import { useToast } from '../components/ui/ToastProvider';

interface SubmitPageProps {
  competition: Competition | null;
  loading: boolean;
  onNavigate: (path: string) => void;
}

interface UploadFieldProps {
  label: string;
  helper: string;
  value: ProcessedImageResult | null;
  processing: boolean;
  error: string | null;
  onFileSelected: (file: File) => void;
  onClear: () => void;
}

function ScreenshotUploadField({
  label,
  helper,
  value,
  processing,
  error,
  onFileSelected,
  onClear,
}: UploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-sm font-semibold text-white">{label}</label>
        <span className="text-[11px] text-slate-400">JPG, PNG, WEBP · Max 10 MB</span>
      </div>
      <p className="text-xs text-slate-400">{helper}</p>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFileSelected(file);
          e.target.value = '';
        }}
      />

      {value ? (
        <div className="overflow-hidden rounded-xl border border-[#C8A24A]/35 bg-[#040B1A]">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-black/50">
            <img
              src={value.imageDataUrl}
              alt={`${label} preview`}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3">
            <div className="min-w-0 flex-1 text-xs">
              <p className="truncate font-medium text-white">{value.fileName}</p>
              <p className="mt-0.5 text-slate-400">
                Original {formatBytes(value.originalSizeBytes)} · Prepared{' '}
                {formatBytes(value.storedSizeBytes)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Replace
              </button>
              <button
                type="button"
                onClick={onClear}
                aria-label={`Remove ${label}`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={processing}
          onClick={() => inputRef.current?.click()}
          className={`flex min-h-[156px] w-full flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
            error
              ? 'border-rose-400/60 bg-rose-500/5 text-rose-200'
              : 'border-white/20 bg-[#040B1A]/60 text-slate-300 hover:border-[#C8A24A]/60 hover:bg-[#0B1D3A]/60'
          }`}
        >
          <ImagePlus className="h-7 w-7 text-[#DFC072]" />
          <p className="mt-2.5 text-sm font-medium text-white">
            {processing ? 'Preparing screenshot securely...' : 'Tap to upload screenshot'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Stored privately · accessible only to administrators
          </p>
        </button>
      )}

      {error ? (
        <p className="flex items-center gap-1.5 text-xs text-rose-300">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitPage({ competition, loading, onNavigate }: SubmitPageProps) {
  const { showToast } = useToast();
  const [airlineName, setAirlineName] = useState('');
  const [alliance, setAlliance] = useState<AllianceOption>(ALLIANCE_OPTIONS[0]);
  const [codeshareRaw, setCodeshareRaw] = useState('');
  const [operatingProfitRaw, setOperatingProfitRaw] = useState('');
  const [revenueRaw, setRevenueRaw] = useState('');
  const [operatingCostRaw, setOperatingCostRaw] = useState('');

  const [profitImage, setProfitImage] = useState<ProcessedImageResult | null>(null);
  const [airlineImage, setAirlineImage] = useState<ProcessedImageResult | null>(null);
  const [profitProcessing, setProfitProcessing] = useState(false);
  const [airlineProcessing, setAirlineProcessing] = useState(false);
  const [profitErr, setProfitErr] = useState<string | null>(null);
  const [airlineErr, setAirlineErr] = useState<string | null>(null);

  const [confirmedAccurate, setConfirmedAccurate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ submissionCode: string; submittedAt: Date } | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  const deadlineDate = timestampToDate(competition?.deadlineAt);
  const isOpen =
    Boolean(competition) &&
    competition!.status === 'OPEN' &&
    (!deadlineDate || nowMs <= deadlineDate.getTime());

  const parsedMetrics = useMemo(() => {
    const codeshareProfit = parseNumericInput(codeshareRaw);
    const operatingProfit = parseNumericInput(operatingProfitRaw);
    const revenue = parseNumericInput(revenueRaw);
    const operatingCost = parseNumericInput(operatingCostRaw);
    const valid =
      Number.isFinite(codeshareProfit) &&
      Number.isFinite(operatingProfit) &&
      Number.isFinite(revenue) &&
      revenue > 0 &&
      Number.isFinite(operatingCost) &&
      operatingCost > 0;
    return {
      codeshareProfit,
      operatingProfit,
      revenue,
      operatingCost,
      valid,
      margin: valid ? computeOperatingProfitMargin(operatingProfit, revenue) : 0,
      efficiency: valid ? computeCostEfficiency(operatingProfit, operatingCost) : 0,
    };
  }, [codeshareRaw, operatingProfitRaw, revenueRaw, operatingCostRaw]);

  const handleUpload = async (kind: 'profit' | 'airline', file: File) => {
    const setProc = kind === 'profit' ? setProfitProcessing : setAirlineProcessing;
    const setErr = kind === 'profit' ? setProfitErr : setAirlineErr;
    const setVal = kind === 'profit' ? setProfitImage : setAirlineImage;

    setErr(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setErr('File exceeds the 10 MB maximum size limit.');
      return;
    }
    setProc(true);
    try {
      const processed = await processImageForPrivateStorage(file);
      setVal(processed);
      showToast(
        kind === 'profit' ? 'Profit screenshot ready' : 'Airline screenshot ready',
        'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process image.';
      setErr(msg);
      showToast('Upload failed', 'error', msg);
    } finally {
      setProc(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!competition || !isOpen) {
      setFormError('Registration is currently closed for this competition period.');
      return;
    }
    if (airlineName.trim().length < 2) {
      setFormError('Please enter your full Airline Name (minimum 2 characters).');
      return;
    }
    if (!parsedMetrics.valid) {
      setFormError(
        'Please enter valid numeric values for all financial fields. Revenue and Operating Cost must be greater than zero.',
      );
      return;
    }
    if (!profitImage) {
      setFormError('Please upload the required Screenshot Airline Profit.');
      return;
    }
    if (!airlineImage) {
      setFormError('Please upload the required Screenshot Airline.');
      return;
    }
    if (!confirmedAccurate) {
      setFormError('Please check the confirmation statement before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitAirlineEntry({
        competition,
        airlineName: airlineName.trim(),
        alliance,
        currency: competition.currency || 'UNIT',
        codeshareProfit: parsedMetrics.codeshareProfit,
        operatingProfit: parsedMetrics.operatingProfit,
        revenue: parsedMetrics.revenue,
        operatingCost: parsedMetrics.operatingCost,
        profitImage,
        airlineImage,
        confirmedAccurate,
      });
      setReceipt(result);
      showToast('Submission successful', 'success', `Reference ID: ${result.submissionCode}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Submission failed. Please try again.';
      setFormError(msg);
      showToast('Submission rejected', 'error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const copySubmissionId = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.submissionCode);
      showToast('Reference ID copied', 'success');
    } catch {
      showToast('Copy unavailable', 'info', receipt.submissionCode);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="space-y-4 animate-pulse">
          <div className="h-10 w-72 rounded bg-white/10" />
          <div className="h-5 w-96 rounded bg-white/10" />
          <div className="mt-8 h-96 rounded-2xl bg-white/5" />
        </div>
      </div>
    );
  }

  if (receipt) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="glass-panel rounded-2xl p-7 text-center sm:p-10 animate-fade-up">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold text-white sm:text-4xl">
            Submission Successful
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Your airline performance entry for{' '}
            <span className="font-semibold text-white">{competition?.name}</span> has
            been securely received by the AOTM administrator for confidential verification.
          </p>

          <div className="mt-7 rounded-xl border border-[#C8A24A]/35 bg-[#040B1A] p-5">
            <p className="text-xs text-slate-400">Your Unique Submission ID</p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <span className="font-mono-tabular text-xl font-semibold tracking-wider text-[#F0D998] sm:text-2xl">
                {receipt.submissionCode}
              </span>
              <button
                type="button"
                onClick={copySubmissionId}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Received {formatDateTime(receipt.submittedAt)}
            </p>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-slate-400">
            To preserve strict privacy, no participant counts, names, financial metrics,
            or interim standings are publicly displayed. Please retain your Submission ID
            for administrative reference.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[44px] rounded-xl bg-[#C8A24A] px-6 py-2.5 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072]"
            >
              Return Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/winners')}
              className="min-h-[44px] rounded-xl border border-white/20 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/5"
            >
              View Winners
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="border-b border-white/10 pb-8">
        <p className="text-xs font-semibold tracking-wider text-[#DFC072]">
          Confidential Entry Portal
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold text-white sm:text-5xl">
          Airline Submission Form
        </h1>
        <p className="mt-2.5 text-sm text-slate-300 sm:text-base">
          Submit your airline performance for this month&apos;s competition.
        </p>

        {competition ? (
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
            <span>
              Period: <strong className="text-white">{competition.name}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Status:{' '}
              <strong className={isOpen ? 'text-emerald-300' : 'text-rose-300'}>
                {isOpen ? 'OPEN' : 'CLOSED'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>Deadline: {formatDateTime(competition.deadlineAt)}</span>
            {competition.announcementAt ? (
              <>
                <span aria-hidden="true">·</span>
                <span>Announcement: {formatDateTime(competition.announcementAt)}</span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {!competition || !isOpen ? (
        <div className="mt-10 rounded-2xl border border-rose-500/25 bg-[#1B0D18]/70 p-8 text-center">
          <Lock className="mx-auto h-9 w-9 text-rose-300" />
          <h2 className="mt-4 font-display text-2xl font-bold text-white">
            Registration Is Currently Closed
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-300">
            {!competition
              ? 'The current competition period has not been activated yet. An administrator must sign in to the Admin Portal and open the December 2026 period.'
              : competition.status === 'CLOSED'
                ? `Entries for ${competition.name} have been closed by the competition administrator.`
                : `The submission deadline for ${competition.name} has passed.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/winners')}
              className="min-h-[44px] rounded-xl bg-[#C8A24A] px-6 py-2.5 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072]"
            >
              View Winner Announcements
            </button>
            {!competition ? (
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="min-h-[44px] rounded-xl border border-white/20 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/5"
              >
                Admin Portal
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-10 space-y-10" noValidate>
          {/* Section A: Airline Information */}
          <section className="rounded-2xl border border-white/10 bg-[#0B1D3A]/55 p-6 sm:p-7">
            <div className="border-b border-white/10 pb-4">
              <h2 className="font-display text-2xl font-bold text-white">
                A. Airline Information
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                One entry per airline name is permitted per competition period.
              </p>
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="airline-name"
                  className="block text-sm font-semibold text-white"
                >
                  Airline Name
                </label>
                <input
                  id="airline-name"
                  type="text"
                  required
                  maxLength={100}
                  value={airlineName}
                  onChange={(e) => setAirlineName(e.target.value)}
                  placeholder="Enter your official airline name"
                  className="mt-2 min-h-[46px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#C8A24A] focus:outline-none focus:ring-2 focus:ring-[#C8A24A]/25"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-white">Alliance</span>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                  {ALLIANCE_OPTIONS.map((opt) => {
                    const selected = alliance === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAlliance(opt)}
                        className={`flex min-h-[46px] items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'border-[#C8A24A] bg-[#C8A24A]/15 text-[#F0D998]'
                            : 'border-white/15 bg-[#040B1A] text-slate-300 hover:border-white/30 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Section B: Financial Performance */}
          <section className="rounded-2xl border border-white/10 bg-[#0B1D3A]/55 p-6 sm:p-7">
            <div className="border-b border-white/10 pb-4">
              <h2 className="font-display text-2xl font-bold text-white">
                B. Financial Performance
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Large numbers are supported with automatic thousand separators.
              </p>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="codeshare-profit" className="block text-sm font-semibold text-white">
                  Codeshare Profit
                </label>
                <div className="mt-2">
                  <input
                    id="codeshare-profit"
                    type="text"
                    inputMode="decimal"
                    required
                    value={codeshareRaw}
                    onChange={(e) => setCodeshareRaw(formatNumericInputDisplay(e.target.value))}
                    placeholder="e.g. 12,500,000"
                    className="font-mono-tabular min-h-[46px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#C8A24A] focus:outline-none focus:ring-2 focus:ring-[#C8A24A]/25"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="operating-profit" className="block text-sm font-semibold text-white">
                  Operating Profit
                </label>
                <div className="mt-2">
                  <input
                    id="operating-profit"
                    type="text"
                    inputMode="decimal"
                    required
                    value={operatingProfitRaw}
                    onChange={(e) => setOperatingProfitRaw(formatNumericInputDisplay(e.target.value))}
                    placeholder="e.g. 84,200,000"
                    className="font-mono-tabular min-h-[46px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#C8A24A] focus:outline-none focus:ring-2 focus:ring-[#C8A24A]/25"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="revenue" className="block text-sm font-semibold text-white">
                  Revenue
                </label>
                <div className="mt-2">
                  <input
                    id="revenue"
                    type="text"
                    inputMode="decimal"
                    required
                    value={revenueRaw}
                    onChange={(e) => setRevenueRaw(formatNumericInputDisplay(e.target.value))}
                    placeholder="e.g. 420,000,000"
                    className="font-mono-tabular min-h-[46px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#C8A24A] focus:outline-none focus:ring-2 focus:ring-[#C8A24A]/25"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="operating-cost" className="block text-sm font-semibold text-white">
                  Operating Cost
                </label>
                <div className="mt-2">
                  <input
                    id="operating-cost"
                    type="text"
                    inputMode="decimal"
                    required
                    value={operatingCostRaw}
                    onChange={(e) => setOperatingCostRaw(formatNumericInputDisplay(e.target.value))}
                    placeholder="e.g. 335,800,000"
                    className="font-mono-tabular min-h-[46px] w-full rounded-xl border border-white/15 bg-[#040B1A] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#C8A24A] focus:outline-none focus:ring-2 focus:ring-[#C8A24A]/25"
                  />
                </div>
              </div>
            </div>

            {parsedMetrics.valid ? (
              <div className="mt-5 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-400">Your Operating Profit Margin (Preview)</p>
                  <p className="mt-1 font-mono-tabular text-xl font-semibold text-[#F0D998]">
                    {parsedMetrics.margin.toFixed(2)}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Your Cost Efficiency (Preview)</p>
                  <p className="mt-1 font-mono-tabular text-xl font-semibold text-sky-300">
                    {parsedMetrics.efficiency.toFixed(2)}%
                  </p>
                </div>
              </div>
            ) : null}
          </section>

          {/* Section C: Required Documentation */}
          <section className="rounded-2xl border border-white/10 bg-[#0B1D3A]/55 p-6 sm:p-7">
            <div className="border-b border-white/10 pb-4">
              <h2 className="font-display text-2xl font-bold text-white">
                C. Required Documentation
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Both verification screenshots are mandatory and stored privately for administrator review only.
              </p>
            </div>

            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <ScreenshotUploadField
                label="Screenshot Airline Profit"
                helper="Upload a clear screenshot showing your airline's profit figures."
                value={profitImage}
                processing={profitProcessing}
                error={profitErr}
                onFileSelected={(file) => handleUpload('profit', file)}
                onClear={() => {
                  setProfitImage(null);
                  setProfitErr(null);
                }}
              />
              <ScreenshotUploadField
                label="Screenshot Airline"
                helper="Upload a screenshot showing your airline identity or overview screen."
                value={airlineImage}
                processing={airlineProcessing}
                error={airlineErr}
                onFileSelected={(file) => handleUpload('airline', file)}
                onClear={() => {
                  setAirlineImage(null);
                  setAirlineErr(null);
                }}
              />
            </div>
          </section>

          {/* Section D: Confirmation */}
          <section className="rounded-2xl border border-[#C8A24A]/25 bg-[#0B1D3A]/70 p-6 sm:p-7">
            <h2 className="font-display text-2xl font-bold text-white">
              D. Submission Confirmation
            </h2>

            <label className="mt-4 flex cursor-pointer items-start gap-3.5 rounded-xl border border-white/10 bg-[#040B1A]/70 p-4 transition-colors hover:border-[#C8A24A]/40">
              <input
                type="checkbox"
                checked={confirmedAccurate}
                onChange={(e) => setConfirmedAccurate(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#C8A24A]"
              />
              <span className="text-sm leading-relaxed text-slate-200">
                I confirm that all information and screenshots submitted are accurate
                and belong to my airline.
              </span>
            </label>

            {formError ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="h-4 w-4 text-[#DFC072]" />
                Encrypted transfer · strictly confidential
              </p>
              <button
                type="submit"
                disabled={submitting || profitProcessing || airlineProcessing}
                className="btn-gold-shimmer inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#C8A24A] px-8 py-3 text-sm font-semibold text-[#061126] shadow-[0_10px_28px_-10px_rgba(200,162,74,0.6)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#DFC072] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {submitting ? 'Submitting Entry...' : 'Submit Airline Entry'}
              </button>
            </div>
          </section>
        </form>
      )}
    </div>
  );
}
