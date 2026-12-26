import {
  ActivePiece,
  BOARD_COLS,
  BOARD_ROWS,
  CellCoord,
  ClearEvent,
  GameMode,
  HIDDEN_ROWS,
  PIECE_TYPES,
  PieceType,
  TOTAL_ROWS,
} from './types';

// Standard SRS shapes in local (x, y) grid coords where +y is UP.
// Row 0 is bottom of board; visible rows are 0..19; spawn rows are 20..23.
const SHAPES: Record<PieceType, CellCoord[][]> = {
  [PieceType.I]: [
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
    [{ x: 1, y: 1 }, { x: 1, y: 0 }, { x: 1, y: -1 }, { x: 1, y: -2 }],
    [{ x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 2, y: -1 }],
    [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: -1 }, { x: 0, y: -2 }],
  ],
  [PieceType.O]: [
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
  ],
  [PieceType.T]: [
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
    [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }],
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }],
    [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }],
  ],
  [PieceType.S]: [
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
    [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: -1 }],
    [{ x: -1, y: -1 }, { x: 0, y: -1 }, { x: 0, y: 0 }, { x: 1, y: 0 }],
    [{ x: -1, y: 1 }, { x: -1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: -1 }],
  ],
  [PieceType.Z]: [
    [{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }],
    [{ x: 1, y: 1 }, { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: -1 }],
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: -1 }, { x: 1, y: -1 }],
    [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: -1 }],
  ],
  [PieceType.J]: [
    [{ x: -1, y: 1 }, { x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }],
    [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 0 }, { x: 0, y: -1 }],
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: -1 }],
    [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -1 }],
  ],
  [PieceType.L]: [
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }],
    [{ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: -1 }, { x: 1, y: -1 }],
    [{ x: -1, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }],
    [{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: -1 }],
  ],
};

// SRS wall kick tables (+y is up)
const JLSTZ_KICKS: Record<string, CellCoord[]> = {
  '0>1': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: 1 }, { x: 0, y: -2 }, { x: -1, y: -2 }],
  '1>0': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: -1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
  '1>2': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: -1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
  '2>1': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: 1 }, { x: 0, y: -2 }, { x: -1, y: -2 }],
  '2>3': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: -2 }, { x: 1, y: -2 }],
  '3>2': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: 2 }, { x: -1, y: 2 }],
  '3>0': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: 2 }, { x: -1, y: 2 }],
  '0>3': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: -2 }, { x: 1, y: -2 }],
};

const I_KICKS: Record<string, CellCoord[]> = {
  '0>1': [{ x: 0, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 0 }, { x: -2, y: -1 }, { x: 1, y: 2 }],
  '1>0': [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: -1, y: 0 }, { x: 2, y: 1 }, { x: -1, y: -2 }],
  '1>2': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 2, y: 0 }, { x: -1, y: 2 }, { x: 2, y: -1 }],
  '2>1': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 0 }, { x: 1, y: -2 }, { x: -2, y: 1 }],
  '2>3': [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: -1, y: 0 }, { x: 2, y: 1 }, { x: -1, y: -2 }],
  '3>2': [{ x: 0, y: 0 }, { x: -2, y: 0 }, { x: 1, y: 0 }, { x: -2, y: -1 }, { x: 1, y: 2 }],
  '3>0': [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -2, y: 0 }, { x: 1, y: -2 }, { x: -2, y: 1 }],
  '0>3': [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 2, y: 0 }, { x: -1, y: 2 }, { x: 2, y: -1 }],
};

const FLIP_KICKS: CellCoord[] = [
  { x: 0, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
];

export function getPieceLocalCells(type: PieceType, rotation: number): CellCoord[] {
  return SHAPES[type][((rotation % 4) + 4) % 4];
}

export function getPieceWorldCells(piece: ActivePiece): CellCoord[] {
  const local = getPieceLocalCells(piece.type, piece.rotation);
  return local.map((c) => ({ x: piece.x + c.x, y: piece.y + c.y }));
}

export function getGravityInterval(level: number, mode: GameMode): number {
  if (mode === GameMode.ZEN) {
    return 0.92;
  }
  const clamped = Math.max(1, Math.min(level, 15));
  // Modern Tetris Guideline speed curve (seconds per row)
  return Math.max(0.055, Math.pow(0.8 - (clamped - 1) * 0.007, clamped - 1));
}

export class TetrisCore {
  // grid[y][x], y=0 bottom, y=19 top visible
  grid: (PieceType | null)[][] = [];
  bag: PieceType[] = [];
  queue: PieceType[] = [];
  active: ActivePiece | null = null;
  hold: PieceType | null = null;
  canHold = true;

  score = 0;
  lines = 0;
  level = 1;
  combo = -1;
  backToBack = 0;
  tetrisCount = 0;
  tSpinCount = 0;
  mode: GameMode = GameMode.MARATHON;
  toppedOut = false;

  constructor() {
    this.reset(GameMode.MARATHON);
  }

  reset(mode: GameMode): void {
    this.mode = mode;
    this.grid = Array.from({ length: TOTAL_ROWS }, () =>
      Array.from<PieceType | null>({ length: BOARD_COLS }).fill(null),
    );
    this.bag = [];
    this.queue = [];
    this.hold = null;
    this.canHold = true;
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.combo = -1;
    this.backToBack = 0;
    this.tetrisCount = 0;
    this.tSpinCount = 0;
    this.toppedOut = false;
    this.refillQueue();
    this.spawnNext();
  }

  /** Creates a tasteful sculpted silhouette for the live Title Screen backdrop */
  loadAttractSculpture(): void {
    this.reset(GameMode.ZEN);
    const pattern: string[] = [
      'JJ..SSS.TT',
      'JLL.SZZTTT',
      'JLOO.ZIIII',
      'JJOO.L.OOT',
      'S..LLL.OOT',
      'SS.TT..ZZ.',
      '.S.T...ZZL',
    ];
    const map: Record<string, PieceType> = {
      I: PieceType.I,
      O: PieceType.O,
      T: PieceType.T,
      S: PieceType.S,
      Z: PieceType.Z,
      J: PieceType.J,
      L: PieceType.L,
    };
    const rows = pattern.length;
    for (let i = 0; i < rows; i++) {
      const y = rows - 1 - i;
      const line = pattern[i];
      for (let x = 0; x < BOARD_COLS; x++) {
        const ch = line[x];
        this.grid[y][x] = map[ch] ?? null;
      }
    }
    this.active = {
      type: PieceType.T,
      rotation: 0,
      x: 4,
      y: 13,
      lastMoveWasRotate: false,
      lastKickIndex: 0,
    };
    this.hold = PieceType.I;
  }

  private drawFromBag(): PieceType {
    if (this.bag.length === 0) {
      this.bag = [...PIECE_TYPES];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }

  private refillQueue(): void {
    while (this.queue.length < 5) {
      this.queue.push(this.drawFromBag());
    }
  }

  spawnNext(): boolean {
    this.refillQueue();
    const nextType = this.queue.shift()!;
    this.refillQueue();
    return this.spawnType(nextType);
  }

  private spawnType(type: PieceType): boolean {
    const startX = type === PieceType.O ? 4 : 4;
    const startY = type === PieceType.I ? BOARD_ROWS - 1 : BOARD_ROWS - 1;
    const candidate: ActivePiece = {
      type,
      rotation: 0,
      x: startX,
      y: startY,
      lastMoveWasRotate: false,
      lastKickIndex: 0,
    };

    if (!this.canPlace(candidate)) {
      // Try one row higher inside spawn buffer
      candidate.y += 1;
      if (!this.canPlace(candidate)) {
        if (this.mode === GameMode.ZEN) {
          this.clearBottomRowsForZen(4);
          candidate.y = BOARD_ROWS - 1;
          this.active = candidate;
          this.canHold = true;
          return true;
        }
        this.active = null;
        this.toppedOut = true;
        return false;
      }
    }

    this.active = candidate;
    this.canHold = true;
    return true;
  }

  private clearBottomRowsForZen(count: number): void {
    this.grid.splice(0, count);
    for (let i = 0; i < count; i++) {
      this.grid.push(Array.from<PieceType | null>({ length: BOARD_COLS }).fill(null));
    }
  }

  isOccupied(x: number, y: number): boolean {
    if (x < 0 || x >= BOARD_COLS || y < 0) return true;
    if (y >= TOTAL_ROWS) return false;
    return this.grid[y][x] !== null;
  }

  canPlace(piece: ActivePiece): boolean {
    const cells = getPieceWorldCells(piece);
    for (let i = 0; i < cells.length; i++) {
      if (this.isOccupied(cells[i].x, cells[i].y)) {
        return false;
      }
    }
    return true;
  }

  move(dx: number, dy: number): boolean {
    if (!this.active) return false;
    const moved: ActivePiece = {
      ...this.active,
      x: this.active.x + dx,
      y: this.active.y + dy,
      lastMoveWasRotate: false,
      lastKickIndex: 0,
    };
    if (this.canPlace(moved)) {
      this.active = moved;
      return true;
    }
    return false;
  }

  rotate(dir: 1 | -1 | 2): boolean {
    if (!this.active) return false;
    const from = this.active.rotation;
    const to = ((from + dir) % 4 + 4) % 4;
    if (this.active.type === PieceType.O) {
      this.active.rotation = to;
      return true;
    }

    const kicks =
      dir === 2
        ? FLIP_KICKS
        : this.active.type === PieceType.I
          ? I_KICKS[`${from}>${to}`]
          : JLSTZ_KICKS[`${from}>${to}`];

    for (let i = 0; i < kicks.length; i++) {
      const k = kicks[i];
      const candidate: ActivePiece = {
        ...this.active,
        rotation: to,
        x: this.active.x + k.x,
        y: this.active.y + k.y,
        lastMoveWasRotate: true,
        lastKickIndex: i,
      };
      if (this.canPlace(candidate)) {
        this.active = candidate;
        return true;
      }
    }
    return false;
  }

  isGrounded(): boolean {
    if (!this.active) return false;
    return !this.canPlace({ ...this.active, y: this.active.y - 1 });
  }

  getGhostY(): number {
    if (!this.active) return 0;
    let gy = this.active.y;
    while (this.canPlace({ ...this.active, y: gy - 1 })) {
      gy -= 1;
    }
    return gy;
  }

  holdCurrent(): boolean {
    if (!this.active || !this.canHold) return false;
    const currentType = this.active.type;
    if (this.hold === null) {
      this.hold = currentType;
      this.spawnNext();
    } else {
      const swapType = this.hold;
      this.hold = currentType;
      this.spawnType(swapType);
    }
    this.canHold = false;
    return true;
  }

  hardDropDistance(): number {
    if (!this.active) return 0;
    return Math.max(0, this.active.y - this.getGhostY());
  }

  private detectTSpin(piece: ActivePiece): 'none' | 'mini' | 'full' {
    if (piece.type !== PieceType.T || !piece.lastMoveWasRotate) return 'none';
    const corners: CellCoord[] = [
      { x: piece.x - 1, y: piece.y + 1 }, // top-left
      { x: piece.x + 1, y: piece.y + 1 }, // top-right
      { x: piece.x - 1, y: piece.y - 1 }, // bottom-left
      { x: piece.x + 1, y: piece.y - 1 }, // bottom-right
    ];
    const occupied = corners.map((c) => this.isOccupied(c.x, c.y));
    const count = occupied.filter(Boolean).length;
    if (count < 3) return 'none';

    // Front corners by rotation
    const frontIndices =
      piece.rotation === 0
        ? [0, 1]
        : piece.rotation === 1
          ? [1, 3]
          : piece.rotation === 2
            ? [2, 3]
            : [0, 2];
    const frontCount = (occupied[frontIndices[0]] ? 1 : 0) + (occupied[frontIndices[1]] ? 1 : 0);
    if (frontCount === 2 || piece.lastKickIndex === 4) return 'full';
    return 'mini';
  }

  lockActive(): ClearEvent | null {
    if (!this.active) return null;
    const piece = this.active;
    const tSpin = this.detectTSpin(piece);
    const cells = getPieceWorldCells(piece);

    let allAboveTop = true;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (c.y < BOARD_ROWS) {
        allAboveTop = false;
      }
      if (c.y >= 0 && c.y < TOTAL_ROWS && c.x >= 0 && c.x < BOARD_COLS) {
        this.grid[c.y][c.x] = piece.type;
      }
    }

    // Check cleared rows
    const clearedRows: number[] = [];
    for (let y = 0; y < TOTAL_ROWS; y++) {
      if (this.grid[y].every((cell) => cell !== null)) {
        clearedRows.push(y);
      }
    }

    const lineCount = clearedRows.length;
    if (lineCount > 0) {
      // Remove from top to bottom
      for (let i = clearedRows.length - 1; i >= 0; i--) {
        this.grid.splice(clearedRows[i], 1);
      }
      for (let i = 0; i < lineCount; i++) {
        this.grid.push(Array.from<PieceType | null>({ length: BOARD_COLS }).fill(null));
      }
    }

    const perfectClear =
      lineCount > 0 &&
      this.grid.every((row) => row.every((cell) => cell === null));

    let baseScore = 0;
    let isDifficult = false;
    let label = '';
    let sublabel = '';

    if (tSpin === 'full') {
      this.tSpinCount += 1;
      isDifficult = lineCount > 0;
      if (lineCount === 0) {
        baseScore = 400;
        label = 'T-SPIN';
      } else if (lineCount === 1) {
        baseScore = 800;
        label = 'T-SPIN SINGLE';
      } else if (lineCount === 2) {
        baseScore = 1200;
        label = 'T-SPIN DOUBLE';
      } else {
        baseScore = 1600;
        label = 'T-SPIN TRIPLE';
      }
    } else if (tSpin === 'mini') {
      this.tSpinCount += 1;
      isDifficult = lineCount > 0;
      if (lineCount === 0) {
        baseScore = 100;
        label = 'T-SPIN MINI';
      } else if (lineCount === 1) {
        baseScore = 200;
        label = 'T-SPIN MINI';
      } else {
        baseScore = 400;
        label = 'MINI DOUBLE';
      }
    } else if (lineCount === 1) {
      baseScore = 100;
      label = '';
    } else if (lineCount === 2) {
      baseScore = 300;
      label = 'DOUBLE';
    } else if (lineCount === 3) {
      baseScore = 500;
      label = 'TRIPLE';
    } else if (lineCount === 4) {
      baseScore = 800;
      isDifficult = true;
      this.tetrisCount += 1;
      label = 'TETRIS';
    }

    let b2bApplied = false;
    if (lineCount > 0) {
      this.combo += 1;
      if (isDifficult) {
        if (this.backToBack > 0) {
          baseScore = Math.round(baseScore * 1.5);
          b2bApplied = true;
        }
        this.backToBack += 1;
      } else {
        this.backToBack = 0;
      }
    } else {
      this.combo = -1;
    }

    const comboBonus = this.combo > 0 ? 50 * this.combo : 0;
    const pcBonus = perfectClear ? 2000 : 0;
    const scoreDelta = (baseScore + comboBonus + pcBonus) * this.level;
    this.score += scoreDelta;
    this.lines += lineCount;

    if (this.mode === GameMode.MARATHON) {
      this.level = Math.min(15, 1 + Math.floor(this.lines / 10));
    }

    const parts: string[] = [];
    if (b2bApplied) parts.push('BACK-TO-BACK');
    if (this.combo > 0) parts.push(`COMBO ×${this.combo + 1}`);
    if (perfectClear) {
      label = 'ALL CLEAR';
      parts.unshift(`+${scoreDelta.toLocaleString('id-ID')}`);
    } else if (scoreDelta > 0 && lineCount > 0) {
      parts.push(`+${scoreDelta.toLocaleString('id-ID')}`);
    }
    sublabel = parts.join(' · ');

    this.active = null;

    if (allAboveTop && lineCount === 0 && this.mode !== GameMode.ZEN) {
      this.toppedOut = true;
    } else if (allAboveTop && lineCount === 0 && this.mode === GameMode.ZEN) {
      this.clearBottomRowsForZen(4);
    }

    return {
      clearedRows,
      lineCount,
      tSpin,
      backToBack: b2bApplied,
      combo: Math.max(0, this.combo),
      perfectClear,
      scoreDelta,
      label,
      sublabel,
    };
  }

  getHighestRow(): number {
    for (let y = BOARD_ROWS - 1; y >= 0; y--) {
      for (let x = 0; x < BOARD_COLS; x++) {
        if (this.grid[y][x] !== null) return y + 1;
      }
    }
    return 0;
  }

  getDangerRatio(): number {
    const h = this.getHighestRow();
    return Math.max(0, Math.min(1, (h - 11) / 8));
  }

  getHiddenRowOffset(): number {
    return HIDDEN_ROWS;
  }
}
