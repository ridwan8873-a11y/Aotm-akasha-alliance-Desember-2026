import { Compass } from 'lucide-react';

interface NotFoundPageProps {
  onNavigate: (path: string) => void;
}

export function NotFoundPage({ onNavigate }: NotFoundPageProps) {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#C8A24A]/30 bg-[#0B1D3A] text-[#DFC072]">
        <Compass className="h-8 w-8" />
      </div>
      <p className="mt-6 font-mono-tabular text-sm font-semibold tracking-widest text-[#DFC072]">
        404
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold text-white sm:text-5xl">
        Flight Path Not Found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-300">
        The requested destination is outside our published flight routes or requires
        restricted clearance. Return to the main terminal to continue.
      </p>
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="mt-8 min-h-[46px] rounded-xl bg-[#C8A24A] px-7 py-2.5 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072]"
      >
        Return to Homepage
      </button>
    </div>
  );
}
