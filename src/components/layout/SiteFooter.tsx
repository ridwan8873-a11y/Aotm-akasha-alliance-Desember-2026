import { BrandMark } from '../ui/BrandMark';

interface SiteFooterProps {
  onNavigate: (path: string) => void;
}

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="border-t border-white/10 bg-[#040B1A] py-12 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <BrandMark size="md" />
            <div>
              <p className="font-display text-xl font-bold tracking-wide text-white">
                Airline of the Month
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Nusantara Alliance · One Month. One Champion. Excellence in Aviation.
              </p>
            </div>
          </div>

          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <a href="/" onClick={go('/')} className="transition-colors hover:text-[#DFC072]">
              Home
            </a>
            <a href="/submit" onClick={go('/submit')} className="transition-colors hover:text-[#DFC072]">
              Submit Entry
            </a>
            <a href="/winners" onClick={go('/winners')} className="transition-colors hover:text-[#DFC072]">
              Winners
            </a>
            <a href="/hall-of-fame" onClick={go('/hall-of-fame')} className="transition-colors hover:text-[#DFC072]">
              Hall of Fame
            </a>
            <a href="/about" onClick={go('/about')} className="transition-colors hover:text-[#DFC072]">
              About
            </a>
          </nav>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Nusantara Alliance. All rights reserved.</p>
          <p>Confidential private submission standard enforced for every competition period.</p>
        </div>
      </div>
    </footer>
  );
}
