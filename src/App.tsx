import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  fetchLeaderboard,
  fetchUserStats,
  loadLocalStats,
  logOutUser,
  recordGameResult,
  subscribeToAuth,
} from './lib/firebase';
import type { ActiveView, GameMode, LeaderboardEntry, PlayerStats } from './game/types';
import { PuzzleGame } from './components/PuzzleGame';
import { LeaderboardView } from './components/LeaderboardView';
import { RulesView } from './components/RulesView';
import { AccountView } from './components/AccountView';
import { AuthModal } from './components/AuthModal';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('play');
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<PlayerStats>(() => loadLocalStats());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbSource, setLbSource] = useState<'cloud' | 'local'>('local');
  const [lbLoading, setLbLoading] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signin');
  const [notice, setNotice] = useState<string | null>(null);

  const loadRankings = useCallback(async () => {
    setLbLoading(true);
    const result = await fetchLeaderboard(15);
    setLeaderboard(result.entries);
    setLbSource(result.source);
    setLbLoading(false);
  }, []);

  useEffect(() => {
    loadRankings();
  }, [loadRankings]);

  useEffect(() => {
    const unsubscribe = subscribeToAuth(async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const merged = await fetchUserStats(firebaseUser.uid);
        setStats(merged);
        loadRankings();
      } else {
        setStats(loadLocalStats());
      }
    });
    return () => unsubscribe();
  }, [loadRankings]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const openAuth = useCallback((mode: 'signin' | 'signup' = 'signin') => {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleGameEnd = useCallback(
    async (result: { score: number; gems: number; mode: GameMode; stage: number }) => {
      const { stats: updated, syncedToCloud } = await recordGameResult(user, result);
      setStats(updated);
      await loadRankings();
      if (user && syncedToCloud) {
        setNotice('Score saved to your Riyad Studio account.');
      }
    },
    [loadRankings, user]
  );

  const handleSignOut = useCallback(async () => {
    await logOutUser();
    setNotice('Signed out. Your scores remain saved on your account.');
  }, []);

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'play', label: 'Play' },
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'rules', label: 'How to Play' },
    { id: 'account', label: 'Account' },
  ];

  const headerActionLabel = user
    ? (user.displayName || user.email?.split('@')[0] || 'Account').slice(0, 14)
    : 'Sign In';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0b1222]/90 backdrop-blur-md border-b border-[#1d2a4d]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('play')}
            className="font-display text-xl font-bold tracking-tight text-slate-50 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            GemGrid
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-slate-50 border-amber-400'
                      : 'text-slate-400 border-transparent hover:text-slate-100 hover:border-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => (user ? setActiveView('account') : openAuth('signin'))}
              className="rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0c1324] text-sm font-semibold px-4 py-2 transition-colors whitespace-nowrap shrink-0 truncate max-w-[140px] cursor-pointer"
            >
              {headerActionLabel}
            </button>
          </div>
        </div>

        {/* Compact mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#182342] px-4 flex items-center justify-between overflow-x-auto"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-2.5 px-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-amber-300 border-amber-400'
                    : 'text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Brief non-intrusive toast confirmation */}
      {notice && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-xl bg-[#1a284b] border border-[#344a80] px-4 py-2.5 text-sm text-slate-100 shadow-xl whitespace-nowrap">
          {notice}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        <div className={activeView === 'play' ? 'block' : 'hidden'}>
          <PuzzleGame
            user={user}
            stats={stats}
            leaderboardPreview={leaderboard}
            onGameEnd={handleGameEnd}
            onOpenAuth={() => openAuth('signin')}
            onOpenLeaderboard={() => setActiveView('leaderboard')}
            onOpenRules={() => setActiveView('rules')}
          />
        </div>

        {activeView === 'leaderboard' && (
          <LeaderboardView
            entries={leaderboard}
            source={lbSource}
            loading={lbLoading}
            currentUserId={user?.uid}
            onRefresh={loadRankings}
            onOpenAuth={() => openAuth('signin')}
            onStartPlay={() => setActiveView('play')}
          />
        )}

        {activeView === 'rules' && <RulesView onStartPlay={() => setActiveView('play')} />}

        {activeView === 'account' && (
          <AccountView
            user={user}
            stats={stats}
            onOpenAuth={openAuth}
            onSignOut={handleSignOut}
            onViewLeaderboard={() => setActiveView('leaderboard')}
            onStartPlay={() => setActiveView('play')}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#182342] py-6 px-5 sm:px-8 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>GemGrid · Riyad Studio</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveView('rules')}
              className="hover:text-slate-300 transition-colors cursor-pointer"
            >
              How to Play
            </button>
            <button
              type="button"
              onClick={() => setActiveView('leaderboard')}
              className="hover:text-slate-300 transition-colors cursor-pointer"
            >
              Leaderboard
            </button>
            <button
              type="button"
              onClick={() => (user ? setActiveView('account') : openAuth('signin'))}
              className="hover:text-slate-300 transition-colors cursor-pointer"
            >
              {user ? 'Account' : 'Sign In'}
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => setNotice('Signed in. Your scores will sync automatically.')}
      />
    </div>
  );
}
