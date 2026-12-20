import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Calculator,
  CalendarCog,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  checkUserIsAdmin,
  signInAdminWithGoogle,
  signOutAdmin,
} from '../lib/firebase';
import {
  DEFAULT_COMPETITION_RULES,
  fetchAdminMembers,
  fetchAllCompetitions,
  fetchAllHallOfFameAdmin,
  fetchAllSubmissions,
  fetchAllWinnersAdmin,
  fetchAuditLogs,
  saveCompetition,
} from '../lib/repository';
import {
  DEFAULT_ANNOUNCEMENT_ISO,
  DEFAULT_DEADLINE_ISO,
  type AdminMember,
  type AdminSection,
  type AuditLog,
  type Competition,
  type HallOfFameEntry,
  type ScoreBreakdown,
  type Submission,
  type WinnerAnnouncement,
} from '../types/aotm';
import { BrandMark } from '../components/ui/BrandMark';
import { useToast } from '../components/ui/ToastProvider';
import { AdminOverview } from '../components/admin/AdminOverview';
import { AdminSubmissions, type SubmissionQueueFilter } from '../components/admin/AdminSubmissions';
import { AdminFinancialAnalysis } from '../components/admin/AdminFinancialAnalysis';
import { AdminRankingScoring } from '../components/admin/AdminRankingScoring';
import { AdminCompetitionSettings } from '../components/admin/AdminCompetitionSettings';
import { AdminWinnerManagement } from '../components/admin/AdminWinnerManagement';
import { AdminHallOfFame } from '../components/admin/AdminHallOfFame';
import { AdminSettingsPanel } from '../components/admin/AdminSettingsPanel';

interface AdminPageProps {
  user: User | null;
  authReady: boolean;
  onNavigate: (path: string) => void;
  onCompetitionChanged: () => Promise<void>;
}

const SIDEBAR_ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'submissions', label: 'Airline Submissions', icon: FileSpreadsheet },
  { id: 'analysis', label: 'Financial Analysis', icon: BarChart3 },
  { id: 'scoring', label: 'Ranking & Scoring', icon: Calculator },
  { id: 'settings', label: 'Competition Settings', icon: CalendarCog },
  { id: 'winners', label: 'Winner Management', icon: Trophy },
  { id: 'hall-of-fame', label: 'Hall of Fame', icon: Award },
  { id: 'admin-settings', label: 'Admin Settings', icon: ShieldCheck },
];

export function AdminPage({
  user,
  authReady,
  onNavigate,
  onCompetitionChanged,
}: AdminPageProps) {
  const { showToast } = useToast();
  const [roleChecking, setRoleChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPrimaryAdmin, setIsPrimaryAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<{ code: string; message: string } | null>(null);

  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [creatingDefault, setCreatingDefault] = useState(false);

  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [winners, setWinners] = useState<WinnerAnnouncement[]>([]);
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>([]);
  const [adminMembers, setAdminMembers] = useState<AdminMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [winnerPrefill, setWinnerPrefill] = useState<{
    topThree: ScoreBreakdown[];
    competition: Competition;
  } | null>(null);
  const [queueIntent, setQueueIntent] = useState<{
    filter: SubmissionQueueFilter;
    inspectId?: string;
  } | null>(null);

  useEffect(() => {
    if (!authReady) return;
    let active = true;
    setRoleChecking(true);
    checkUserIsAdmin(user)
      .then((res) => {
        if (!active) return;
        setIsAdmin(res.isAdmin);
        setIsPrimaryAdmin(res.isPrimary);
      })
      .finally(() => {
        if (active) setRoleChecking(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [comps, subs, winList, hofList, admins, logs] = await Promise.all([
        fetchAllCompetitions(),
        fetchAllSubmissions(),
        fetchAllWinnersAdmin(),
        fetchAllHallOfFameAdmin(),
        fetchAdminMembers(),
        fetchAuditLogs(),
      ]);
      setCompetitions(comps);
      setSubmissions(subs);
      setWinners(winList);
      setHallOfFame(hofList);
      setAdminMembers(admins);
      setAuditLogs(logs);
      await onCompetitionChanged();
    } catch (err) {
      showToast(
        'Could not load admin data',
        'error',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setLoadingData(false);
    }
  }, [onCompetitionChanged, showToast]);

  useEffect(() => {
    if (isAdmin && !roleChecking) {
      void loadAllAdminData();
    }
  }, [isAdmin, roleChecking, loadAllAdminData]);

  const activeCompetition = competitions.find((c) => c.isCurrent) ?? competitions[0] ?? null;

  const handleLogin = async () => {
    setSigningIn(true);
    setLoginError(null);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const message = err instanceof Error ? err.message : 'Popup closed or blocked.';
      setLoginError({ code, message });
      showToast(
        code === 'auth/unauthorized-domain' ? 'Domain not authorized in Firebase' : 'Sign-in failed',
        'error',
        code === 'auth/unauthorized-domain'
          ? `Add "${window.location.hostname}" to Firebase Auth Authorized Domains.`
          : message,
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await signOutAdmin();
    setIsAdmin(false);
    setIsPrimaryAdmin(false);
    showToast('Signed out', 'info');
    onNavigate('/');
  };

  const handleQuickCreateDefault = async () => {
    setCreatingDefault(true);
    try {
      const now = new Date();
      const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(now);
      const deadline = new Date(DEFAULT_DEADLINE_ISO);
      const announcement = new Date(DEFAULT_ANNOUNCEMENT_ISO);
      await saveCompetition(
        {
          name: label,
          periodKey: ym,
          status: 'OPEN',
          isCurrent: true,
          openAt: new Date(now.getTime() - 60_000),
          deadlineAt: deadline.getTime() > now.getTime() ? deadline : new Date(now.getTime() + 7 * 86400000),
          announcementAt: announcement.getTime() > now.getTime() ? announcement : new Date(now.getTime() + 9 * 86400000),
          currency: 'UNIT',
          description: 'Official monthly airline excellence competition hosted by Nusantara Alliance.',
          rules: DEFAULT_COMPETITION_RULES,
          weightOperatingProfit: 30,
          weightRevenue: 20,
          weightCostEfficiency: 20,
          weightCodeshareProfit: 15,
          weightFinancialPerformance: 15,
          winnersPublished: false,
          showScoreOnAnnouncement: false,
        },
        competitions,
      );
      showToast('Competition opened', 'success', `${label} is now live for submissions.`);
      await loadAllAdminData();
    } catch (err) {
      showToast('Could not open period', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setCreatingDefault(false);
    }
  };

  const handlePromoteTopThree = (topThree: ScoreBreakdown[], comp: Competition) => {
    setWinnerPrefill({ topThree, competition: comp });
    setSection('winners');
    showToast('Top 3 loaded into Winner Management', 'info');
  };

  const handleOpenSubmissionsQueue = (filter: SubmissionQueueFilter, inspectId?: string) => {
    setQueueIntent({ filter, inspectId });
    setSection('submissions');
  };

  const pendingCount = activeCompetition
    ? submissions.filter((s) => s.competitionId === activeCompetition.id && s.status === 'PENDING').length
    : submissions.filter((s) => s.status === 'PENDING').length;

  // Loading state
  if (!authReady || roleChecking) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center px-4">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#C8A24A] border-t-transparent" />
          <p className="mt-4 text-sm text-slate-300">Verifying administrator clearance...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated Login Gate
  if (!user) {
    return (
      <div className="mx-auto flex min-h-[78vh] max-w-md flex-col justify-center px-4 py-12">
        <div className="glass-panel rounded-2xl p-8 text-center">
          <div className="mx-auto flex justify-center">
            <BrandMark size="lg" />
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold text-white">
            Administrator Sign In
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Authorized AOTM administrators sign in with their verified Google account to
            manage submissions, financial analysis, scoring, and winner announcements.
          </p>

          <button
            type="button"
            disabled={signingIn}
            onClick={handleLogin}
            className="mt-7 inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#C8A24A] px-6 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {signingIn ? 'Opening Sign In...' : 'Sign In with Google'}
          </button>

          {loginError ? (
            <div className="mt-5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-left text-xs leading-relaxed text-amber-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0 flex-1 space-y-2">
                  {loginError.code === 'auth/unauthorized-domain' ? (
                    <>
                      <p className="font-semibold text-amber-200">
                        Domain Not Yet Authorized in Firebase
                      </p>
                      <p className="text-slate-300">
                        Firebase blocks Google Sign-In on external hosts until you allowlist this
                        domain in Firebase Console:
                      </p>
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#040B1A] px-3 py-2">
                        <code className="truncate font-mono-tabular text-[11px] text-[#DFC072]">
                          {window.location.hostname}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(window.location.hostname);
                            showToast('Domain copied', 'info', window.location.hostname);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20"
                        >
                          <Copy className="h-3 w-3" />
                          Copy
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Open <strong>Authentication → Settings → Authorized domains → Add domain</strong>,
                        paste the domain above, then try signing in again.
                      </p>
                      <a
                        href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#DFC072] underline-offset-4 hover:underline"
                      >
                        Open Firebase Auth Settings
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-amber-200">Sign-In Notice</p>
                      <p className="break-words text-slate-300">{loginError.message}</p>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="mt-4 text-xs text-slate-400 transition-colors hover:text-white"
          >
            Return to Public Portal
          </button>
        </div>
      </div>
    );
  }

  // Authenticated but NOT authorized admin
  if (!isAdmin) {
    return (
      <div className="mx-auto flex min-h-[78vh] max-w-lg flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-rose-500/35 bg-[#1C0E18]/80 p-8 text-center">
          <ShieldAlert className="mx-auto h-11 w-11 text-rose-400" />
          <h1 className="mt-4 font-display text-3xl font-bold text-white">
            Access Restricted
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
            Your signed-in account does not have administrator clearance to access private
            submissions or management controls.
          </p>
          <div className="mt-5 rounded-xl bg-[#040B1A]/75 p-4 text-left text-xs text-slate-300">
            <p>Email: <strong className="text-white">{user.email}</strong></p>
            <p className="mt-1 break-all font-mono-tabular text-slate-400">UID: {user.uid}</p>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[42px] rounded-xl bg-white/10 px-5 text-sm font-medium text-white hover:bg-white/20"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[42px] rounded-xl bg-[#C8A24A] px-5 text-sm font-semibold text-[#061126] hover:bg-[#DFC072]"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const selectSection = (next: AdminSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#050E20]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#040B1A] lg:flex">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <BrandMark size="sm" />
          <div className="min-w-0">
            <p className="font-display text-xl font-bold leading-none text-white">AOTM</p>
            <p className="mt-0.5 truncate text-[11px] text-[#DFC072]">Admin Console</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl px-3.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#C8A24A]/18 text-[#F0D998]'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'submissions' && pendingCount > 0 ? (
                  <span className="font-mono-tabular text-[11px] font-bold text-amber-300 shrink-0">
                    {pendingCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex min-h-[38px] w-full items-center justify-center rounded-xl border border-white/10 text-xs text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
          >
            View Public Site
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/15"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Admin Top Header */}
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b border-white/10 bg-[#061126]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 text-slate-200 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-slate-400">
                Admin Dashboard <span className="mx-1">/</span>{' '}
                <span className="font-semibold text-white">
                  {SIDEBAR_ITEMS.find((i) => i.id === section)?.label}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={loadingData}
              onClick={() => void loadAllAdminData()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <span className="hidden truncate text-xs text-slate-400 md:inline md:max-w-[200px]">
              {user.email}
            </span>
          </div>
        </header>

        {/* Mobile Admin Drawer */}
        {mobileMenuOpen ? (
          <div className="fixed inset-0 z-[75] flex lg:hidden">
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#040B1A] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <BrandMark size="sm" />
                  <span className="font-display text-lg font-bold text-white">AOTM Admin</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close admin menu"
                  className="rounded-lg p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto p-3">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectSection(item.id)}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-medium ${
                        active
                          ? 'bg-[#C8A24A]/18 text-[#F0D998]'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
              <div className="border-t border-white/10 p-3 space-y-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="flex min-h-[42px] w-full items-center justify-center rounded-xl border border-white/15 text-xs font-medium text-slate-200"
                >
                  View Public Site
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 text-xs font-semibold text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            </aside>
          </div>
        ) : null}

        {/* Active View Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {section === 'overview' ? (
            <AdminOverview
              competition={activeCompetition}
              submissions={submissions}
              onNavigateSection={setSection}
              onQuickCreateDefault={handleQuickCreateDefault}
              creatingDefault={creatingDefault}
              onRefresh={loadAllAdminData}
              onOpenSubmissionsQueue={handleOpenSubmissionsQueue}
              onPromoteTopThree={handlePromoteTopThree}
            />
          ) : section === 'submissions' ? (
            <AdminSubmissions
              competition={activeCompetition}
              competitions={competitions}
              submissions={submissions}
              onRefresh={loadAllAdminData}
              queueIntent={queueIntent}
              onClearQueueIntent={() => setQueueIntent(null)}
            />
          ) : section === 'analysis' ? (
            <AdminFinancialAnalysis
              competition={activeCompetition}
              competitions={competitions}
              submissions={submissions}
            />
          ) : section === 'scoring' ? (
            <AdminRankingScoring
              competition={activeCompetition}
              competitions={competitions}
              submissions={submissions}
              onRefresh={loadAllAdminData}
              onPromoteTopThree={handlePromoteTopThree}
            />
          ) : section === 'settings' ? (
            <AdminCompetitionSettings
              competitions={competitions}
              activeCompetition={activeCompetition}
              onRefresh={loadAllAdminData}
            />
          ) : section === 'winners' ? (
            <AdminWinnerManagement
              competitions={competitions}
              winners={winners}
              prefill={winnerPrefill}
              onClearPrefill={() => setWinnerPrefill(null)}
              onRefresh={loadAllAdminData}
            />
          ) : section === 'hall-of-fame' ? (
            <AdminHallOfFame
              entries={hallOfFame}
              onRefresh={loadAllAdminData}
            />
          ) : (
            <AdminSettingsPanel
              currentEmail={user.email ?? ''}
              currentUid={user.uid}
              isPrimaryAdmin={isPrimaryAdmin}
              adminMembers={adminMembers}
              auditLogs={auditLogs}
              competitions={competitions}
              activeCompetition={activeCompetition}
              submissions={submissions}
              winners={winners}
              hallOfFame={hallOfFame}
              onRefresh={loadAllAdminData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
