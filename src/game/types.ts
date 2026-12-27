export type BlockColor = 'blue' | 'yellow' | 'orange' | 'green' | 'sand';

export type GemType = 'emerald' | 'ruby' | 'sapphire';

export interface CellData {
  color: BlockColor;
  gem?: GemType;
  id: string;
}

export type BoardGrid = (CellData | null)[][];

export interface PieceCell {
  r: number;
  c: number;
  color: BlockColor;
  gem?: GemType;
}

export interface BlockPiece {
  id: string;
  shape: number[][];
  color: BlockColor;
  cells: PieceCell[];
  rows: number;
  cols: number;
}

export type GameMode = 'classic' | 'gem-hunt';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'STAGE_CLEAR' | 'GAME_OVER';

export type ActiveView = 'play' | 'leaderboard' | 'rules' | 'account';

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  label: string;
  sublabel?: string;
  tone: 'gold' | 'emerald' | 'blue';
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
  size: number;
  color: string;
  shape: 'square' | 'diamond';
}

export interface PlayerStats {
  bestScore: number;
  totalGems: number;
  gamesPlayed: number;
  highestStage: number;
}

export interface LeaderboardEntry {
  id: string;
  displayName: string;
  photoURL?: string;
  bestScore: number;
  totalGems: number;
  mode: GameMode;
  stage: number;
  updatedAt: number;
  isLocal?: boolean;
}

export interface HintMove {
  trayIndex: number;
  row: number;
  col: number;
  linesCleared: number;
}
