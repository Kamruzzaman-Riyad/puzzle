import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  ArrowRight,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BOARD_SIZE,
  BLOCK_PALETTE,
  applyPiecePlacement,
  canPlacePiece,
  clearCellsFromBoard,
  computePlacementScore,
  countGemsOnBoard,
  createSeededBoard,
  findBestHint,
  generateTray,
  getPreviewClearedLines,
  getStageGemTarget,
  hasAnyValidMove,
} from '../game/engine';
import { sound } from '../game/sound';
import type {
  BlockPiece,
  BoardGrid,
  FloatingText,
  GameMode,
  GameState,
  HintMove,
  LeaderboardEntry,
  Particle,
  PlayerStats,
} from '../game/types';
import { BlockTile, GemDiamond } from './BlockTile';

interface PuzzleGameProps {
  user: User | null;
  stats: PlayerStats;
  leaderboardPreview: LeaderboardEntry[];
  onGameEnd: (result: { score: number; gems: number; mode: GameMode; stage: number }) => void;
  onOpenAuth: () => void;
  onOpenLeaderboard: () => void;
  onOpenRules: () => void;
}

interface DragState {
  trayIndex: number;
  piece: BlockPiece;
  clientX: number;
  clientY: number;
  pointerType: string;
}

const INITIAL_HINTS = 3;

export function PuzzleGame({
  user,
  stats,
  leaderboardPreview,
  onGameEnd,
  onOpenAuth,
  onOpenLeaderboard,
  onOpenRules,
}: PuzzleGameProps) {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('classic');
  const [stage, setStage] = useState(1);
  const [board, setBoard] = useState<BoardGrid>(() => createSeededBoard('classic', 1));
  const [tray, setTray] = useState<(BlockPiece | null)[]>(() =>
    generateTray(createSeededBoard('classic', 1), 'classic', false)
  );
  const [score, setScore] = useState(0);
  const [gemsCollected, setGemsCollected] = useState(0);
  const [stageGemsCollected, setStageGemsCollected] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(INITIAL_HINTS);
  const [hintMove, setHintMove] = useState<HintMove | null>(null);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [isNewBest, setIsNewBest] = useState(false);

  // Selection & pointer drag states
  const [selectedTrayIndex, setSelectedTrayIndex] = useState<number | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hoverCell, setHoverCell] = useState<{ row: number; col: number } | null>(null);

  // Visual juice states
  const [clearingKeys, setClearingKeys] = useState<Set<string>>(new Set());
  const [recentPlacedKeys, setRecentPlacedKeys] = useState<Set<string>>(new Set());
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [isAnimatingClear, setIsAnimatingClear] = useState(false);
  const [boardWidth, setBoardWidth] = useState(420);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const recordedGameRef = useRef(false);

  const stageGemTarget = useMemo(() => getStageGemTarget(stage), [stage]);

  // Measure rendered board width for proportional drag preview
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const updateSize = () => setBoardWidth(el.getBoundingClientRect().width || 420);
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [gameState]);

  const clearTimers = useCallback(() => {
    if (clearTimerRef.current) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    if (popTimerRef.current) {
      window.clearTimeout(popTimerRef.current);
      popTimerRef.current = null;
    }
    if (hintTimerRef.current) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const startGame = useCallback(
    (selectedMode: GameMode, nextStage = 1, carryScore = 0, carryGems = 0) => {
      clearTimers();
      const freshBoard = createSeededBoard(selectedMode, nextStage);
      const freshTray = generateTray(
        freshBoard,
        selectedMode,
        selectedMode === 'gem-hunt' && countGemsOnBoard(freshBoard) < 2
      );
      setMode(selectedMode);
      setStage(nextStage);
      setBoard(freshBoard);
      setTray(freshTray);
      setScore(carryScore);
      setGemsCollected(carryGems);
      setStageGemsCollected(0);
      setStreak(0);
      setHintsLeft(INITIAL_HINTS);
      setHintMove(null);
      setSelectedTrayIndex(null);
      setDrag(null);
      setHoverCell(null);
      setClearingKeys(new Set());
      setRecentPlacedKeys(new Set());
      setFloatingTexts([]);
      setParticles([]);
      setIsAnimatingClear(false);
      setIsNewBest(false);
      recordedGameRef.current = false;
      setGameState('PLAYING');
    },
    [clearTimers]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
  }, []);

  const triggerHint = useCallback(() => {
    if (gameState !== 'PLAYING' || isAnimatingClear || hintsLeft <= 0) return;
    const best = findBestHint(board, tray);
    if (!best) return;
    sound.playHint();
    setHintsLeft((prev) => prev - 1);
    setHintMove(best);
    setSelectedTrayIndex(best.trayIndex);
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setHintMove(null), 2600);
  }, [board, gameState, hintsLeft, isAnimatingClear, tray]);

  const spawnFloatingText = useCallback(
    (xPct: number, yPct: number, label: string, sublabel: string | undefined, tone: FloatingText['tone']) => {
      const id = `ft_${Date.now()}_${Math.random()}`;
      setFloatingTexts((prev) => [...prev, { id, x: xPct, y: yPct, label, sublabel, tone }]);
      window.setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
      }, 920);
    },
    []
  );

  const spawnParticles = useCallback(
    (clearedCells: Array<{ r: number; c: number; color: BlockPiece['color']; gem?: string }>) => {
      const newParticles: Particle[] = [];
      const capped = clearedCells.slice(0, 20);
      for (const cell of capped) {
        const count = cell.gem ? 5 : 2;
        const baseColor = cell.gem ? '#ffe066' : BLOCK_PALETTE[cell.color].top;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 28 + Math.random() * 58;
          newParticles.push({
            id: `p_${Date.now()}_${Math.random()}`,
            x: ((cell.c + 0.5) / BOARD_SIZE) * 100,
            y: ((cell.r + 0.5) / BOARD_SIZE) * 100,
            dx: Math.cos(angle) * dist,
            dy: Math.sin(angle) * dist - 10,
            rot: (Math.random() - 0.5) * 260,
            size: cell.gem ? 7 : 5 + Math.random() * 4,
            color: i % 2 === 0 ? baseColor : BLOCK_PALETTE[cell.color].face,
            shape: cell.gem ? 'diamond' : 'square',
          });
        }
      }
      setParticles((prev) => [...prev, ...newParticles]);
      window.setTimeout(() => {
        const ids = new Set(newParticles.map((p) => p.id));
        setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
      }, 560);
    },
    []
  );

  const commitPlacement = useCallback(
    (trayIndex: number, startRow: number, startCol: number) => {
      const piece = tray[trayIndex];
      if (!piece || gameState !== 'PLAYING' || isAnimatingClear) return false;
      if (!canPlacePiece(board, piece, startRow, startCol)) {
        sound.playInvalid();
        return false;
      }

      sound.playPlace();
      setHintMove(null);
      setSelectedTrayIndex(null);
      setHoverCell(null);

      const { nextBoard, clearedRows, clearedCols, clearedCells, gemsCollected: gainedGems } =
        applyPiecePlacement(board, piece, startRow, startCol);

      const linesCleared = clearedRows.length + clearedCols.length;
      const nextStreak = linesCleared > 0 ? streak + 1 : 0;
      const gainedPoints = computePlacementScore(
        piece.cells.length,
        linesCleared,
        nextStreak,
        gainedGems
      );
      const nextScore = score + gainedPoints;
      const nextTotalGems = gemsCollected + gainedGems;
      const nextStageGems = stageGemsCollected + gainedGems;

      const placedSet = new Set(
        piece.cells.map((cell) => `${startRow + cell.r},${startCol + cell.c}`)
      );
      setRecentPlacedKeys(placedSet);
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
      popTimerRef.current = window.setTimeout(() => setRecentPlacedKeys(new Set()), 220);

      const nextTray = tray.slice();
      nextTray[trayIndex] = null;
      const needsRefill = nextTray.every((item) => item === null);

      setBoard(nextBoard);
      setScore(nextScore);
      setStreak(nextStreak);
      setGemsCollected(nextTotalGems);
      setStageGemsCollected(nextStageGems);
      if (nextScore > stats.bestScore && stats.bestScore >= 0) {
        setIsNewBest(nextScore > stats.bestScore);
      }

      const centerX = ((startCol + piece.cols / 2) / BOARD_SIZE) * 100;
      const centerY = ((startRow + piece.rows / 2) / BOARD_SIZE) * 100;

      const finishTurn = (settledBoard: BoardGrid) => {
        const finalTray = needsRefill
          ? generateTray(
              settledBoard,
              mode,
              mode === 'gem-hunt' && countGemsOnBoard(settledBoard) < 3
            )
          : nextTray;

        setBoard(settledBoard);
        setTray(finalTray);
        setIsAnimatingClear(false);
        setClearingKeys(new Set());

        // Check Gem Hunt stage completion
        if (mode === 'gem-hunt' && nextStageGems >= stageGemTarget) {
          const bonus = 200 * stage;
          setScore((prev) => prev + bonus);
          sound.playStageClear();
          setGameState('STAGE_CLEAR');
          return;
        }

        // Check Game Over
        if (!hasAnyValidMove(settledBoard, finalTray)) {
          sound.playGameOver();
          setGameState('GAME_OVER');
          if (!recordedGameRef.current) {
            recordedGameRef.current = true;
            onGameEnd({ score: nextScore, gems: nextTotalGems, mode, stage });
          }
        }
      };

      if (linesCleared > 0) {
        sound.playLineClear(linesCleared, nextStreak);
        if (gainedGems > 0) {
          sound.playGemCollect();
        }

        const subParts: string[] = [];
        if (linesCleared >= 2) subParts.push(`${linesCleared} Lines`);
        if (nextStreak >= 2) subParts.push(`Streak ×${nextStreak}`);
        if (gainedGems > 0) subParts.push(`+${gainedGems} Gem${gainedGems > 1 ? 's' : ''}`);

        spawnFloatingText(
          Math.min(Math.max(centerX, 18), 82),
          Math.min(Math.max(centerY, 16), 84),
          `+${gainedPoints}`,
          subParts.length > 0 ? subParts.join(' · ') : undefined,
          gainedGems > 0 ? 'emerald' : 'gold'
        );

        const clearSet = new Set(clearedCells.map((cell) => `${cell.r},${cell.c}`));
        setClearingKeys(clearSet);
        setIsAnimatingClear(true);
        spawnParticles(clearedCells);

        clearTimerRef.current = window.setTimeout(() => {
          const clearedBoard = clearCellsFromBoard(nextBoard, clearedCells);
          finishTurn(clearedBoard);
        }, 270);
      } else {
        spawnFloatingText(
          Math.min(Math.max(centerX, 16), 84),
          Math.min(Math.max(centerY, 16), 84),
          `+${gainedPoints}`,
          undefined,
          'blue'
        );
        finishTurn(nextBoard);
      }

      return true;
    },
    [
      board,
      gameState,
      gemsCollected,
      isAnimatingClear,
      mode,
      onGameEnd,
      score,
      spawnFloatingText,
      spawnParticles,
      stage,
      stageGemTarget,
      stageGemsCollected,
      stats.bestScore,
      streak,
      tray,
    ]
  );

  // Convert pointer screen coords to snapped board top-left cell for a given piece
  const getSnappedCell = useCallback(
    (clientX: number, clientY: number, piece: BlockPiece, pointerType: string) => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const pad = 10;
      const innerW = rect.width - pad * 2;
      const innerH = rect.height - pad * 2;
      const cellW = innerW / BOARD_SIZE;
      const cellH = innerH / BOARD_SIZE;

      // Lift piece slightly above touch contact so fingers don't cover placement
      const liftY = pointerType === 'touch' ? cellH * 2.15 : 0;
      const relX = clientX - rect.left - pad;
      const relY = clientY - liftY - rect.top - pad;

      const row = Math.round(relY / cellH - piece.rows / 2);
      const col = Math.round(relX / cellW - piece.cols / 2);

      if (
        row < -1 ||
        col < -1 ||
        row > BOARD_SIZE - piece.rows + 1 ||
        col > BOARD_SIZE - piece.cols + 1
      ) {
        return null;
      }

      const clampedRow = Math.max(0, Math.min(BOARD_SIZE - piece.rows, row));
      const clampedCol = Math.max(0, Math.min(BOARD_SIZE - piece.cols, col));
      return { row: clampedRow, col: clampedCol };
    },
    []
  );

  // Global pointer tracking while dragging a piece
  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      if (dragStartRef.current) {
        const dx = e.clientX - dragStartRef.current.x;
        const dy = e.clientY - dragStartRef.current.y;
        if (Math.hypot(dx, dy) > 6) {
          dragStartRef.current.moved = true;
        }
      }
      setDrag((prev) => (prev ? { ...prev, clientX: e.clientX, clientY: e.clientY } : null));
      const snapped = getSnappedCell(e.clientX, e.clientY, drag.piece, drag.pointerType);
      if (snapped && canPlacePiece(board, drag.piece, snapped.row, snapped.col)) {
        setHoverCell(snapped);
      } else {
        setHoverCell(null);
      }
    };

    const handleUp = (e: PointerEvent) => {
      const moved = dragStartRef.current?.moved ?? false;
      const snapped = getSnappedCell(e.clientX, e.clientY, drag.piece, drag.pointerType);

      if (moved && snapped && canPlacePiece(board, drag.piece, snapped.row, snapped.col)) {
        commitPlacement(drag.trayIndex, snapped.row, snapped.col);
      } else if (!moved) {
        // Click-to-select fallback
        setSelectedTrayIndex((prev) => (prev === drag.trayIndex ? null : drag.trayIndex));
      }
      setDrag(null);
      setHoverCell(null);
      dragStartRef.current = null;
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [board, commitPlacement, drag, getSnappedCell]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();

      if (key === 'm') {
        toggleMute();
        return;
      }
      if (gameState === 'PLAYING' && (key === 'p' || key === 'escape')) {
        setGameState('PAUSED');
        return;
      }
      if (gameState === 'PAUSED' && (key === 'p' || key === 'escape')) {
        setGameState('PLAYING');
        return;
      }
      if (gameState === 'PLAYING') {
        if (key === 'h') triggerHint();
        if (key === '1' && tray[0]) setSelectedTrayIndex(0);
        if (key === '2' && tray[1]) setSelectedTrayIndex(1);
        if (key === '3' && tray[2]) setSelectedTrayIndex(2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, toggleMute, tray, triggerHint]);

  const handleTrayPointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    trayIndex: number,
    piece: BlockPiece
  ) => {
    if (gameState !== 'PLAYING' || isAnimatingClear) return;
    e.preventDefault();
    sound.playPickup();
    dragStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
    setDrag({
      trayIndex,
      piece,
      clientX: e.clientX,
      clientY: e.clientY,
      pointerType: e.pointerType,
    });
  };

  // Compute active ghost preview and line-clear highlight
  const activePiece =
    drag?.piece ?? (selectedTrayIndex !== null ? tray[selectedTrayIndex] : null);

  const previewData = useMemo(() => {
    const empty = {
      ghostKeys: new Map<string, BlockPiece['cells'][number]>(),
      clearRows: new Set<number>(),
      clearCols: new Set<number>(),
    };
    if (!activePiece || !hoverCell) return empty;
    if (!canPlacePiece(board, activePiece, hoverCell.row, hoverCell.col)) return empty;

    for (const cell of activePiece.cells) {
      empty.ghostKeys.set(`${hoverCell.row + cell.r},${hoverCell.col + cell.c}`, cell);
    }
    const lines = getPreviewClearedLines(board, activePiece, hoverCell.row, hoverCell.col);
    lines.rows.forEach((r) => empty.clearRows.add(r));
    lines.cols.forEach((c) => empty.clearCols.add(c));
    return empty;
  }, [activePiece, board, hoverCell]);

  const hintKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!hintMove) return keys;
    const piece = tray[hintMove.trayIndex];
    if (!piece) return keys;
    for (const cell of piece.cells) {
      keys.add(`${hintMove.row + cell.r},${hintMove.col + cell.c}`);
    }
    return keys;
  }, [hintMove, tray]);

  const cellPixelSize = Math.max(26, (boardWidth - 20) / BOARD_SIZE);
  const displayedBest = Math.max(stats.bestScore, score);

  // TITLE MENU / HERO VIEW
  if (gameState === 'TITLE_MENU') {
    return (
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-7">
            <h1
              className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-50 leading-[1.06]"
              style={{ textWrap: 'balance' }}
            >
              Fit Every Block, Clear Every Line
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-400 leading-relaxed max-w-xl">
              Drag glossy jewel blocks across an 8×8 grid, chain multi-line streaks, and collect
              diamond tiles. Sign in anytime to save your high score with Riyad Studio.
            </p>

            {/* Interactive Mode Selector */}
            <div className="mt-8 inline-flex items-center gap-1 p-1 rounded-xl bg-[#131d36] border border-[#243359]">
              <button
                type="button"
                onClick={() => setMode('classic')}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'classic'
                    ? 'bg-amber-400 text-[#0c1324]'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                Classic
              </button>
              <button
                type="button"
                onClick={() => setMode('gem-hunt')}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'gem-hunt'
                    ? 'bg-amber-400 text-[#0c1324]'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                Gem Hunt
              </button>
            </div>
            <p className="mt-2.5 text-xs text-slate-400">
              {mode === 'classic'
                ? 'Endless high-score puzzle with bonus inlaid gems.'
                : 'Clear stage targets by collecting faceted emerald, ruby, and sapphire gems.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => startGame(mode, 1, 0, 0)}
                className="flex items-center gap-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c1324] font-semibold text-base px-8 py-3.5 transition-colors shadow-lg shadow-amber-500/15 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Play Now</span>
              </button>

              {!user ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="text-sm font-medium text-slate-300 hover:text-amber-300 underline underline-offset-4 px-2 py-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sign in to save scores
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="text-sm font-medium text-slate-300 hover:text-amber-300 underline underline-offset-4 px-2 py-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  View Leaderboard
                </button>
              )}
            </div>

            {/* Quiet unboxed metadata summary */}
            <div className="mt-10 pt-6 border-t border-[#1e2c52] flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-400">
              <span>
                Best Score{' '}
                <strong className="ml-1 font-mono tabular-nums text-slate-100">
                  {stats.bestScore.toLocaleString()}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                Gems{' '}
                <strong className="ml-1 font-mono tabular-nums text-slate-100">
                  {stats.totalGems.toLocaleString()}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <button
                type="button"
                onClick={onOpenRules}
                className="text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
              >
                How to Play
              </button>
            </div>
          </div>

          {/* Right side: User's attached jewel puzzle icon framed cleanly */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[360px] aspect-square rounded-3xl p-4 bg-[#141e38] border border-[#293963] shadow-2xl shadow-black/50">
              <img
                src="./assets/aistudio/image_32ee4a2e.png"
                alt="GemGrid block jewel puzzle artwork showing blue, yellow, orange, green blocks and inlaid diamond gems"
                className="w-full h-full object-cover rounded-2xl"
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ACTIVE PLAY VIEW (balanced 3-column desktop arena, zero scroll overflow)
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left HUD Rail (Top bar on mobile) */}
        <aside className="lg:col-span-3 order-1 flex flex-col gap-5">
          <div className="rounded-2xl bg-[#131d36] border border-[#243359] p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-400">
              <span>{mode === 'gem-hunt' ? `Gem Hunt · Stage ${stage}` : 'Classic Mode'}</span>
              {streak >= 2 && (
                <span className="text-amber-300 font-semibold">Streak ×{streak}</span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 lg:grid-cols-1 gap-4">
              <div>
                <div className="text-xs text-slate-400">Score</div>
                <div className="mt-1 font-mono tabular-nums text-3xl sm:text-4xl font-semibold text-slate-50 leading-none">
                  {score.toLocaleString()}
                </div>
              </div>
              <div className="lg:pt-4 lg:border-t lg:border-[#202e54]">
                <div className="text-xs text-slate-400">
                  Best{isNewBest ? ' · New Record' : ''}
                </div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-amber-300 leading-none">
                  {displayedBest.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-[#202e54] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <GemDiamond type="emerald" className="w-5 h-5 shrink-0" />
                <span>{mode === 'gem-hunt' ? 'Stage Gems' : 'Gems'}</span>
              </div>
              <div className="font-mono tabular-nums text-lg font-semibold text-slate-100">
                {mode === 'gem-hunt'
                  ? `${Math.min(stageGemsCollected, stageGemTarget)} / ${stageGemTarget}`
                  : gemsCollected}
              </div>
            </div>

            {mode === 'gem-hunt' && (
              <div className="mt-3 h-2 w-full rounded-full bg-[#0d1528] overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-200"
                  style={{
                    width: `${Math.min(100, (stageGemsCollected / stageGemTarget) * 100)}%`,
                  }}
                />
              </div>
            )}
          </div>

          {/* Action Controls */}
          <div className="grid grid-cols-4 lg:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={triggerHint}
              disabled={hintsLeft <= 0 || isAnimatingClear}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#16213d] hover:bg-[#1e2d52] disabled:opacity-45 border border-[#2a3b68] py-2.5 px-3 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              title="Show best move (H)"
            >
              <Lightbulb className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Hint {hintsLeft}</span>
            </button>

            <button
              type="button"
              onClick={() => setGameState(gameState === 'PAUSED' ? 'PLAYING' : 'PAUSED')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#16213d] hover:bg-[#1e2d52] border border-[#2a3b68] py-2.5 px-3 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              title="Pause (P)"
            >
              <Pause className="w-4 h-4 shrink-0" />
              <span>Pause</span>
            </button>

            <button
              type="button"
              onClick={() => startGame(mode, 1, 0, 0)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#16213d] hover:bg-[#1e2d52] border border-[#2a3b68] py-2.5 px-3 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#16213d] hover:bg-[#1e2d52] border border-[#2a3b68] py-2.5 px-3 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <Volume2 className="w-4 h-4 text-slate-200 shrink-0" />
              )}
              <span>{muted ? 'Muted' : 'Sound'}</span>
            </button>
          </div>
        </aside>

        {/* Center Focal Anchor: 8x8 Jewel Board + 3-Piece Tray */}
        <div className="lg:col-span-6 order-2 flex flex-col items-center">
          <div className="relative w-full max-w-[496px]">
            <div
              ref={boardRef}
              className="game-board-surface relative w-full aspect-square rounded-2xl p-[10px] border border-[#2f4273] select-none touch-none"
            >
              <div className="grid grid-cols-8 grid-rows-8 gap-[3px] w-full h-full">
                {board.map((rowArr, r) =>
                  rowArr.map((cell, c) => {
                    const key = `${r},${c}`;
                    const ghostCell = previewData.ghostKeys.get(key);
                    const willClearLine =
                      previewData.clearRows.has(r) || previewData.clearCols.has(c);
                    const isClearing = clearingKeys.has(key);
                    const isPopping = recentPlacedKeys.has(key);
                    const isHint = hintKeys.has(key);

                    return (
                      <div
                        key={key}
                        onPointerEnter={() => {
                          if (!drag && selectedTrayIndex !== null && tray[selectedTrayIndex]) {
                            setHoverCell({ row: r, col: c });
                          }
                        }}
                        onClick={() => {
                          if (selectedTrayIndex !== null && tray[selectedTrayIndex]) {
                            const piece = tray[selectedTrayIndex]!;
                            const clampedR = Math.max(
                              0,
                              Math.min(BOARD_SIZE - piece.rows, r - Math.floor(piece.rows / 2))
                            );
                            const clampedC = Math.max(
                              0,
                              Math.min(BOARD_SIZE - piece.cols, c - Math.floor(piece.cols / 2))
                            );
                            if (canPlacePiece(board, piece, r, c)) {
                              commitPlacement(selectedTrayIndex, r, c);
                            } else {
                              commitPlacement(selectedTrayIndex, clampedR, clampedC);
                            }
                          }
                        }}
                        className={`relative rounded-[4px] ${
                          !cell ? 'board-cell-empty' : ''
                        } ${isHint && !cell ? 'board-cell-hint' : ''} ${
                          selectedTrayIndex !== null && !cell ? 'cursor-pointer' : ''
                        }`}
                      >
                        {cell && (
                          <BlockTile
                            color={cell.color}
                            gem={cell.gem}
                            highlightClear={willClearLine && !isClearing}
                            clearing={isClearing}
                            popping={isPopping}
                          />
                        )}
                        {!cell && ghostCell && (
                          <BlockTile
                            color={ghostCell.color}
                            gem={ghostCell.gem}
                            ghost
                            highlightClear={willClearLine}
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Particle shatter burst overlay */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                {particles.map((p) => (
                  <span
                    key={p.id}
                    className={`animate-particle absolute ${
                      p.shape === 'diamond' ? 'rotate-45' : 'rounded-[2px]'
                    }`}
                    style={{
                      left: `${p.x}%`,
                      top: `${p.y}%`,
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: p.color,
                      ['--dx' as string]: `${p.dx}px`,
                      ['--dy' as string]: `${p.dy}px`,
                      ['--rot' as string]: `${p.rot}deg`,
                    }}
                  />
                ))}
              </div>

              {/* Floating score & combo text overlay */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                {floatingTexts.map((ft) => (
                  <div
                    key={ft.id}
                    className="animate-float-score absolute text-center whitespace-nowrap"
                    style={{ left: `${ft.x}%`, top: `${ft.y}%` }}
                  >
                    <div
                      className={`font-display text-xl sm:text-2xl font-bold drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] ${
                        ft.tone === 'emerald'
                          ? 'text-emerald-300'
                          : ft.tone === 'gold'
                            ? 'text-amber-300'
                            : 'text-sky-200'
                      }`}
                    >
                      {ft.label}
                    </div>
                    {ft.sublabel && (
                      <div className="text-xs font-semibold text-slate-50 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                        {ft.sublabel}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Pause Overlay */}
              {gameState === 'PAUSED' && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-[#0b1222]/85 backdrop-blur-sm p-6 text-center">
                  <h3 className="text-3xl font-bold text-slate-50">Paused</h3>
                  <p className="mt-2 text-sm text-slate-400">
                    Your board and score are waiting right where you left them.
                  </p>
                  <div className="mt-6 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setGameState('PLAYING')}
                      className="flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-6 py-2.5 text-sm font-semibold text-[#0c1324] transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Resume</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startGame(mode, 1, 0, 0)}
                      className="rounded-xl bg-[#1a2647] hover:bg-[#22315a] border border-[#2f4273] px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
                    >
                      Restart
                    </button>
                  </div>
                </div>
              )}

              {/* Stage Clear Overlay (Gem Hunt) */}
              {gameState === 'STAGE_CLEAR' && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-[#0b1222]/88 backdrop-blur-sm p-6 text-center">
                  <GemDiamond type="emerald" className="w-12 h-12 mb-3" />
                  <h3 className="text-3xl font-bold text-slate-50">Stage {stage} Cleared</h3>
                  <p className="mt-2 text-sm text-slate-300">
                    Stage Bonus <span className="font-mono text-amber-300">+{200 * stage}</span>
                  </p>
                  <div className="mt-6 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => startGame('gem-hunt', stage + 1, score, gemsCollected)}
                      className="flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-6 py-2.5 text-sm font-semibold text-[#0c1324] transition-colors cursor-pointer"
                    >
                      <span>Stage {stage + 1}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Game Over Overlay */}
              {gameState === 'GAME_OVER' && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-[#0b1222]/90 backdrop-blur-sm p-6 text-center">
                  <Trophy className="w-10 h-10 text-amber-400 mb-3" />
                  <h3 className="text-3xl font-bold text-slate-50">No Moves Left</h3>
                  <p className="mt-1.5 text-sm text-slate-400">
                    {isNewBest ? 'New personal best score!' : 'Great run — ready to beat it?'}
                  </p>
                  <div className="mt-5 flex items-center gap-8 border-y border-[#243359] py-4 px-4">
                    <div>
                      <div className="text-xs text-slate-400">Final Score</div>
                      <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-amber-300">
                        {score.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Gems</div>
                      <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-300">
                        {gemsCollected}
                      </div>
                    </div>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => startGame(mode, 1, 0, 0)}
                      className="rounded-xl bg-amber-400 hover:bg-amber-300 px-7 py-2.5 text-sm font-semibold text-[#0c1324] transition-colors cursor-pointer"
                    >
                      Play Again
                    </button>
                    {!user && (
                      <button
                        type="button"
                        onClick={onOpenAuth}
                        className="rounded-xl bg-[#1a2647] hover:bg-[#22315a] border border-[#2f4273] px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
                      >
                        Sign In to Save
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 3-Piece Tray */}
            <div className="mt-4 rounded-2xl bg-[#131d36] border border-[#243359] p-3 sm:p-4">
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {tray.map((piece, idx) => {
                  const isBeingDragged = drag?.trayIndex === idx;
                  const isSelected = selectedTrayIndex === idx;
                  const isHinted = hintMove?.trayIndex === idx;
                  const tilePx = piece ? (piece.cols >= 4 || piece.rows >= 4 ? 19 : 24) : 24;

                  return (
                    <div
                      key={piece ? piece.id : `empty-${idx}`}
                      className="flex items-center justify-center h-24 sm:h-28"
                    >
                      {piece ? (
                        <button
                          type="button"
                          onPointerDown={(e) => handleTrayPointerDown(e, idx, piece)}
                          aria-label={`Select piece ${idx + 1}`}
                          className={`flex items-center justify-center w-full h-full rounded-xl transition-transform touch-none cursor-grab active:cursor-grabbing ${
                            isBeingDragged ? 'opacity-25 scale-90' : 'opacity-100 hover:scale-[1.04]'
                          } ${
                            isSelected || isHinted
                              ? 'bg-amber-400/10 ring-2 ring-amber-400/75'
                              : 'hover:bg-[#1a2748]'
                          }`}
                        >
                          <div
                            className="grid gap-[2px] pointer-events-none"
                            style={{
                              gridTemplateColumns: `repeat(${piece.cols}, ${tilePx}px)`,
                              gridTemplateRows: `repeat(${piece.rows}, ${tilePx}px)`,
                            }}
                          >
                            {piece.shape.map((rowArr, r) =>
                              rowArr.map((filled, c) => {
                                if (!filled) return <div key={`${r}-${c}`} />;
                                const cellMeta = piece.cells.find(
                                  (item) => item.r === r && item.c === c
                                );
                                return (
                                  <BlockTile
                                    key={`${r}-${c}`}
                                    color={cellMeta?.color || piece.color}
                                    gem={cellMeta?.gem}
                                  />
                                );
                              })
                            )}
                          </div>
                        </button>
                      ) : (
                        <div className="w-full h-full rounded-xl bg-[#0e162a]/40 border border-dashed border-[#233257]" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Side Rail: Mode Switch & Compact Top Rankings */}
        <aside className="lg:col-span-3 order-3 flex flex-col gap-5">
          <div className="rounded-2xl bg-[#131d36] border border-[#243359] p-5">
            <div className="text-xs font-medium text-slate-400 mb-3">Mode</div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0d1528] border border-[#223157]">
              <button
                type="button"
                onClick={() => startGame('classic', 1, 0, 0)}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'classic'
                    ? 'bg-[#1f3059] text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Classic
              </button>
              <button
                type="button"
                onClick={() => startGame('gem-hunt', 1, 0, 0)}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'gem-hunt'
                    ? 'bg-[#1f3059] text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Gem Hunt
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              {selectedTrayIndex !== null
                ? 'Click any open spot on the board to place the highlighted piece.'
                : 'Drag blocks onto the board or tap a piece to place it.'}
            </p>
          </div>

          <div className="rounded-2xl bg-[#131d36] border border-[#243359] p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-400">Top Players</span>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                View all
              </button>
            </div>

            {leaderboardPreview.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                {user
                  ? 'Finish your first game to claim #1 on the board.'
                  : 'Sign in and finish a run to rank on the board.'}
              </p>
            ) : (
              <div className="divide-y divide-[#1f2d52]">
                {leaderboardPreview.slice(0, 5).map((entry, idx) => (
                  <div
                    key={`${entry.id}-${idx}`}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono tabular-nums text-xs w-5 shrink-0 ${
                          idx === 0 ? 'text-amber-300 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="text-slate-200 truncate">{entry.displayName}</span>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-300 shrink-0">
                      {entry.bestScore.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Floating Piece Following Pointer During Drag */}
      {drag && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: drag.clientX,
            top: drag.pointerType === 'touch' ? drag.clientY - cellPixelSize * 2.15 : drag.clientY,
            transform: 'translate(-50%, -50%) scale(1.04)',
          }}
        >
          <div
            className="grid gap-[3px] drop-shadow-[0_14px_24px_rgba(0,0,0,0.6)]"
            style={{
              gridTemplateColumns: `repeat(${drag.piece.cols}, ${cellPixelSize}px)`,
              gridTemplateRows: `repeat(${drag.piece.rows}, ${cellPixelSize}px)`,
            }}
          >
            {drag.piece.shape.map((rowArr, r) =>
              rowArr.map((filled, c) => {
                if (!filled) return <div key={`${r}-${c}`} />;
                const cellMeta = drag.piece.cells.find((item) => item.r === r && item.c === c);
                return (
                  <BlockTile
                    key={`${r}-${c}`}
                    color={cellMeta?.color || drag.piece.color}
                    gem={cellMeta?.gem}
                  />
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
