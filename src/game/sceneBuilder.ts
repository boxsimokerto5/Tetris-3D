import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { ThemePalette } from './themes';
import { BOARD_COLS, BOARD_ROWS } from './types';

export const CELL_SIZE = 1.0;
export const BOARD_W = BOARD_COLS * CELL_SIZE; // 10
export const BOARD_H = BOARD_ROWS * CELL_SIZE; // 20
export const WELL_DEPTH = 1.15;

export function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = Math.min(radius, h * 0.45);
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

export function createBeveledCellGeometry(): THREE.ExtrudeGeometry {
  const shape = createRoundedSquareShape(0.84, 0.13);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.68,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export function createCellInlayGeometry(): THREE.ExtrudeGeometry {
  const shape = createRoundedSquareShape(0.46, 0.08);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export function createGridBackplateTexture(theme: ThemePalette, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = theme.backplateBg;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical warm-cool tonal vignette for spatial depth
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.035)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const cellW = w / BOARD_COLS;
  const cellH = h / BOARD_ROWS;

  // Fine stone/slate grain dots
  ctx.fillStyle = 'rgba(255,255,255,0.014)';
  for (let i = 0; i < 4000; i++) {
    const gx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const gy = (Math.sin(i * 78.233) * 19341.1234) % 1;
    ctx.fillRect(Math.abs(gx) * w, Math.abs(gy) * h, 2, 2);
  }

  // Subtle alternating vertical lanes for instant column reading
  for (let c = 0; c < BOARD_COLS; c++) {
    if (c % 2 === 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.018)';
      ctx.fillRect(c * cellW, 0, cellW, h);
    }
  }

  // Gridlines
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.backplateLine;
  for (let c = 1; c < BOARD_COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cellW, 0);
    ctx.lineTo(c * cellW, h);
    ctx.stroke();
  }
  for (let r = 1; r < BOARD_ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * cellH);
    ctx.lineTo(w, r * cellH);
    ctx.stroke();
  }

  // Major intersection crosshairs every 2 cols / 5 rows
  ctx.strokeStyle = theme.backplateMajorLine;
  ctx.lineWidth = 3;
  for (let c = 2; c < BOARD_COLS; c += 2) {
    for (let r = 5; r < BOARD_ROWS; r += 5) {
      const cx = c * cellW;
      const cy = r * cellH;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();
    }
  }

  // Subtle spawn ceiling guide at row 18 (2 rows from top)
  ctx.strokeStyle = theme.accentColor;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(16, 2 * cellH);
  ctx.lineTo(w - 16, 2 * cellH);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodTexture(baseColor: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic wood/mineral streaks
  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * size;
    const alpha = 0.025 + Math.abs(Math.sin(i * 0.7)) * 0.04;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(0,0,0,${alpha})` : `rgba(255,240,220,${alpha * 0.55})`;
    ctx.lineWidth = 1.5 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 64) {
      const wave = Math.sin(x * 0.015 + i * 0.4) * 3.5;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.52, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createNameplateTexture(label: string, textColor: string, lineColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = lineColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, 104);
  ctx.lineTo(472, 104);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = textColor;
  ctx.font = '700 56px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface StudioRig {
  boardGroup: THREE.Group;
  frameMaterial: THREE.MeshStandardMaterial;
  trimMaterial: THREE.MeshStandardMaterial;
  tableMaterial: THREE.MeshStandardMaterial;
  backplateMaterial: THREE.MeshStandardMaterial;
  dangerBarMaterial: THREE.MeshStandardMaterial;
  holdPlateMaterial: THREE.MeshBasicMaterial;
  nextPlateMaterial: THREE.MeshBasicMaterial;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  softbox: THREE.RectAreaLight | null;
  holdAnchor: THREE.Vector3;
  nextAnchors: THREE.Vector3[];
  updateScoreboard: (
    primaryLabel: string,
    primaryValue: string,
    linesValue: string,
    bottomLabel: string,
    bottomValue: string,
    theme: ThemePalette,
  ) => void;
  updateThemeTextures: (theme: ThemePalette) => void;
  dispose: () => void;
}

export function buildStudioScene(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  theme: ThemePalette,
  isSoftwareGl: boolean,
): StudioRig {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Studio IBL reflections on every device
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  scene.background = new THREE.Color(theme.backgroundHex);
  scene.fog = new THREE.FogExp2(theme.fogHex, theme.fogDensity);

  // Detect narrow/coarse mobile devices to keep framerate silky 60fps
  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth < 820 || window.matchMedia?.('(pointer: coarse)').matches === true);

  // 3-point warm/cool studio lighting rig (<= 3 lights, 1 shadow caster)
  const keyLight = new THREE.DirectionalLight(theme.keyLightColor, theme.keyLightIntensity);
  keyLight.position.set(14, 26, 20);
  keyLight.castShadow = !isSoftwareGl;
  const shadowSize = isMobile ? 512 : 1024;
  keyLight.shadow.mapSize.width = shadowSize;
  keyLight.shadow.mapSize.height = shadowSize;
  keyLight.shadow.camera.left = -16;
  keyLight.shadow.camera.right = 16;
  keyLight.shadow.camera.top = 26;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.camera.near = 4;
  keyLight.shadow.camera.far = 55;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  keyLight.target.position.set(0, 10, 0);
  scene.add(keyLight);
  scene.add(keyLight.target);

  const hemiLight = new THREE.HemisphereLight(
    theme.hemiSkyColor,
    theme.hemiGroundColor,
    theme.hemiIntensity,
  );
  hemiLight.position.set(0, 35, 0);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(theme.rimLightColor, theme.rimLightIntensity);
  rimLight.position.set(-14, 18, -16);
  scene.add(rimLight);

  let softbox: THREE.RectAreaLight | null = null;
  if (!isSoftwareGl && !isMobile) {
    RectAreaLightUniformsLib.init();
    softbox = new THREE.RectAreaLight(0xfff4e6, 2.1, 14, 10);
    softbox.position.set(9, 15, 16);
    softbox.lookAt(0, 10, 0);
    scene.add(softbox);
  }

  // Textures
  let tableTex = createWoodTexture(theme.tableColor, maxAniso);
  tableTex.repeat.set(6, 6);
  let frameTex = createWoodTexture(theme.frameWoodColor, maxAniso);
  let backplateTex = createGridBackplateTexture(theme, maxAniso);
  let holdPlateTex = createNameplateTexture('SIMPAN', theme.hudText, theme.frameTrimColor);
  let nextPlateTex = createNameplateTexture('BERIKUT', theme.hudText, theme.frameTrimColor);
  const shadowTex = createContactShadowTexture();

  // Studio infinite-feeling table surface
  const tableMaterial = new THREE.MeshStandardMaterial({
    map: tableTex,
    roughness: theme.tableRoughness,
    metalness: theme.tableMetalness,
  });
  const tableGeo = new THREE.PlaneGeometry(140, 140);
  const tableMesh = new THREE.Mesh(tableGeo, tableMaterial);
  tableMesh.rotation.x = -Math.PI / 2;
  tableMesh.position.y = 0;
  tableMesh.receiveShadow = true;
  scene.add(tableMesh);

  // Board root group (pivoted at bottom-center flush on table y=0)
  const boardGroup = new THREE.Group();
  scene.add(boardGroup);

  const frameMaterial = new THREE.MeshStandardMaterial({
    map: frameTex,
    roughness: theme.frameWoodRoughness,
    metalness: 0.08,
  });
  const trimMaterial = new THREE.MeshStandardMaterial({
    color: theme.frameTrimColor,
    metalness: theme.frameTrimMetalness,
    roughness: theme.frameTrimRoughness,
  });
  const backplateMaterial = new THREE.MeshStandardMaterial({
    map: backplateTex,
    roughness: 0.88,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dangerBarMaterial = new THREE.MeshStandardMaterial({
    color: theme.accentColor,
    emissive: theme.accentColor,
    emissiveIntensity: 0.18,
    roughness: 0.25,
    metalness: 0.72,
  });

  // Soft contact shadow directly under cabinet plinth
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 12),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.02, 0.2);
  boardGroup.add(contactShadow);

  // 1. Stepped architectural plinth base (sleek & flush on y=0)
  const plinthBottom = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 2.8, 0.55, 3.4), frameMaterial);
  plinthBottom.position.set(0, 0.275, 0);
  plinthBottom.castShadow = true;
  plinthBottom.receiveShadow = true;
  boardGroup.add(plinthBottom);

  const plinthBrassStep = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 2.35, 0.14, 2.9), trimMaterial);
  plinthBrassStep.position.set(0, 0.62, 0);
  plinthBrassStep.castShadow = true;
  plinthBrassStep.receiveShadow = true;
  boardGroup.add(plinthBrassStep);

  const plinthTop = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 1.9, 0.45, 2.25), frameMaterial);
  plinthTop.position.set(0, 0.915, 0);
  plinthTop.castShadow = true;
  plinthTop.receiveShadow = true;
  boardGroup.add(plinthTop);

  const wellFloorY = 1.14; // Board row 0 bottom sits precisely at wellFloorY

  // 2. Left & Right beveled cabinet pillars
  const pillarShape = createRoundedSquareShape(0.86, 0.12);
  const pillarGeo = new THREE.ExtrudeGeometry(pillarShape, {
    depth: BOARD_H + 0.55,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  pillarGeo.rotateX(-Math.PI / 2);

  const leftPillar = new THREE.Mesh(pillarGeo, frameMaterial);
  leftPillar.position.set(-BOARD_W / 2 - 0.58, wellFloorY, 0);
  leftPillar.scale.set(1, 1, 1.5);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;
  boardGroup.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, frameMaterial);
  rightPillar.position.set(BOARD_W / 2 + 0.58, wellFloorY, 0);
  rightPillar.scale.set(1, 1, 1.5);
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;
  boardGroup.add(rightPillar);

  // 3. Brushed metallic inner guide rails & front corner inlays
  const railGeo = new THREE.BoxGeometry(0.12, BOARD_H + 0.12, WELL_DEPTH);
  const leftRail = new THREE.Mesh(railGeo, trimMaterial);
  leftRail.position.set(-BOARD_W / 2 - 0.07, wellFloorY + BOARD_H / 2, 0.02);
  boardGroup.add(leftRail);

  const rightRail = new THREE.Mesh(railGeo, trimMaterial);
  rightRail.position.set(BOARD_W / 2 + 0.07, wellFloorY + BOARD_H / 2, 0.02);
  boardGroup.add(rightRail);

  // Subtle brass level tick markers along left/right rails
  const tickGeo = new THREE.BoxGeometry(0.28, 0.055, 0.18);
  for (let r = 5; r <= 15; r += 5) {
    const ty = wellFloorY + r * CELL_SIZE;
    const lt = new THREE.Mesh(tickGeo, trimMaterial);
    lt.position.set(-BOARD_W / 2 - 0.45, ty, 0.68);
    boardGroup.add(lt);
    const rt = new THREE.Mesh(tickGeo, trimMaterial);
    rt.position.set(BOARD_W / 2 + 0.45, ty, 0.68);
    boardGroup.add(rt);
  }

  // 4. Top crown lintel (sleek architectural bridge)
  const crownWood = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 2.35, 0.48, 1.65), frameMaterial);
  crownWood.position.set(0, wellFloorY + BOARD_H + 0.58, 0);
  crownWood.castShadow = true;
  crownWood.receiveShadow = true;
  boardGroup.add(crownWood);

  const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 2.55, 0.1, 1.78), trimMaterial);
  crownTrim.position.set(0, wellFloorY + BOARD_H + 0.87, 0);
  boardGroup.add(crownTrim);

  // 5. Recessed structural backing & sharp grid backplate
  const backingShell = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.35, BOARD_H + 0.2, 0.36), frameMaterial);
  backingShell.position.set(0, wellFloorY + BOARD_H / 2, -0.76);
  backingShell.castShadow = true;
  backingShell.receiveShadow = true;
  boardGroup.add(backingShell);

  const backplateMesh = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W, BOARD_H), backplateMaterial);
  backplateMesh.position.set(0, wellFloorY + BOARD_H / 2, -0.56);
  backplateMesh.receiveShadow = true;
  boardGroup.add(backplateMesh);

  // 6. Subtle accent danger bar near top row
  const dangerBar = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.16, 0.08, 0.12), dangerBarMaterial);
  dangerBar.position.set(0, wellFloorY + BOARD_H + 0.08, 0.56);
  boardGroup.add(dangerBar);

  // Right-side 2-column vertical stack: SKOR (top) -> SIMPAN (middle) -> BERIKUT (bottom)
  const sideX = BOARD_W / 2 + 2.75; // +7.75
  const sideW = 3.2;
  const bracketX = BOARD_W / 2 + 1.25;

  // 7. In-World 3D Scoreboard Plaque (top of right column)
  const scoreY = 17.75;
  const scoreH = 5.4;
  const scoreBracket = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.32), trimMaterial);
  scoreBracket.position.set(bracketX, scoreY + 0.5, -0.15);
  boardGroup.add(scoreBracket);

  const scoreFrame = new THREE.Mesh(new THREE.BoxGeometry(sideW, scoreH, 0.95), frameMaterial);
  scoreFrame.position.set(sideX, scoreY, -0.2);
  scoreFrame.castShadow = true;
  scoreFrame.receiveShadow = true;
  boardGroup.add(scoreFrame);

  const scoreTrimTop = new THREE.Mesh(new THREE.BoxGeometry(sideW + 0.12, 0.1, 1.05), trimMaterial);
  scoreTrimTop.position.set(sideX, scoreY + scoreH / 2 + 0.04, -0.2);
  boardGroup.add(scoreTrimTop);

  const scoreTrimBot = new THREE.Mesh(new THREE.BoxGeometry(sideW + 0.12, 0.08, 1.02), trimMaterial);
  scoreTrimBot.position.set(sideX, scoreY - scoreH / 2 - 0.02, -0.2);
  boardGroup.add(scoreTrimBot);

  const scoreCanvas = document.createElement('canvas');
  scoreCanvas.width = 512;
  scoreCanvas.height = 896;
  const scoreCtx = scoreCanvas.getContext('2d')!;
  const scoreTex = new THREE.CanvasTexture(scoreCanvas);
  scoreTex.colorSpace = THREE.SRGBColorSpace;
  scoreTex.anisotropy = maxAniso;

  const scoreFaceMat = new THREE.MeshStandardMaterial({
    map: scoreTex,
    roughness: 0.72,
    metalness: 0.08,
    emissive: 0xffffff,
    emissiveMap: scoreTex,
    emissiveIntensity: 0.35,
  });
  const scoreFaceMesh = new THREE.Mesh(new THREE.PlaneGeometry(sideW - 0.42, scoreH - 0.44), scoreFaceMat);
  scoreFaceMesh.position.set(sideX, scoreY, 0.31);
  boardGroup.add(scoreFaceMesh);

  let lastScoreKey = '';
  const updateScoreboard = (
    primaryLabel: string,
    primaryValue: string,
    linesValue: string,
    bottomLabel: string,
    bottomValue: string,
    activeTheme: ThemePalette,
  ) => {
    const key = `${activeTheme.id}|${primaryLabel}|${primaryValue}|${linesValue}|${bottomLabel}|${bottomValue}`;
    if (key === lastScoreKey) return;
    lastScoreKey = key;

    const w = scoreCanvas.width;
    const h = scoreCanvas.height;
    scoreCtx.fillStyle = activeTheme.backplateBg;
    scoreCtx.fillRect(0, 0, w, h);

    // Subtle recessed border inside the slate plaque
    scoreCtx.strokeStyle = activeTheme.frameTrimColor;
    scoreCtx.globalAlpha = 0.28;
    scoreCtx.lineWidth = 6;
    scoreCtx.strokeRect(20, 20, w - 40, h - 40);
    scoreCtx.globalAlpha = 1;

    const drawDivider = (dy: number) => {
      scoreCtx.strokeStyle = activeTheme.frameTrimColor;
      scoreCtx.globalAlpha = 0.35;
      scoreCtx.lineWidth = 4;
      scoreCtx.beginPath();
      scoreCtx.moveTo(64, dy);
      scoreCtx.lineTo(w - 64, dy);
      scoreCtx.stroke();
      scoreCtx.globalAlpha = 1;
    };

    const drawSection = (
      cy: number,
      label: string,
      value: string,
      valueColor: string,
      baseFontSize: number,
    ) => {
      scoreCtx.fillStyle = activeTheme.hudMuted;
      scoreCtx.font = '700 40px "Plus Jakarta Sans", system-ui, sans-serif';
      scoreCtx.textAlign = 'center';
      scoreCtx.textBaseline = 'middle';
      scoreCtx.fillText(label, w / 2, cy - 66);

      let fontSize = baseFontSize;
      scoreCtx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
      while (fontSize > 52 && scoreCtx.measureText(value).width > w - 74) {
        fontSize -= 6;
        scoreCtx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
      }
      scoreCtx.fillStyle = valueColor;
      scoreCtx.fillText(value, w / 2, cy + 26);
    };

    drawSection(166, primaryLabel, primaryValue, activeTheme.hudText, 96);
    drawDivider(306);
    drawSection(450, 'BARIS', linesValue, activeTheme.hudText, 96);
    drawDivider(594);
    drawSection(738, bottomLabel, bottomValue, activeTheme.accentColor, 100);

    scoreTex.needsUpdate = true;
  };

  updateScoreboard('SKOR', '0', '0', 'LEVEL', '1', theme);

  // 8. Side HOLD Tray (SIMPAN — middle of right column)
  const holdX = sideX;
  const holdY = 12.15;
  const holdBracket = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.32), trimMaterial);
  holdBracket.position.set(bracketX, holdY, -0.15);
  boardGroup.add(holdBracket);

  const holdFrame = new THREE.Mesh(new THREE.BoxGeometry(sideW, 2.75, 0.95), frameMaterial);
  holdFrame.position.set(holdX, holdY, -0.2);
  holdFrame.castShadow = true;
  holdFrame.receiveShadow = true;
  boardGroup.add(holdFrame);

  const holdRecess = new THREE.Mesh(new THREE.BoxGeometry(sideW - 0.42, 2.32, 0.12), backplateMaterial);
  holdRecess.position.set(holdX, holdY, 0.25);
  boardGroup.add(holdRecess);

  const holdTrimTop = new THREE.Mesh(new THREE.BoxGeometry(sideW + 0.12, 0.1, 1.05), trimMaterial);
  holdTrimTop.position.set(holdX, holdY + 1.42, -0.2);
  boardGroup.add(holdTrimTop);

  const holdPlateMaterial = new THREE.MeshBasicMaterial({
    map: holdPlateTex,
    transparent: true,
    depthWrite: false,
  });
  const holdPlate = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.56), holdPlateMaterial);
  holdPlate.position.set(holdX, holdY + 1.88, 0.18);
  boardGroup.add(holdPlate);

  // 9. Side NEXT Rack (BERIKUT — bottom of right column)
  const nextX = sideX;
  const nextY = 5.4;
  const nextBracket = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.32), trimMaterial);
  nextBracket.position.set(bracketX, nextY + 1.2, -0.15);
  boardGroup.add(nextBracket);

  const nextFrame = new THREE.Mesh(new THREE.BoxGeometry(sideW, 7.2, 0.95), frameMaterial);
  nextFrame.position.set(nextX, nextY, -0.2);
  nextFrame.castShadow = true;
  nextFrame.receiveShadow = true;
  boardGroup.add(nextFrame);

  const nextRecess = new THREE.Mesh(new THREE.BoxGeometry(sideW - 0.42, 6.76, 0.12), backplateMaterial);
  nextRecess.position.set(nextX, nextY, 0.25);
  boardGroup.add(nextRecess);

  const nextTrimTop = new THREE.Mesh(new THREE.BoxGeometry(sideW + 0.12, 0.1, 1.05), trimMaterial);
  nextTrimTop.position.set(nextX, nextY + 3.64, -0.2);
  boardGroup.add(nextTrimTop);

  const nextPlateMaterial = new THREE.MeshBasicMaterial({
    map: nextPlateTex,
    transparent: true,
    depthWrite: false,
  });
  const nextPlate = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.56), nextPlateMaterial);
  nextPlate.position.set(nextX, nextY + 4.12, 0.18);
  boardGroup.add(nextPlate);

  // Decorative studio side blocks resting flush on the table (kept clear of the left board edge)
  const propGeo = new THREE.BoxGeometry(1.4, 0.55, 1.4);
  const propLeft = new THREE.Mesh(propGeo, frameMaterial);
  propLeft.position.set(-10.5, 0.275, -6.5);
  propLeft.rotation.y = 0.28;
  propLeft.castShadow = true;
  propLeft.receiveShadow = true;
  scene.add(propLeft);

  const propLeftCap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.9), trimMaterial);
  propLeftCap.position.set(-10.5, 0.66, -6.5);
  propLeftCap.rotation.y = 0.28;
  propLeftCap.castShadow = true;
  scene.add(propLeftCap);

  const propRight = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 1.1, 24), frameMaterial);
  propRight.position.set(11.6, 0.55, -4.5);
  propRight.castShadow = true;
  propRight.receiveShadow = true;
  scene.add(propRight);

  const propRightRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 12, 24), trimMaterial);
  propRightRing.rotation.x = Math.PI / 2;
  propRightRing.position.set(11.6, 0.92, -4.5);
  scene.add(propRightRing);

  const holdAnchor = new THREE.Vector3(holdX, holdY - 0.04, 0.45);
  const nextAnchors = [
    new THREE.Vector3(nextX, nextY + 2.15, 0.45),
    new THREE.Vector3(nextX, nextY + 0.0, 0.45),
    new THREE.Vector3(nextX, nextY - 2.15, 0.45),
  ];

  const updateThemeTextures = (nextTheme: ThemePalette) => {
    scene.background = new THREE.Color(nextTheme.backgroundHex);
    scene.fog = new THREE.FogExp2(nextTheme.fogHex, nextTheme.fogDensity);

    keyLight.color.set(nextTheme.keyLightColor);
    keyLight.intensity = nextTheme.keyLightIntensity;
    hemiLight.color.set(nextTheme.hemiSkyColor);
    hemiLight.groundColor.set(nextTheme.hemiGroundColor);
    hemiLight.intensity = nextTheme.hemiIntensity;
    rimLight.color.set(nextTheme.rimLightColor);
    rimLight.intensity = nextTheme.rimLightIntensity;

    const oldTable = tableTex;
    const oldFrame = frameTex;
    const oldBack = backplateTex;
    const oldHold = holdPlateTex;
    const oldNext = nextPlateTex;

    tableTex = createWoodTexture(nextTheme.tableColor, maxAniso);
    tableTex.repeat.set(6, 6);
    frameTex = createWoodTexture(nextTheme.frameWoodColor, maxAniso);
    backplateTex = createGridBackplateTexture(nextTheme, maxAniso);
    holdPlateTex = createNameplateTexture('SIMPAN', nextTheme.hudText, nextTheme.frameTrimColor);
    nextPlateTex = createNameplateTexture('BERIKUT', nextTheme.hudText, nextTheme.frameTrimColor);

    tableMaterial.map = tableTex;
    tableMaterial.roughness = nextTheme.tableRoughness;
    tableMaterial.metalness = nextTheme.tableMetalness;
    tableMaterial.needsUpdate = true;

    frameMaterial.map = frameTex;
    frameMaterial.roughness = nextTheme.frameWoodRoughness;
    frameMaterial.needsUpdate = true;

    trimMaterial.color.set(nextTheme.frameTrimColor);
    trimMaterial.metalness = nextTheme.frameTrimMetalness;
    trimMaterial.roughness = nextTheme.frameTrimRoughness;

    backplateMaterial.map = backplateTex;
    backplateMaterial.needsUpdate = true;

    dangerBarMaterial.color.set(nextTheme.accentColor);
    dangerBarMaterial.emissive.set(nextTheme.accentColor);

    holdPlateMaterial.map = holdPlateTex;
    holdPlateMaterial.needsUpdate = true;
    nextPlateMaterial.map = nextPlateTex;
    nextPlateMaterial.needsUpdate = true;

    oldTable.dispose();
    oldFrame.dispose();
    oldBack.dispose();
    oldHold.dispose();
    oldNext.dispose();
  };

  const dispose = () => {
    tableTex.dispose();
    frameTex.dispose();
    backplateTex.dispose();
    holdPlateTex.dispose();
    nextPlateTex.dispose();
    scoreTex.dispose();
    shadowTex.dispose();
    envTex.dispose();
    tableGeo.dispose();
    pillarGeo.dispose();
    railGeo.dispose();
    tickGeo.dispose();
    propGeo.dispose();
    tableMaterial.dispose();
    frameMaterial.dispose();
    trimMaterial.dispose();
    backplateMaterial.dispose();
    dangerBarMaterial.dispose();
    holdPlateMaterial.dispose();
    nextPlateMaterial.dispose();
    scoreFaceMat.dispose();
  };

  return {
    boardGroup,
    frameMaterial,
    trimMaterial,
    tableMaterial,
    backplateMaterial,
    dangerBarMaterial,
    holdPlateMaterial,
    nextPlateMaterial,
    keyLight,
    hemiLight,
    rimLight,
    softbox,
    holdAnchor,
    nextAnchors,
    updateScoreboard,
    updateThemeTextures,
    dispose,
  };
}
