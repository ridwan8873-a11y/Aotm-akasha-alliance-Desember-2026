import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute } from '../../types/aotm';

interface SiteHeaderProps {
  route: AppRoute;
  onNavigate: (path: string) => void;
}

const NAV_ITEMS = [
  { label: 'Home', path: '/', page: 'home' },
  { label: 'Submit', path: '/submit', page: 'submit' },
  { label: 'Winners', path: '/winners', page: 'winners' },
  { label: 'Hall of Fame', path: '/hall-of-fame', page: 'hall-of-fame' },
  { label: 'About', path: '/about', page: 'about' },
] as const;

export function SiteHeader({ route, onNavigate }: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-200 backdrop-blur-xl ${
        scrolled
          ? 'border-[#C8A24A]/20 bg-[#040B1A]/90 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.8)]'
          : 'border-white/10 bg-[#061126]/80'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLink('/');
          }}
          className="font-display text-2xl font-bold tracking-wider text-white transition-colors hover:text-[#DFC072] whitespace-nowrap shrink-0"
        >
          AOTM
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = route.page === item.page;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLink(item.path);
                }}
                className={`group relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[#DFC072]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-[19px] h-[2px] origin-center bg-gradient-to-r from-[#C8A24A] via-[#F0D998] to-[#C8A24A] transition-transform duration-200 ${
                    active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/admin');
            }}
            className="hidden rounded-lg border border-[#C8A24A]/45 bg-[#C8A24A]/12 px-4 py-2 text-xs font-semibold text-[#F0D998] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#C8A24A] hover:text-[#061126] whitespace-nowrap shrink-0 md:inline-flex"
          >
            Admin Portal
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-200 transition-colors hover:bg-white/5 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen ? (
        <div className="border-t border-white/10 bg-[#061126] px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = route.page === item.page;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink(item.path);
                  }}
                  className={`flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#C8A24A]/15 text-[#DFC072]'
                      : 'text-slate-200 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <div className="mt-2 border-t border-white/10 pt-3">
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  handleLink('/admin');
                }}
                className="flex min-h-[44px] items-center justify-center rounded-lg bg-[#C8A24A] px-4 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072]"
              >
                Admin Portal
              </a>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
