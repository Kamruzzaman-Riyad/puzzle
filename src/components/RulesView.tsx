import { BlockTile } from './BlockTile';
import type { BlockColor, GemType } from '../game/types';

interface RulesViewProps {
  onStartPlay: () => void;
}

const MINI_EXAMPLE: Array<{ color: BlockColor; gem?: GemType } | null> = [
  { color: 'blue' },
  { color: 'blue' },
  { color: 'yellow' },
  { color: 'yellow' },
  { color: 'sand', gem: 'emerald' },
  { color: 'green' },
  { color: 'orange' },
  { color: 'sand', gem: 'ruby' },
];

export function RulesView({ onStartPlay }: RulesViewProps) {
  return (
    <section className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="pb-6 border-b border-[#223157]">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-50">
          How to Play
        </h2>
        <p className="mt-2 text-base text-slate-400 max-w-2xl">
          Simple to learn in ten seconds, endlessly rewarding when you chase multi-line streaks
          and collect inlaid gems.
        </p>
      </div>

      {/* Live visual sample row built from actual game tiles */}
      <div className="mt-8 rounded-2xl bg-[#131d36] p-5 sm:p-6 border border-[#233259]">
        <div className="text-sm font-medium text-slate-300 mb-4">
          Complete a full row or column of 8 blocks to clear it
        </div>
        <div className="grid grid-cols-8 gap-1.5 max-w-md">
          {MINI_EXAMPLE.map((tile, idx) => (
            <div key={idx} className="aspect-square">
              {tile && <BlockTile color={tile.color} gem={tile.gem} />}
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-400">
          Clearing a row or column with diamond tiles collects the gems for +50 bonus points each.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
        <div className="pt-5 border-t border-[#223157]">
          <h3 className="text-lg font-semibold text-slate-100">01. Place Three Pieces</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Drag any piece from the tray directly onto the 8×8 board, or tap a piece and click a
            target cell. New batches appear as soon as all three are placed.
          </p>
        </div>

        <div className="pt-5 border-t border-[#223157]">
          <h3 className="text-lg font-semibold text-slate-100">02. Chain Combo Streaks</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Clear two or more lines in a single move for multiplied points. Clearing at least one
            line on consecutive turns builds a streak multiplier.
          </p>
        </div>

        <div className="pt-5 border-t border-[#223157]">
          <h3 className="text-lg font-semibold text-slate-100">03. Classic & Gem Hunt</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Classic mode runs endlessly for your highest score. Gem Hunt sets a diamond target per
            stage and rewards a clean board bonus each time you advance.
          </p>
        </div>

        <div className="pt-5 border-t border-[#223157]">
          <h3 className="text-lg font-semibold text-slate-100">04. Keyboard Shortcuts</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Press <span className="font-mono text-slate-200">1</span>,{' '}
            <span className="font-mono text-slate-200">2</span>, or{' '}
            <span className="font-mono text-slate-200">3</span> to select a tray piece,{' '}
            <span className="font-mono text-slate-200">H</span> for a hint,{' '}
            <span className="font-mono text-slate-200">P</span> to pause, and{' '}
            <span className="font-mono text-slate-200">M</span> to toggle sound.
          </p>
        </div>
      </div>

      <div className="mt-12">
        <button
          type="button"
          onClick={onStartPlay}
          className="rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c1324] font-semibold text-sm px-6 py-3 transition-colors cursor-pointer whitespace-nowrap"
        >
          Play Now
        </button>
      </div>
    </section>
  );
}
