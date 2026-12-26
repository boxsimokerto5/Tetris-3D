export const BOARD_COLS = 10;
export const BOARD_ROWS = 20;
export const HIDDEN_ROWS = 4;
export const TOTAL_ROWS = BOARD_ROWS + HIDDEN_ROWS;
export const SPRINT_TARGET_LINES = 40;

export enum PieceType {
  I = 'I',
  O = 'O',
  T = 'T',
  S = 'S',
  Z = 'Z',
  J = 'J',
  L = 'L',
}

export const PIECE_TYPES: readonly PieceType[] = [
  PieceType.I,
  PieceType.O,
  PieceType.T,
  PieceType.S,
  PieceType.Z,
  PieceType.J,
  PieceType.L,
];

export enum GameMode {
  MARATHON = 'marathon',
  SPRINT = 'sprint',
  ZEN = 'zen',
}

export enum GamePhase {
  TITLE = 'title',
  PLAYING = 'playing',
  PAUSED = 'paused',
  GAME_OVER = 'game_over',
  VICTORY = 'victory',
}

export enum ThemeId {
  ATELIER = 'atelier',
  GEODE = 'geode',
  TERMINAL = 'terminal',
}

export enum CameraPreset {
  FOCUS = 'focus',
  ANGLE = 'angle',
  HIGH = 'high',
}

export interface CellCoord {
  x: number;
  y: number;
}

export interface ActivePiece {
  type: PieceType;
  rotation: number; // 0, 1, 2, 3
  x: number;
  y: number;
  lastMoveWasRotate: boolean;
  lastKickIndex: number;
}

export interface ClearEvent {
  clearedRows: number[];
  lineCount: number;
  tSpin: 'none' | 'mini' | 'full';
  backToBack: boolean;
  combo: number;
  perfectClear: boolean;
  scoreDelta: number;
  label: string;
  sublabel: string;
}

export interface CalloutData {
  id: number;
  title: string;
  subtitle: string;
  accent: string;
}

export interface StoredRecords {
  marathonBestScore: number;
  sprintBestMs: number | null;
  zenTotalLines: number;
  theme: ThemeId;
  camera: CameraPreset;
  muted: boolean;
  musicEnabled: boolean;
}

export interface GameSnapshot {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  lines: number;
  level: number;
  combo: number;
  backToBack: number;
  elapsedMs: number;
  tetrisCount: number;
  tSpinCount: number;
  bestScore: number;
  bestSprintMs: number | null;
  zenTotalLines: number;
  isNewRecord: boolean;
  theme: ThemeId;
  camera: CameraPreset;
  muted: boolean;
  musicEnabled: boolean;
  callout: CalloutData | null;
  dangerRatio: number;
}
