import { LogOut, Trophy, User as UserIcon } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { PlayerStats } from '../game/types';
import { GemDiamond } from './BlockTile';

interface AccountViewProps {
  user: User | null;
  stats: PlayerStats;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onSignOut: () => void;
  onViewLeaderboard: () => void;
  onStartPlay: () => void;
}

export function AccountView({
  user,
  stats,
  onOpenAuth,
  onSignOut,
  onViewLeaderboard,
  onStartPlay,
}: AccountViewProps) {
  return (
    <section className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8 border-b border-[#223157]">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-full bg-[#1a2647] border border-[#2f4273] flex items-center justify-center text-2xl font-bold text-slate-100 shrink-0 overflow-hidden">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Player'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : user ? (
              (user.displayName || user.email || 'P').slice(0, 1).toUpperCase()
            ) : (
              <UserIcon className="w-7 h-7 text-slate-400" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50 truncate">
              {user ? user.displayName || 'Player' : 'Guest Player'}
            </h2>
            <p className="mt-1 text-sm text-slate-400 truncate">
              {user
                ? user.email || 'Signed in with Riyad Studio'
                : 'Sign in to save your scores and appear on the global leaderboard.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-2 rounded-lg bg-[#16213d] hover:bg-[#1e2d52] border border-[#2a3b68] px-4 py-2 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="rounded-lg bg-amber-400 hover:bg-amber-300 px-5 py-2.5 text-sm font-semibold text-[#0c1324] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="rounded-lg bg-[#16213d] hover:bg-[#1e2d52] border border-[#2a3b68] px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Create Account
              </button>
            </>
          )}
        </div>
      </div>

      {/* Career stats row separated cleanly by vertical hairline dividers */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-6 pb-8 border-b border-[#223157]">
        <div>
          <div className="text-xs font-medium text-slate-400">Best Score</div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-semibold text-amber-300">
            {stats.bestScore.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-400">Total Gems</div>
          <div className="mt-2 flex items-center gap-2 font-mono tabular-nums text-3xl font-semibold text-slate-100">
            <GemDiamond type="emerald" className="w-6 h-6 shrink-0" />
            <span>{stats.totalGems.toLocaleString()}</span>
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-400">Games Played</div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-semibold text-slate-100">
            {stats.gamesPlayed.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-400">Highest Stage</div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-semibold text-slate-100">
            {stats.highestStage}
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={onStartPlay}
          className="rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c1324] font-semibold text-sm px-6 py-3 transition-colors cursor-pointer whitespace-nowrap"
        >
          Play Puzzle
        </button>
        <button
          type="button"
          onClick={onViewLeaderboard}
          className="flex items-center gap-2 rounded-xl bg-[#16213d] hover:bg-[#1e2d52] border border-[#2a3b68] text-slate-200 font-medium text-sm px-5 py-3 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Trophy className="w-4 h-4 text-amber-400" />
          <span>View Leaderboard</span>
        </button>
      </div>
    </section>
  );
}
