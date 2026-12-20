/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, testFirestoreConnection } from './lib/firebase';
import { fetchCurrentCompetition } from './lib/repository';
import type { AppRoute, Competition } from './types/aotm';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastProvider } from './components/ui/ToastProvider';
import { SiteHeader } from './components/layout/SiteHeader';
import { SiteFooter } from './components/layout/SiteFooter';
import { ScrollProgressBar } from './components/ui/ScrollProgressBar';
import { HomePage } from './pages/HomePage';
import { SubmitPage } from './pages/SubmitPage';
import { WinnersPage } from './pages/WinnersPage';
import { HallOfFamePage } from './pages/HallOfFamePage';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { NotFoundPage } from './pages/NotFoundPage';

function parseRoute(pathname: string, hash = ''): AppRoute {
  const hashPath = hash.startsWith('#/') ? hash.slice(1) : '';
  const target = hashPath || pathname;
  const clean = target.replace(/\/+$/, '') || '/';
  if (clean === '/') return { page: 'home' };
  if (clean === '/submit') return { page: 'submit' };
  if (clean === '/winners') return { page: 'winners' };
  if (clean === '/hall-of-fame') return { page: 'hall-of-fame' };
  if (clean === '/about') return { page: 'about' };
  if (clean === '/admin') return { page: 'admin' };
  return { page: 'not-found' };
}

function AppShell() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname, window.location.hash),
  );
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [competition, setCompetition] = useState<Competition | null>(null);
  const [loadingComp, setLoadingComp] = useState(true);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path || window.location.hash) {
      window.history.pushState({}, '', path);
    }
    setRoute(parseRoute(path));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname, window.location.hash));
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshCurrentCompetition = useCallback(async () => {
    try {
      const comp = await fetchCurrentCompetition();
      setCompetition(comp);
    } catch (err) {
      console.error('Failed to fetch current competition:', err);
    } finally {
      setLoadingComp(false);
    }
  }, []);

  useEffect(() => {
    void refreshCurrentCompetition();
  }, [refreshCurrentCompetition]);

  if (route.page === 'admin') {
    return (
      <AdminPage
        user={user}
        authReady={authReady}
        onNavigate={navigate}
        onCompetitionChanged={refreshCurrentCompetition}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#061126] text-slate-100">
      <ScrollProgressBar />
      <SiteHeader route={route} onNavigate={navigate} />
      <main className="flex-1">
        <div key={route.page} className="animate-page-enter">
          {route.page === 'home' ? (
            <HomePage competition={competition} loading={loadingComp} onNavigate={navigate} />
          ) : route.page === 'submit' ? (
            <SubmitPage competition={competition} loading={loadingComp} onNavigate={navigate} />
          ) : route.page === 'winners' ? (
            <WinnersPage competition={competition} onNavigate={navigate} />
          ) : route.page === 'hall-of-fame' ? (
            <HallOfFamePage onNavigate={navigate} />
          ) : route.page === 'about' ? (
            <AboutPage competition={competition} onNavigate={navigate} />
          ) : (
            <NotFoundPage onNavigate={navigate} />
          )}
        </div>
      </main>
      <SiteFooter onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </ErrorBoundary>
  );
}
