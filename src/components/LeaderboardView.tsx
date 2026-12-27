import { RefreshCw, Trophy, UserCheck } from 'lucide-react';
import type { LeaderboardEntry } from '../game/types';
import { GemDiamond } from './BlockTile';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  source: 'cloud' | 'local';
  loading: boolean;
  currentUserId?: string;
  onRefresh: () => void;
  onOpenAuth: () => void;
  onStartPlay: () => void;
}

export function LeaderboardView({
  entries,
  source,
  loading,
  currentUserId,
  onRefresh,
  onOpenAuth,
  onStartPlay,
}: LeaderboardViewProps) {
  return (
    <section className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#223157]">
        <div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-50">
            Leaderboard
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            {source === 'cloud'
              ? 'Top scores synced across players on Riyad Studio.'
              : 'Showing your browser rankings. Sign in with Firebase cloud rules enabled to share globally.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg bg-[#16213d] hover:bg-[#1e2d52] border border-[#2a3b68] px-4 py-2 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {!currentUserId && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-2 rounded-lg bg-amber-400 hover:bg-amber-300 px-4 py-2 text-sm font-semibold text-[#0c1324] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-4 h-4" />
              <span>Sign In to Rank</span>
            </button>
          )}
        </div>
      </div>

      {loading && entries.length === 0 ? (
        <div className="py-16 text-center text-sm text-slate-400">
          Loading player rankings...
        </div>
      ) : entries.length === 0 ? (
        <div className="py-16 text-center">
          <Trophy className="w-10 h-10 text-amber-400/70 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-100">No scores recorded yet</h3>
          <p className="mt-2 text-sm text-slate-400 max-w-sm mx-auto">
            Finish a game to lock in the first high score on the board.
          </p>
          <button
            type="button"
            onClick={onStartPlay}
            className="mt-6 rounded-xl bg-amber-400 hover:bg-amber-300 px-6 py-2.5 text-sm font-semibold text-[#0c1324] transition-colors cursor-pointer"
          >
            Start Playing
          </button>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#223157] text-xs font-medium text-slate-400">
                <th className="py-3 pr-4 w-16">Rank</th>
                <th className="py-3 px-4">Player</th>
                <th className="py-3 px-4 hidden sm:table-cell">Mode</th>
                <th className="py-3 px-4 text-right">Gems</th>
                <th className="py-3 pl-4 text-right">Best Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a2645]">
              {entries.map((entry, idx) => {
                const isMe = currentUserId && entry.id === currentUserId;
                const rank = idx + 1;
                return (
                  <tr
                    key={`${entry.id}-${idx}`}
                    className={
                      isMe
                        ? 'bg-amber-400/10'
                        : 'hover:bg-[#131d36]/80 transition-colors'
                    }
                  >
                    <td
                      className={`py-4 pr-4 font-mono tabular-nums text-sm font-semibold ${
                        rank === 1
                          ? 'text-amber-300'
                          : rank === 2
                            ? 'text-slate-200'
                            : rank === 3
                              ? 'text-orange-300'
                              : 'text-slate-400'
                      }`}
                    >
                      #{rank}
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#1d2b4f] border border-[#2f4273] flex items-center justify-center text-xs font-bold text-slate-200 shrink-0 overflow-hidden">
                          {entry.photoURL ? (
                            <img
                              src={entry.photoURL}
                              alt={entry.displayName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            entry.displayName.slice(0, 1).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-100 truncate">
                            {entry.displayName}
                            {isMe && (
                              <span className="ml-2 text-xs font-medium text-amber-300">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 sm:hidden">
                            {entry.mode === 'gem-hunt' ? 'Gem Hunt' : 'Classic'} · Stage{' '}
                            {entry.stage}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4 hidden sm:table-cell text-sm text-slate-400">
                      {entry.mode === 'gem-hunt' ? 'Gem Hunt' : 'Classic'} · Stage {entry.stage}
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums text-sm text-slate-200">
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <GemDiamond type="emerald" className="w-4 h-4 shrink-0" />
                        <span>{entry.totalGems.toLocaleString()}</span>
                      </span>
                    </td>
                    <td className="py-4 pl-4 text-right font-mono tabular-nums text-base font-semibold text-amber-300">
                      {entry.bestScore.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
