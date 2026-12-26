import * as THREE from 'three';
import { KubusAudio } from './audio';
import {
  BOARD_W,
  CELL_SIZE,
  StudioRig,
  buildStudioScene,
  createBeveledCellGeometry,
  createCellInlayGeometry,
} from './sceneBuilder';
import { loadRecords, saveRecords } from './storage';
import { getGravityInterval, getPieceLocalCells, getPieceWorldCells, TetrisCore } from './tetrisCore';
import { THEMES } from './themes';
import {
  BOARD_COLS,
  BOARD_ROWS,
  CalloutData,
  CameraPreset,
  GameMode,
  GamePhase,
  GameSnapshot,
  PieceType,
  SPRINT_TARGET_LINES,
  StoredRecords,
  ThemeId,
} from './types';

// Pre-allocated scratch helpers to keep the render loop allocation-free
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();

const MAX_BOARD_INSTANCES = BOARD_COLS * BOARD_ROWS + 64; // board + active + hold + next
const MAX_SHARDS = 180;
const DUST_COUNT = 48;
const WELL_FLOOR_Y = 1.14;

const DAS_MS = 108;
const ARR_MS = 26;
const LOCK_DELAY_SEC = 0.52;
const MAX_LOCK_RESETS = 15;

interface Shard {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

export class KubusEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: GameSnapshot) => void;
  private onWebGLFail: () => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private rig!: StudioRig;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;

  // Instanced rendering pools
  private cellGeo!: THREE.ExtrudeGeometry;
  private inlayGeo!: THREE.ExtrudeGeometry;
  private cellMat!: THREE.MeshPhysicalMaterial;
  private inlayMat!: THREE.MeshStandardMaterial;
  private cellMesh!: THREE.InstancedMesh;
  private inlayMesh!: THREE.InstancedMesh;

  // Ghost preview (4 crisp wireframe/translucent blocks)
  private ghostMat!: THREE.MeshStandardMaterial;
  private ghostMesh!: THREE.InstancedMesh;

  // Row clear flash bar pool
  private flashPlanes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number }[] = [];

  // Particle shards pool
  private shards: Shard[] = [];
  private shardGeo!: THREE.BoxGeometry;
  private shardMat!: THREE.MeshStandardMaterial;
  private shardMesh!: THREE.InstancedMesh;

  // Ambient dust motes
  private dustPoints!: THREE.Points;
  private dustGeo!: THREE.BufferGeometry;
  private dustMat!: THREE.PointsMaterial;

  // Game logic & audio
  private core = new TetrisCore();
  private audio = new KubusAudio();
  private records: StoredRecords;

  private phase: GamePhase = GamePhase.TITLE;
  private mode: GameMode = GameMode.MARATHON;
  private elapsedMs = 0;
  private lastTime = 0;
  private clockSec = 0;
  private isNewRecord = false;
  private callout: CalloutData | null = null;
  private calloutSeq = 1;
  private calloutClearAt = 0;

  // Gameplay timing & juice
  private gravityTimer = 0;
  private lockTimer = 0;
  private lockResets = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private dropPunchY = 0;
  private softDropHeld = false;
  private leftHeld = false;
  private rightHeld = false;
  private dasTimer = 0;
  private arrTimer = 0;
  private activeDir: -1 | 0 | 1 = 0;
  private softDropTimer = 0;

  // Smooth camera state
  private camPos = new THREE.Vector3(0, 14.5, 31.5);
  private camLook = new THREE.Vector3(0, 10.6, 0);
  private lastSnapshotTime = 0;
  private prevLevel = 1;

  // Listeners bound for cleanup
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: GameSnapshot) => void,
    onWebGLFail: () => void,
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onWebGLFail = onWebGLFail;
    this.records = loadRecords();
    this.audio.setMuted(this.records.muted);
    this.audio.setMusicEnabled(this.records.musicEnabled);
    this.audio.setTheme(this.records.theme);

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handleBlurBound = this.clearHeldKeys.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.handleContextRestoredBound = () => {
      if (!this.disposed) this.startLoop();
    };

    if (!this.initThree()) {
      this.onWebGLFail();
      return;
    }

    this.core.loadAttractSculpture();
    this.emitSnapshot(true);

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.lastTime = performance.now();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initThree(): boolean {
    this.isSoftwareGl = this.detectSoftwareGl();
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return false;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    const isMobile =
      window.innerWidth < 820 || window.matchMedia?.('(pointer: coarse)').matches === true;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 180);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    const theme = THEMES[this.records.theme];
    this.rig = buildStudioScene(this.scene, this.renderer, theme, this.isSoftwareGl);

    // Block geometry & PBR materials
    this.cellGeo = createBeveledCellGeometry();
    this.inlayGeo = createCellInlayGeometry();

    this.cellMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: theme.blockRoughness,
      metalness: theme.blockMetalness,
      clearcoat: theme.blockClearcoat,
      clearcoatRoughness: theme.blockClearcoatRoughness,
      ior: theme.isCrystal ? 1.62 : 1.48,
      transparent: theme.isCrystal,
      opacity: theme.isCrystal ? 0.86 : 1,
    });

    this.inlayMat = new THREE.MeshStandardMaterial({
      color: theme.inlayColor,
      roughness: theme.inlayRoughness,
      metalness: theme.inlayMetalness,
    });

    this.cellMesh = new THREE.InstancedMesh(this.cellGeo, this.cellMat, MAX_BOARD_INSTANCES);
    this.cellMesh.castShadow = !this.isSoftwareGl;
    this.cellMesh.receiveShadow = true;
    this.cellMesh.frustumCulled = false;
    this.rig.boardGroup.add(this.cellMesh);

    this.inlayMesh = new THREE.InstancedMesh(this.inlayGeo, this.inlayMat, MAX_BOARD_INSTANCES);
    this.inlayMesh.frustumCulled = false;
    this.rig.boardGroup.add(this.inlayMesh);

    // Initialize instance colors once so Three.js creates instanceColor buffer
    for (let i = 0; i < MAX_BOARD_INSTANCES; i++) {
      this.cellMesh.setColorAt(i, _color.setHex(0xffffff));
    }

    // Ghost landing preview
    this.ghostMat = new THREE.MeshStandardMaterial({
      color: theme.accentColor,
      emissive: theme.accentColor,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.24,
      roughness: 0.4,
      metalness: 0.1,
      depthWrite: false,
    });
    this.ghostMesh = new THREE.InstancedMesh(this.cellGeo, this.ghostMat, 4);
    this.ghostMesh.frustumCulled = false;
    this.rig.boardGroup.add(this.ghostMesh);

    // Flash sweep planes for cleared rows
    const flashGeo = new THREE.PlaneGeometry(BOARD_W + 0.1, CELL_SIZE * 0.96);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff3d1,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(flashGeo, mat);
      mesh.visible = false;
      mesh.position.set(0, 0, 0.56);
      this.rig.boardGroup.add(mesh);
      this.flashPlanes.push({ mesh, mat, life: 0 });
    }

    // Shatter shards pool
    this.shardGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    this.shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.25,
    });
    this.shardMesh = new THREE.InstancedMesh(this.shardGeo, this.shardMat, MAX_SHARDS);
    this.shardMesh.frustumCulled = false;
    for (let i = 0; i < MAX_SHARDS; i++) {
      this.shards.push({
        active: false,
        px: 0, py: 0, pz: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        life: 0, maxLife: 1, size: 1,
        color: new THREE.Color(0xffffff),
      });
      this.shardMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.rig.boardGroup.add(this.shardMesh);

    // Ambient studio dust motes
    const positions = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 28;
      positions[i * 3 + 1] = Math.random() * 24 + 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16 - 2;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: theme.accentColor,
      size: 0.14,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.scene.add(this.dustPoints);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    return true;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt, now);
      this.syncInstances();
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  // ---- Public UI / Control API ----

  startGame(mode?: GameMode): void {
    this.audio.unlock();
    if (mode) this.mode = mode;
    this.core.reset(this.mode);
    this.phase = GamePhase.PLAYING;
    this.elapsedMs = 0;
    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.prevLevel = 1;
    this.isNewRecord = false;
    this.callout = null;
    this.clearHeldKeys();
    this.renderer.shadowMap.needsUpdate = true;
    this.audio.playRotate();
    this.emitSnapshot(true);
  }

  setMode(mode: GameMode): void {
    this.mode = mode;
    this.emitSnapshot(true);
  }

  togglePause(): void {
    if (this.phase === GamePhase.PLAYING) {
      this.phase = GamePhase.PAUSED;
      this.clearHeldKeys();
      this.emitSnapshot(true);
    } else if (this.phase === GamePhase.PAUSED) {
      this.phase = GamePhase.PLAYING;
      this.lastTime = performance.now();
      this.emitSnapshot(true);
    }
  }

  returnToTitle(): void {
    this.phase = GamePhase.TITLE;
    this.clearHeldKeys();
    this.core.loadAttractSculpture();
    this.callout = null;
    this.emitSnapshot(true);
  }

  setTheme(themeId: ThemeId): void {
    this.records.theme = themeId;
    saveRecords(this.records);
    const theme = THEMES[themeId];
    this.audio.setTheme(themeId);
    this.rig.updateThemeTextures(theme);

    this.cellMat.roughness = theme.blockRoughness;
    this.cellMat.metalness = theme.blockMetalness;
    this.cellMat.clearcoat = theme.blockClearcoat;
    this.cellMat.clearcoatRoughness = theme.blockClearcoatRoughness;
    this.cellMat.ior = theme.isCrystal ? 1.62 : 1.48;
    this.cellMat.transparent = theme.isCrystal;
    this.cellMat.opacity = theme.isCrystal ? 0.86 : 1;
    this.cellMat.needsUpdate = true;

    this.inlayMat.color.set(theme.inlayColor);
    this.inlayMat.roughness = theme.inlayRoughness;
    this.inlayMat.metalness = theme.inlayMetalness;

    this.dustMat.color.set(theme.accentColor);
    this.renderer.shadowMap.needsUpdate = true;
    this.emitSnapshot(true);
  }

  setCameraPreset(preset: CameraPreset): void {
    this.records.camera = preset;
    saveRecords(this.records);
    this.emitSnapshot(true);
  }

  toggleMute(): void {
    this.audio.unlock();
    this.records.muted = !this.records.muted;
    this.audio.setMuted(this.records.muted);
    saveRecords(this.records);
    this.emitSnapshot(true);
  }

  toggleMusic(): void {
    this.audio.unlock();
    this.records.musicEnabled = !this.records.musicEnabled;
    this.audio.setMusicEnabled(this.records.musicEnabled);
    saveRecords(this.records);
    this.emitSnapshot(true);
  }

  // Touch / on-screen action helpers
  actionLeft(): void {
    if (this.phase !== GamePhase.PLAYING) return;
    this.audio.unlock();
    if (this.core.move(-1, 0)) {
      this.onMoveSuccess();
      this.audio.playMove();
    }
  }

  actionRight(): void {
    if (this.phase !== GamePhase.PLAYING) return;
    this.audio.unlock();
    if (this.core.move(1, 0)) {
      this.onMoveSuccess();
      this.audio.playMove();
    }
  }

  actionRotate(dir: 1 | -1 | 2 = 1): void {
    if (this.phase !== GamePhase.PLAYING) return;
    this.audio.unlock();
    if (this.core.rotate(dir)) {
      this.onMoveSuccess();
      this.audio.playRotate();
    }
  }

  actionSoftDrop(): void {
    if (this.phase !== GamePhase.PLAYING) return;
    this.audio.unlock();
    if (this.core.move(0, -1)) {
      this.core.score += 1;
      this.gravityTimer = 0;
      this.audio.playSoftDrop();
      this.emitSnapshot(false);
    }
  }

  actionHardDrop(): void {
    if (this.phase !== GamePhase.PLAYING || !this.core.active) return;
    this.audio.unlock();
    const dist = this.core.hardDropDistance();
    if (dist > 0) {
      this.core.active.y -= dist;
      this.core.score += dist * 2;
      this.core.active.lastMoveWasRotate = false;
    }
    this.dropPunchY = -0.34;
    this.shakeIntensity = Math.min(0.6, this.shakeIntensity + 0.14 + dist * 0.01);
    this.hitstopTimer = 0.032;
    this.audio.playHardDrop();
    this.spawnDropDust();
    this.finalizeLock();
  }

  setLeftHeld(held: boolean): void {
    if (held) {
      if (this.phase !== GamePhase.PLAYING) return;
      this.audio.unlock();
      if (!this.leftHeld) {
        this.leftHeld = true;
        this.activeDir = -1;
        this.dasTimer = 0;
        this.arrTimer = 0;
        this.actionLeft();
      }
    } else {
      this.leftHeld = false;
      this.activeDir = this.rightHeld ? 1 : 0;
      this.dasTimer = 0;
    }
  }

  setRightHeld(held: boolean): void {
    if (held) {
      if (this.phase !== GamePhase.PLAYING) return;
      this.audio.unlock();
      if (!this.rightHeld) {
        this.rightHeld = true;
        this.activeDir = 1;
        this.dasTimer = 0;
        this.arrTimer = 0;
        this.actionRight();
      }
    } else {
      this.rightHeld = false;
      this.activeDir = this.leftHeld ? -1 : 0;
      this.dasTimer = 0;
    }
  }

  setSoftDropHeld(held: boolean): void {
    if (held) {
      if (this.phase !== GamePhase.PLAYING) return;
      this.audio.unlock();
      if (!this.softDropHeld) {
        this.softDropHeld = true;
        this.softDropTimer = 0;
        this.actionSoftDrop();
      }
    } else {
      this.softDropHeld = false;
      this.softDropTimer = 0;
    }
  }

  actionHold(): void {
    if (this.phase !== GamePhase.PLAYING) return;
    this.audio.unlock();
    if (this.core.holdCurrent()) {
      this.lockTimer = 0;
      this.lockResets = 0;
      this.gravityTimer = 0;
      this.audio.playHold();
      this.emitSnapshot(true);
    }
  }

  // ---- Input Handling ----

  private clearHeldKeys(): void {
    this.leftHeld = false;
    this.rightHeld = false;
    this.softDropHeld = false;
    this.activeDir = 0;
    this.dasTimer = 0;
    this.arrTimer = 0;
    this.softDropTimer = 0;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;

    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowDown' ||
      code === 'ArrowUp' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase === GamePhase.TITLE) {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (this.phase === GamePhase.GAME_OVER || this.phase === GamePhase.VICTORY) {
      if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
      return;
    }

    if (this.phase !== GamePhase.PLAYING) return;
    if (e.repeat) return;

    this.audio.unlock();

    if (code === 'ArrowLeft') {
      this.leftHeld = true;
      this.activeDir = -1;
      this.dasTimer = 0;
      this.arrTimer = 0;
      this.actionLeft();
    } else if (code === 'ArrowRight') {
      this.rightHeld = true;
      this.activeDir = 1;
      this.dasTimer = 0;
      this.arrTimer = 0;
      this.actionRight();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.softDropHeld = true;
      this.softDropTimer = 0;
      this.actionSoftDrop();
    } else if (code === 'ArrowUp' || code === 'KeyX' || code === 'KeyW') {
      this.actionRotate(1);
    } else if (code === 'KeyZ' || code === 'ControlLeft' || code === 'ControlRight') {
      this.actionRotate(-1);
    } else if (code === 'KeyA') {
      this.actionRotate(2);
    } else if (code === 'Space') {
      this.actionHardDrop();
    } else if (code === 'KeyC' || code === 'ShiftLeft' || code === 'ShiftRight') {
      this.actionHold();
    } else if (code === 'KeyR') {
      this.startGame();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const code = e.code;
    if (code === 'ArrowLeft') {
      this.leftHeld = false;
      this.activeDir = this.rightHeld ? 1 : 0;
      this.dasTimer = 0;
    } else if (code === 'ArrowRight') {
      this.rightHeld = false;
      this.activeDir = this.leftHeld ? -1 : 0;
      this.dasTimer = 0;
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.softDropHeld = false;
    }
  }

  private onMoveSuccess(): void {
    if (this.core.isGrounded() && this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimer = 0;
      this.lockResets += 1;
    }
  }

  private finalizeLock(): void {
    // Capture row colors before core removes cleared rows
    const rowColors: Map<number, string[]> = new Map();
    const theme = THEMES[this.records.theme];
    if (this.core.active) {
      const cells = getPieceWorldCells(this.core.active);
      // temporarily compute row fills
      const tempRows = new Set<number>();
      for (const c of cells) {
        if (c.y >= 0 && c.y < BOARD_ROWS) tempRows.add(c.y);
      }
      for (const ry of tempRows) {
        const list: string[] = [];
        for (let x = 0; x < BOARD_COLS; x++) {
          const t = this.core.grid[ry][x];
          list.push(theme.pieces[t ?? this.core.active.type].color);
        }
        rowColors.set(ry, list);
      }
    }

    const ev = this.core.lockActive();
    if (!ev) return;
    this.renderer.shadowMap.needsUpdate = true;

    if (ev.lineCount > 0) {
      // Trigger flash sweep + flying 3D shard burst
      ev.clearedRows.forEach((ry, idx) => {
        if (idx < this.flashPlanes.length) {
          const fp = this.flashPlanes[idx];
          fp.mesh.position.y = WELL_FLOOR_Y + ry * CELL_SIZE + CELL_SIZE / 2;
          fp.mesh.visible = true;
          fp.mat.opacity = 0.92;
          fp.life = 0.36;
        }
        const colors = rowColors.get(ry);
        this.spawnRowShards(ry, colors ?? null);
      });

      this.hitstopTimer = ev.lineCount >= 4 ? 0.068 : 0.036;
      this.shakeIntensity = Math.min(0.75, this.shakeIntensity + ev.lineCount * 0.11);
      this.audio.playLineClear(ev.lineCount, ev.combo, ev.tSpin !== 'none', ev.perfectClear);

      if (ev.label || ev.combo > 0) {
        this.callout = {
          id: this.calloutSeq++,
          title: ev.label || `COMBO ×${ev.combo + 1}`,
          subtitle: ev.sublabel || `+${ev.scoreDelta.toLocaleString('id-ID')}`,
          accent: ev.lineCount >= 4 || ev.perfectClear ? '#f5cf6e' : theme.accentColor,
        };
        this.calloutClearAt = this.clockSec + 1.35;
      }

      if (this.core.level > this.prevLevel) {
        this.prevLevel = this.core.level;
        this.audio.playLevelUp();
      }

      if (this.mode === GameMode.ZEN) {
        this.records.zenTotalLines += ev.lineCount;
        saveRecords(this.records);
      }
    } else if (ev.tSpin !== 'none') {
      this.audio.playRotate();
      this.callout = {
        id: this.calloutSeq++,
        title: ev.label,
        subtitle: ev.scoreDelta > 0 ? `+${ev.scoreDelta.toLocaleString('id-ID')}` : '',
        accent: theme.accentColor,
      };
      this.calloutClearAt = this.clockSec + 1.1;
    } else {
      this.audio.playLock();
    }

    // Check Sprint Victory
    if (this.mode === GameMode.SPRINT && this.core.lines >= SPRINT_TARGET_LINES) {
      this.phase = GamePhase.VICTORY;
      this.audio.playVictory();
      if (this.records.sprintBestMs === null || this.elapsedMs < this.records.sprintBestMs) {
        this.records.sprintBestMs = Math.round(this.elapsedMs);
        this.isNewRecord = true;
        saveRecords(this.records);
      }
      this.clearHeldKeys();
      this.emitSnapshot(true);
      return;
    }

    // Check Game Over
    if (this.core.toppedOut) {
      this.triggerGameOver();
      return;
    }

    // Spawn next piece
    if (!this.core.spawnNext()) {
      this.triggerGameOver();
      return;
    }

    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.emitSnapshot(true);
  }

  private triggerGameOver(): void {
    this.phase = GamePhase.GAME_OVER;
    this.audio.playGameOver();
    if (this.mode === GameMode.MARATHON && this.core.score > this.records.marathonBestScore) {
      this.records.marathonBestScore = this.core.score;
      this.isNewRecord = true;
      saveRecords(this.records);
    }
    this.clearHeldKeys();
    this.emitSnapshot(true);
  }

  // ---- Particle Effects ----

  private spawnRowShards(rowY: number, colors: string[] | null): void {
    const theme = THEMES[this.records.theme];
    const wy = WELL_FLOOR_Y + rowY * CELL_SIZE + CELL_SIZE / 2;
    let spawned = 0;
    for (let i = 0; i < MAX_SHARDS && spawned < 34; i++) {
      const s = this.shards[i];
      if (s.active) continue;
      const col = Math.floor(Math.random() * BOARD_COLS);
      s.active = true;
      s.px = (col - BOARD_COLS / 2 + 0.5) * CELL_SIZE + (Math.random() - 0.5) * 0.4;
      s.py = wy + (Math.random() - 0.5) * 0.4;
      s.pz = 0.25 + Math.random() * 0.45;
      s.vx = (s.px * 0.9) + (Math.random() - 0.5) * 6;
      s.vy = 2.8 + Math.random() * 7.5;
      s.vz = 2.4 + Math.random() * 5.8;
      s.rx = Math.random() * Math.PI;
      s.ry = Math.random() * Math.PI;
      s.rz = Math.random() * Math.PI;
      s.vrx = (Math.random() - 0.5) * 14;
      s.vry = (Math.random() - 0.5) * 14;
      s.vrz = (Math.random() - 0.5) * 14;
      s.maxLife = 0.72 + Math.random() * 0.45;
      s.life = s.maxLife;
      s.size = 0.65 + Math.random() * 0.85;
      const hex = colors ? colors[col] : theme.accentColor;
      s.color.set(hex);
      spawned += 1;
    }
  }

  private spawnDropDust(): void {
    if (!this.core.active) return;
    const theme = THEMES[this.records.theme];
    const hex = theme.pieces[this.core.active.type].accent;
    const cells = getPieceWorldCells(this.core.active);
    let spawned = 0;
    for (const c of cells) {
      if (c.y < 0 || c.y >= BOARD_ROWS) continue;
      for (let i = 0; i < MAX_SHARDS && spawned < 10; i++) {
        const s = this.shards[i];
        if (s.active) continue;
        s.active = true;
        s.px = (c.x - BOARD_COLS / 2 + 0.5) * CELL_SIZE;
        s.py = WELL_FLOOR_Y + c.y * CELL_SIZE + 0.1;
        s.pz = 0.55;
        s.vx = (Math.random() - 0.5) * 4.5;
        s.vy = 1.2 + Math.random() * 2.5;
        s.vz = 1.0 + Math.random() * 2.5;
        s.rx = Math.random() * Math.PI;
        s.ry = Math.random() * Math.PI;
        s.rz = 0;
        s.vrx = (Math.random() - 0.5) * 9;
        s.vry = (Math.random() - 0.5) * 9;
        s.vrz = 0;
        s.maxLife = 0.34;
        s.life = 0.34;
        s.size = 0.42;
        s.color.set(hex);
        spawned += 1;
        break;
      }
    }
  }

  // ---- Per-frame Simulation Update ----

  private update(dt: number, now: number): void {
    this.clockSec += dt;

    // Hitstop freeze strictly for heavy impact juice
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    } else if (this.phase === GamePhase.PLAYING) {
      this.elapsedMs += dt * 1000;
      this.updateGameplay(dt);
    }

    // Clear expired callout
    if (this.callout && this.clockSec >= this.calloutClearAt) {
      this.callout = null;
      this.emitSnapshot(true);
    }

    // Danger bar gentle warmth pulse when stack rises high
    const danger = this.phase === GamePhase.PLAYING ? this.core.getDangerRatio() : 0;
    const dangerGlow = danger > 0.2 ? 0.35 + danger * 1.4 : 0.18;
    this.rig.dangerBarMaterial.emissiveIntensity = THREE.MathUtils.damp(
      this.rig.dangerBarMaterial.emissiveIntensity,
      dangerGlow,
      6,
      dt,
    );
    this.rig.dangerBarMaterial.color.set(danger > 0.55 ? '#ef5d47' : THEMES[this.records.theme].accentColor);
    this.rig.dangerBarMaterial.emissive.set(danger > 0.55 ? '#ef5d47' : THEMES[this.records.theme].accentColor);

    // Cabinet punch rebound & micro-shake decay
    this.dropPunchY = THREE.MathUtils.damp(this.dropPunchY, 0, 18, dt);
    this.rig.boardGroup.position.y = this.dropPunchY;
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 11, dt);

    // Update flash planes
    for (const fp of this.flashPlanes) {
      if (fp.life > 0) {
        fp.life = Math.max(0, fp.life - dt);
        const t = fp.life / 0.36;
        fp.mat.opacity = t * 0.92;
        fp.mesh.scale.y = 0.8 + (1 - t) * 0.9;
        if (fp.life <= 0) fp.mesh.visible = false;
      }
    }

    // Update shards physics
    for (let i = 0; i < MAX_SHARDS; i++) {
      const s = this.shards[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      s.vy -= 18 * dt;
      s.px += s.vx * dt;
      s.py += s.vy * dt;
      s.pz += s.vz * dt;
      if (s.py < 0.15) {
        s.py = 0.15;
        s.vy *= -0.35;
        s.vx *= 0.72;
        s.vz *= 0.72;
      }
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;
    }

    // Gentle upward studio dust drift
    const posAttr = this.dustGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < DUST_COUNT; i++) {
      arr[i * 3 + 1] += dt * (0.14 + (i % 5) * 0.03);
      arr[i * 3] += Math.sin(this.clockSec * 0.35 + i) * dt * 0.06;
      if (arr[i * 3 + 1] > 26) arr[i * 3 + 1] = 1;
    }
    posAttr.needsUpdate = true;

    // Smooth 2-column camera choreography: big board hugging the left edge, SKOR/SIMPAN/BERIKUT crisp on the right
    const aspect = Math.max(0.45, this.camera.aspect);
    const widthDist = 22.8 / aspect;
    const baseZ = Math.min(48, Math.max(30.2, widthDist));
    const isPortrait = aspect < 0.95;
    const centerX = 1.5;
    const portraitLift = isPortrait ? THREE.MathUtils.clamp((0.95 - aspect) * 6.8, 0, 2.7) : 0;

    if (this.phase === GamePhase.TITLE) {
      const sway = Math.sin(this.clockSec * 0.32) * (isPortrait ? 0.7 : 1.8);
      _camTargetPos.set(centerX + sway, 11.8 - portraitLift * 0.4 + Math.sin(this.clockSec * 0.22) * 0.3, baseZ + 0.6);
      _camLookAt.set(centerX, 10.9 - portraitLift * 0.85, 0);
    } else {
      // Rock-solid locked camera during gameplay so every move feels instant
      const baseLookY = 10.9 - portraitLift;
      if (this.records.camera === CameraPreset.ANGLE) {
        _camTargetPos.set(centerX + 4.4, 13.4 - portraitLift * 0.35, baseZ + 0.6);
        _camLookAt.set(centerX + 0.1, baseLookY, 0);
      } else if (this.records.camera === CameraPreset.HIGH) {
        _camTargetPos.set(centerX, 20.4 - portraitLift * 0.2, baseZ - 0.5);
        _camLookAt.set(centerX, baseLookY - 0.4, 0);
      } else {
        _camTargetPos.set(centerX, 11.6 - portraitLift * 0.4, baseZ);
        _camLookAt.set(centerX, baseLookY, 0);
      }
    }

    const dampK = this.isSoftwareGl ? 10 : 5.5;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _camTargetPos.x, dampK, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _camTargetPos.y, dampK, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _camTargetPos.z, dampK, dt);
    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _camLookAt.x, dampK, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _camLookAt.y, dampK, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _camLookAt.z, dampK, dt);

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    this.camera.lookAt(this.camLook);

    // Update in-world 3D scoreboard plaque (memoized inside rig)
    const activeTheme = THEMES[this.records.theme];
    const totalSec = Math.max(0, this.elapsedMs / 1000);
    const sprintClock = `${Math.floor(totalSec / 60)}:${Math.floor(totalSec % 60)
      .toString()
      .padStart(2, '0')}.${Math.floor((totalSec * 10) % 10)}`;
    if (this.mode === GameMode.SPRINT) {
      this.rig.updateScoreboard(
        'WAKTU',
        sprintClock,
        `${this.core.lines}/${SPRINT_TARGET_LINES}`,
        'TERBAIK',
        this.records.sprintBestMs !== null
          ? `${Math.floor(this.records.sprintBestMs / 60000)}:${Math.floor((this.records.sprintBestMs / 1000) % 60)
              .toString()
              .padStart(2, '0')}`
          : '—',
        activeTheme,
      );
    } else if (this.mode === GameMode.ZEN) {
      this.rig.updateScoreboard(
        'SKOR',
        this.core.score.toLocaleString('id-ID'),
        `${this.core.lines}`,
        'MODE',
        'ZEN',
        activeTheme,
      );
    } else {
      this.rig.updateScoreboard(
        'SKOR',
        this.core.score.toLocaleString('id-ID'),
        `${this.core.lines}`,
        'LEVEL',
        `${this.core.level}`,
        activeTheme,
      );
    }

    // Throttled timer snapshot for Sprint / live clock
    if (this.phase === GamePhase.PLAYING && now - this.lastSnapshotTime > 95) {
      this.emitSnapshot(false);
    }
  }

  private updateGameplay(dt: number): void {
    // Horizontal DAS / ARR
    if (this.activeDir !== 0) {
      this.dasTimer += dt * 1000;
      if (this.dasTimer >= DAS_MS) {
        this.arrTimer += dt * 1000;
        while (this.arrTimer >= ARR_MS) {
          this.arrTimer -= ARR_MS;
          if (this.core.move(this.activeDir, 0)) {
            this.onMoveSuccess();
            this.audio.playMove();
          } else {
            break;
          }
        }
      }
    }

    // Soft drop continuous rapid fall while Down button or key is held
    if (this.softDropHeld) {
      this.softDropTimer += dt;
      while (this.softDropTimer >= 0.026) {
        this.softDropTimer -= 0.026;
        if (this.core.move(0, -1)) {
          this.core.score += 1;
          this.gravityTimer = 0;
          this.audio.playSoftDrop();
          this.emitSnapshot(false);
        } else {
          this.softDropTimer = 0;
          break;
        }
      }
    }

    // Gravity fall
    const interval = getGravityInterval(this.core.level, this.mode);
    this.gravityTimer += dt;
    while (this.gravityTimer >= interval) {
      this.gravityTimer -= interval;
      if (!this.core.move(0, -1)) {
        break;
      }
    }

    // Lock delay when resting on stack/floor
    if (this.core.isGrounded()) {
      this.lockTimer += dt;
      if (this.lockTimer >= LOCK_DELAY_SEC) {
        this.finalizeLock();
      }
    } else {
      this.lockTimer = 0;
    }
  }

  // ---- Zero-Allocation InstancedMesh Synchronization ----

  private syncInstances(): void {
    const theme = THEMES[this.records.theme];
    let idx = 0;

    const placeCell = (wx: number, wy: number, wz: number, sc: number, type: PieceType, dim = false) => {
      if (idx >= MAX_BOARD_INSTANCES) return;
      _pos.set(wx, wy, wz);
      _quat.identity();
      _scale.setScalar(sc);
      _mat4.compose(_pos, _quat, _scale);
      this.cellMesh.setMatrixAt(idx, _mat4);

      const spec = theme.pieces[type];
      _color.set(spec.color);
      if (dim) _color.multiplyScalar(0.55);
      this.cellMesh.setColorAt(idx, _color);

      // Stepped front inlay cap
      _pos.set(wx, wy, wz + 0.42 * sc);
      _scale.setScalar(sc * (theme.isKeycap ? 1.05 : 0.92));
      _mat4.compose(_pos, _quat, _scale);
      this.inlayMesh.setMatrixAt(idx, _mat4);
      idx += 1;
    };

    // 1. Locked board grid cells
    for (let y = 0; y < BOARD_ROWS; y++) {
      for (let x = 0; x < BOARD_COLS; x++) {
        const cell = this.core.grid[y][x];
        if (!cell) continue;
        const wx = (x - BOARD_COLS / 2 + 0.5) * CELL_SIZE;
        const wy = WELL_FLOOR_Y + y * CELL_SIZE + CELL_SIZE / 2;
        placeCell(wx, wy, 0.02, 1.0, cell, false);
      }
    }

    // 2. Active falling piece
    if (this.core.active) {
      const cells = getPieceWorldCells(this.core.active);
      const bobY = this.phase === GamePhase.TITLE ? Math.sin(this.clockSec * 1.4) * 0.28 : 0;
      for (const c of cells) {
        if (c.y >= BOARD_ROWS + 1 || c.y < 0) continue;
        const wx = (c.x - BOARD_COLS / 2 + 0.5) * CELL_SIZE;
        const wy = WELL_FLOOR_Y + c.y * CELL_SIZE + CELL_SIZE / 2 + bobY;
        placeCell(wx, wy, 0.06, 1.01, this.core.active.type, false);
      }
    }

    // 3. Held 3D miniature piece on the left physical pedestal
    if (this.core.hold) {
      this.placePreviewPiece(this.core.hold, this.rig.holdAnchor, 0.62, !this.core.canHold, placeCell);
    }

    // 4. Next 3 pieces on the right physical rack
    for (let n = 0; n < 3; n++) {
      const p = this.core.queue[n];
      if (!p) continue;
      this.placePreviewPiece(p, this.rig.nextAnchors[n], n === 0 ? 0.6 : 0.54, false, placeCell);
    }

    this.cellMesh.count = idx;
    this.inlayMesh.count = idx;
    this.cellMesh.instanceMatrix.needsUpdate = true;
    this.inlayMesh.instanceMatrix.needsUpdate = true;
    if (this.cellMesh.instanceColor) this.cellMesh.instanceColor.needsUpdate = true;

    // 5. Ghost landing preview
    let gCount = 0;
    if (this.phase === GamePhase.PLAYING && this.core.active) {
      const ghostY = this.core.getGhostY();
      if (ghostY !== this.core.active.y) {
        const local = getPieceLocalCells(this.core.active.type, this.core.active.rotation);
        const spec = theme.pieces[this.core.active.type];
        this.ghostMat.color.set(spec.accent);
        this.ghostMat.emissive.set(spec.color);
        for (let i = 0; i < local.length; i++) {
          const cx = this.core.active.x + local[i].x;
          const cy = ghostY + local[i].y;
          if (cy < 0 || cy >= BOARD_ROWS) continue;
          _pos.set(
            (cx - BOARD_COLS / 2 + 0.5) * CELL_SIZE,
            WELL_FLOOR_Y + cy * CELL_SIZE + CELL_SIZE / 2,
            0.0,
          );
          _quat.identity();
          _scale.setScalar(0.95);
          _mat4.compose(_pos, _quat, _scale);
          this.ghostMesh.setMatrixAt(gCount++, _mat4);
        }
      }
    }
    this.ghostMesh.count = gCount;
    this.ghostMesh.instanceMatrix.needsUpdate = true;

    // 6. Active shatter shards
    let sCount = 0;
    for (let i = 0; i < MAX_SHARDS; i++) {
      const s = this.shards[i];
      if (!s.active) continue;
      const ratio = Math.max(0.01, s.life / s.maxLife);
      _pos.set(s.px, s.py, s.pz);
      _euler.set(s.rx, s.ry, s.rz);
      _quat.setFromEuler(_euler);
      _scale.setScalar(s.size * ratio);
      _mat4.compose(_pos, _quat, _scale);
      this.shardMesh.setMatrixAt(sCount, _mat4);
      this.shardMesh.setColorAt(sCount, s.color);
      sCount += 1;
    }
    this.shardMesh.count = sCount;
    this.shardMesh.instanceMatrix.needsUpdate = true;
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;
  }

  private placePreviewPiece(
    type: PieceType,
    anchor: THREE.Vector3,
    sc: number,
    dim: boolean,
    placeFn: (wx: number, wy: number, wz: number, sc: number, type: PieceType, dim: boolean) => void,
  ): void {
    const local = getPieceLocalCells(type, 0);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const c of local) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const hoverY = Math.sin(this.clockSec * 1.9 + anchor.y) * 0.06;
    for (const c of local) {
      placeFn(
        anchor.x + (c.x - cx) * sc,
        anchor.y + (c.y - cy) * sc + hoverY,
        anchor.z,
        sc,
        type,
        dim,
      );
    }
  }

  private emitSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastSnapshotTime < 85) return;
    this.lastSnapshotTime = now;

    this.onSnapshot({
      phase: this.phase,
      mode: this.mode,
      score: this.core.score,
      lines: this.core.lines,
      level: this.core.level,
      combo: Math.max(0, this.core.combo),
      backToBack: this.core.backToBack,
      elapsedMs: this.elapsedMs,
      tetrisCount: this.core.tetrisCount,
      tSpinCount: this.core.tSpinCount,
      bestScore: this.records.marathonBestScore,
      bestSprintMs: this.records.sprintBestMs,
      zenTotalLines: this.records.zenTotalLines,
      isNewRecord: this.isNewRecord,
      theme: this.records.theme,
      camera: this.records.camera,
      muted: this.records.muted,
      musicEnabled: this.records.musicEnabled,
      callout: this.callout,
      dangerRatio: this.phase === GamePhase.PLAYING ? this.core.getDangerRatio() : 0,
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const isMobile =
      window.innerWidth < 820 || window.matchMedia?.('(pointer: coarse)').matches === true;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2),
    );
  }

  dispose(): void {
    this.disposed = true;
    this.stopLoop();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);
    }
    this.audio.dispose();
    if (this.rig) this.rig.dispose();
    if (this.cellGeo) this.cellGeo.dispose();
    if (this.inlayGeo) this.inlayGeo.dispose();
    if (this.cellMat) this.cellMat.dispose();
    if (this.inlayMat) this.inlayMat.dispose();
    if (this.ghostMat) this.ghostMat.dispose();
    if (this.shardGeo) this.shardGeo.dispose();
    if (this.shardMat) this.shardMat.dispose();
    if (this.dustGeo) this.dustGeo.dispose();
    if (this.dustMat) this.dustMat.dispose();
    this.flashPlanes.forEach((fp) => {
      fp.mat.dispose();
      fp.mesh.geometry.dispose();
    });
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
