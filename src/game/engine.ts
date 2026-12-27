import type {
  BlockColor,
  BlockPiece,
  BoardGrid,
  GameMode,
  GemType,
  HintMove,
  PieceCell,
} from './types';

export const BOARD_SIZE = 8;

let idCounter = 1;
const nextId = (prefix: string) => `${prefix}_${Date.now()}_${idCounter++}`;

export const BLOCK_PALETTE: Record<
  BlockColor,
  {
    face: string;
    top: string;
    left: string;
    right: string;
    bottom: string;
    glow: string;
  }
> = {
  blue: {
    face: '#0d71ff',
    top: '#60adff',
    left: '#3a91ff',
    right: '#084ec2',
    bottom: '#063b96',
    glow: 'rgba(13, 113, 255, 0.45)',
  },
  yellow: {
    face: '#ffbc00',
    top: '#fff08a',
    left: '#ffd43b',
    right: '#d98a00',
    bottom: '#b86800',
    glow: 'rgba(255, 188, 0, 0.5)',
  },
  orange: {
    face: '#ff5200',
    top: '#ffa15c',
    left: '#ff782b',
    right: '#d13300',
    bottom: '#ab2600',
    glow: 'rgba(255, 82, 0, 0.45)',
  },
  green: {
    face: '#00b83a',
    top: '#6df58c',
    left: '#2fe060',
    right: '#008c2b',
    bottom: '#006e22',
    glow: 'rgba(0, 184, 58, 0.45)',
  },
  sand: {
    face: '#e4c794',
    top: '#faebd0',
    left: '#efd8ad',
    right: '#bc965e',
    bottom: '#9c7844',
    glow: 'rgba(228, 199, 148, 0.4)',
  },
};

export const GEM_COLORS: Record<
  GemType,
  { primary: string; highlight: string; shadow: string; deep: string }
> = {
  emerald: {
    primary: '#00e054',
    highlight: '#9effbe',
    shadow: '#009938',
    deep: '#006626',
  },
  ruby: {
    primary: '#f4294c',
    highlight: '#ff96a8',
    shadow: '#b81031',
    deep: '#78081f',
  },
  sapphire: {
    primary: '#1685ff',
    highlight: '#91c9ff',
    shadow: '#0a52b8',
    deep: '#06337a',
  },
};

const CORE_COLORS: BlockColor[] = ['blue', 'yellow', 'orange', 'green'];
const ALL_GEMS: GemType[] = ['emerald', 'ruby', 'sapphire'];

interface ShapeTemplate {
  shape: number[][];
  weight: number;
  preferredColor?: BlockColor;
}

const SHAPE_TEMPLATES: ShapeTemplate[] = [
  // Single & bars
  { shape: [[1]], weight: 4 },
  { shape: [[1, 1]], weight: 7 },
  { shape: [[1], [1]], weight: 7 },
  { shape: [[1, 1, 1]], weight: 9 },
  { shape: [[1], [1], [1]], weight: 9 },
  { shape: [[1, 1, 1, 1]], weight: 6 },
  { shape: [[1], [1], [1], [1]], weight: 6 },
  { shape: [[1, 1, 1, 1, 1]], weight: 3 },
  { shape: [[1], [1], [1], [1], [1]], weight: 3 },

  // Squares
  { shape: [[1, 1], [1, 1]], weight: 10 },
  { shape: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], weight: 3 },

  // Small 2x2 corners (like the iconic yellow L in the icon!)
  { shape: [[1, 1], [0, 1]], weight: 9, preferredColor: 'yellow' },
  { shape: [[1, 1], [1, 0]], weight: 9 },
  { shape: [[1, 0], [1, 1]], weight: 9 },
  { shape: [[0, 1], [1, 1]], weight: 9 },

  // 3x2 L and J shapes
  { shape: [[1, 0], [1, 0], [1, 1]], weight: 6 },
  { shape: [[0, 1], [0, 1], [1, 1]], weight: 6 },
  { shape: [[1, 1], [1, 0], [1, 0]], weight: 6 },
  { shape: [[1, 1], [0, 1], [0, 1]], weight: 6 },
  { shape: [[1, 1, 1], [1, 0, 0]], weight: 6 },
  { shape: [[1, 1, 1], [0, 0, 1]], weight: 6 },
  { shape: [[1, 0, 0], [1, 1, 1]], weight: 6 },
  { shape: [[0, 0, 1], [1, 1, 1]], weight: 6 },

  // 3x3 big corners
  { shape: [[1, 1, 1], [1, 0, 0], [1, 0, 0]], weight: 3 },
  { shape: [[1, 1, 1], [0, 0, 1], [0, 0, 1]], weight: 3 },
  { shape: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], weight: 3 },
  { shape: [[0, 0, 1], [0, 0, 1], [1, 1, 1]], weight: 3 },

  // T shapes
  { shape: [[1, 1, 1], [0, 1, 0]], weight: 6 },
  { shape: [[0, 1, 0], [1, 1, 1]], weight: 6 },
  { shape: [[1, 0], [1, 1], [1, 0]], weight: 5 },
  { shape: [[0, 1], [1, 1], [0, 1]], weight: 5 },

  // S / Z shapes
  { shape: [[0, 1, 1], [1, 1, 0]], weight: 4 },
  { shape: [[1, 1, 0], [0, 1, 1]], weight: 4 },

  // Rectangles 2x3 / 3x2
  { shape: [[1, 1, 1], [1, 1, 1]], weight: 3 },
  { shape: [[1, 1], [1, 1], [1, 1]], weight: 3 },
];

export function createEmptyBoard(): BoardGrid {
  return Array.from({ length: BOARD_SIZE }, () => Array.from({ length: BOARD_SIZE }, () => null));
}

export function getStageGemTarget(stage: number): number {
  return Math.min(4 + stage * 2, 16);
}

/**
 * Seeds a welcoming starting board reminiscent of the reference icon
 * with a few jewel tiles and inlaid diamond gems ready to be cleared.
 */
export function createSeededBoard(mode: GameMode, stage: number): BoardGrid {
  const board = createEmptyBoard();

  if (mode === 'classic') {
    const starter: Array<{ r: number; c: number; color: BlockColor; gem?: GemType }> = [
      { r: 5, c: 1, color: 'blue' },
      { r: 6, c: 1, color: 'blue' },
      { r: 6, c: 2, color: 'sand', gem: 'emerald' },
      { r: 7, c: 1, color: 'orange' },
      { r: 7, c: 2, color: 'orange' },
      { r: 7, c: 3, color: 'sand', gem: 'ruby' },
      { r: 6, c: 4, color: 'green' },
      { r: 7, c: 4, color: 'green' },
    ];
    for (const item of starter) {
      board[item.r][item.c] = {
        color: item.color,
        gem: item.gem,
        id: nextId('seed'),
      };
    }
    return board;
  }

  // Gem Hunt stage layout: seed gems across the board with a light pattern
  const targetGems = getStageGemTarget(stage);
  const gemSpots = Math.min(targetGems, 5);
  const used = new Set<string>();
  const extraBlocks = Math.min(6 + stage, 14);

  let placedGems = 0;
  let attempts = 0;
  while (placedGems < gemSpots && attempts < 80) {
    attempts++;
    const r = Math.floor(Math.random() * (BOARD_SIZE - 2)) + 1;
    const c = Math.floor(Math.random() * (BOARD_SIZE - 2)) + 1;
    const key = `${r},${c}`;
    if (used.has(key)) continue;
    used.add(key);
    board[r][c] = {
      color: 'sand',
      gem: ALL_GEMS[placedGems % ALL_GEMS.length],
      id: nextId('gem'),
    };
    placedGems++;
  }

  let placedBlocks = 0;
  attempts = 0;
  while (placedBlocks < extraBlocks && attempts < 80) {
    attempts++;
    const r = Math.floor(Math.random() * BOARD_SIZE);
    const c = Math.floor(Math.random() * BOARD_SIZE);
    const key = `${r},${c}`;
    if (used.has(key)) continue;
    used.add(key);
    board[r][c] = {
      color: CORE_COLORS[Math.floor(Math.random() * CORE_COLORS.length)],
      id: nextId('blk'),
    };
    placedBlocks++;
  }

  return board;
}

export function countGemsOnBoard(board: BoardGrid): number {
  let count = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c]?.gem) count++;
    }
  }
  return count;
}

function pickWeightedTemplate(): ShapeTemplate {
  const totalWeight = SHAPE_TEMPLATES.reduce((acc, item) => acc + item.weight, 0);
  let rand = Math.random() * totalWeight;
  for (const template of SHAPE_TEMPLATES) {
    rand -= template.weight;
    if (rand <= 0) return template;
  }
  return SHAPE_TEMPLATES[0];
}

function createPieceFromTemplate(
  template: ShapeTemplate,
  includeGemChance: number
): BlockPiece {
  const baseColor =
    template.preferredColor || CORE_COLORS[Math.floor(Math.random() * CORE_COLORS.length)];
  const cells: PieceCell[] = [];
  const rows = template.shape.length;
  const cols = template.shape[0].length;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (template.shape[r][c] === 1) {
        cells.push({ r, c, color: baseColor });
      }
    }
  }

  // Optionally turn one cell into a gleaming sand-gold gem tile
  if (cells.length >= 2 && Math.random() < includeGemChance) {
    const idx = Math.floor(Math.random() * cells.length);
    cells[idx] = {
      ...cells[idx],
      color: 'sand',
      gem: ALL_GEMS[Math.floor(Math.random() * ALL_GEMS.length)],
    };
  }

  return {
    id: nextId('piece'),
    shape: template.shape,
    color: baseColor,
    cells,
    rows,
    cols,
  };
}

export function canPlacePiece(
  board: BoardGrid,
  piece: BlockPiece,
  startRow: number,
  startCol: number
): boolean {
  for (const cell of piece.cells) {
    const r = startRow + cell.r;
    const c = startCol + cell.c;
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return false;
    if (board[r][c] !== null) return false;
  }
  return true;
}

export function canPieceFitAnywhere(board: BoardGrid, piece: BlockPiece): boolean {
  for (let r = 0; r <= BOARD_SIZE - piece.rows; r++) {
    for (let c = 0; c <= BOARD_SIZE - piece.cols; c++) {
      if (canPlacePiece(board, piece, r, c)) return true;
    }
  }
  return false;
}

export function hasAnyValidMove(board: BoardGrid, tray: (BlockPiece | null)[]): boolean {
  for (const piece of tray) {
    if (piece && canPieceFitAnywhere(board, piece)) {
      return true;
    }
  }
  return false;
}

export function generateTray(
  board: BoardGrid,
  mode: GameMode,
  ensureGemOnBoard: boolean
): BlockPiece[] {
  const gemChance = mode === 'gem-hunt' ? (ensureGemOnBoard ? 0.65 : 0.35) : 0.24;

  for (let attempt = 0; attempt < 20; attempt++) {
    const pieces = [
      createPieceFromTemplate(pickWeightedTemplate(), gemChance),
      createPieceFromTemplate(pickWeightedTemplate(), gemChance * 0.6),
      createPieceFromTemplate(pickWeightedTemplate(), gemChance * 0.4),
    ];
    if (hasAnyValidMove(board, pieces)) {
      return pieces;
    }
  }

  // Guaranteed rescue batch if board is super tight
  const rescueTemplates: ShapeTemplate[] = [
    { shape: [[1]], weight: 1 },
    { shape: [[1, 1]], weight: 1 },
    { shape: [[1], [1]], weight: 1 },
  ];
  return rescueTemplates.map((tpl) => createPieceFromTemplate(tpl, gemChance));
}

export function getPreviewClearedLines(
  board: BoardGrid,
  piece: BlockPiece,
  startRow: number,
  startCol: number
): { rows: number[]; cols: number[] } {
  if (!canPlacePiece(board, piece, startRow, startCol)) {
    return { rows: [], cols: [] };
  }

  const placedKeys = new Set(piece.cells.map((cell) => `${startRow + cell.r},${startCol + cell.c}`));
  const rows: number[] = [];
  const cols: number[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    let full = true;
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] === null && !placedKeys.has(`${r},${c}`)) {
        full = false;
        break;
      }
    }
    if (full) rows.push(r);
  }

  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (board[r][c] === null && !placedKeys.has(`${r},${c}`)) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }

  return { rows, cols };
}

export function applyPiecePlacement(
  board: BoardGrid,
  piece: BlockPiece,
  startRow: number,
  startCol: number
): {
  nextBoard: BoardGrid;
  clearedRows: number[];
  clearedCols: number[];
  clearedCells: Array<{ r: number; c: number; color: BlockColor; gem?: GemType }>;
  gemsCollected: number;
} {
  const nextBoard: BoardGrid = board.map((row) => row.slice());

  for (const cell of piece.cells) {
    const r = startRow + cell.r;
    const c = startCol + cell.c;
    nextBoard[r][c] = {
      color: cell.color,
      gem: cell.gem,
      id: nextId('tile'),
    };
  }

  const clearedRows: number[] = [];
  const clearedCols: number[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    if (nextBoard[r].every((cell) => cell !== null)) clearedRows.push(r);
  }

  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (nextBoard[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) clearedCols.push(c);
  }

  const clearedKeySet = new Set<string>();
  const clearedCells: Array<{ r: number; c: number; color: BlockColor; gem?: GemType }> = [];
  let gemsCollected = 0;

  for (const r of clearedRows) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const key = `${r},${c}`;
      if (!clearedKeySet.has(key) && nextBoard[r][c]) {
        clearedKeySet.add(key);
        const tile = nextBoard[r][c]!;
        if (tile.gem) gemsCollected++;
        clearedCells.push({ r, c, color: tile.color, gem: tile.gem });
      }
    }
  }

  for (const c of clearedCols) {
    for (let r = 0; r < BOARD_SIZE; r++) {
      const key = `${r},${c}`;
      if (!clearedKeySet.has(key) && nextBoard[r][c]) {
        clearedKeySet.add(key);
        const tile = nextBoard[r][c]!;
        if (tile.gem) gemsCollected++;
        clearedCells.push({ r, c, color: tile.color, gem: tile.gem });
      }
    }
  }

  return {
    nextBoard,
    clearedRows,
    clearedCols,
    clearedCells,
    gemsCollected,
  };
}

export function clearCellsFromBoard(
  board: BoardGrid,
  clearedCells: Array<{ r: number; c: number }>
): BoardGrid {
  const nextBoard = board.map((row) => row.slice());
  for (const { r, c } of clearedCells) {
    nextBoard[r][c] = null;
  }
  return nextBoard;
}

export function computePlacementScore(
  pieceSize: number,
  linesCleared: number,
  streak: number,
  gemsCollected: number
): number {
  let points = pieceSize * 4;
  if (linesCleared > 0) {
    const lineMultiplier =
      linesCleared === 1 ? 1 : linesCleared === 2 ? 2.5 : linesCleared === 3 ? 4.5 : 6.5;
    const streakBonus = 1 + Math.max(0, streak - 1) * 0.5;
    points += Math.round(BOARD_SIZE * 10 * linesCleared * lineMultiplier * streakBonus);
  }
  if (gemsCollected > 0) {
    points += gemsCollected * 50;
  }
  return points;
}

/**
 * Finds the best available move for the Hint button:
 * prioritizes line clears, gem clears, and tight edge fits.
 */
export function findBestHint(board: BoardGrid, tray: (BlockPiece | null)[]): HintMove | null {
  let best: (HintMove & { heuristic: number }) | null = null;

  for (let i = 0; i < tray.length; i++) {
    const piece = tray[i];
    if (!piece) continue;

    for (let r = 0; r <= BOARD_SIZE - piece.rows; r++) {
      for (let c = 0; c <= BOARD_SIZE - piece.cols; c++) {
        if (!canPlacePiece(board, piece, r, c)) continue;

        const { rows, cols } = getPreviewClearedLines(board, piece, r, c);
        const linesCleared = rows.length + cols.length;
        let gemBonus = 0;

        for (const rr of rows) {
          for (let cc = 0; cc < BOARD_SIZE; cc++) {
            if (board[rr][cc]?.gem) gemBonus += 25;
          }
        }
        for (const cc of cols) {
          for (let rr = 0; rr < BOARD_SIZE; rr++) {
            if (board[rr][cc]?.gem) gemBonus += 25;
          }
        }

        // Favor snug placements near existing tiles or board borders
        let neighborTouch = 0;
        for (const cell of piece.cells) {
          const cr = r + cell.r;
          const cc = c + cell.c;
          if (cr === 0 || cr === BOARD_SIZE - 1) neighborTouch += 1;
          if (cc === 0 || cc === BOARD_SIZE - 1) neighborTouch += 1;
          if (cr > 0 && board[cr - 1][cc]) neighborTouch += 2;
          if (cr < BOARD_SIZE - 1 && board[cr + 1][cc]) neighborTouch += 2;
          if (cc > 0 && board[cr][cc - 1]) neighborTouch += 2;
          if (cc < BOARD_SIZE - 1 && board[cr][cc + 1]) neighborTouch += 2;
        }

        const heuristic = linesCleared * 120 + gemBonus + neighborTouch + piece.cells.length;
        if (!best || heuristic > best.heuristic) {
          best = { trayIndex: i, row: r, col: c, linesCleared, heuristic };
        }
      }
    }
  }

  return best
    ? {
        trayIndex: best.trayIndex,
        row: best.row,
        col: best.col,
        linesCleared: best.linesCleared,
      }
    : null;
}
