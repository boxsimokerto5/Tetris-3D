import { useEffect, useRef, useState } from 'react';
import {
  FloatingPocketControls,
  formatTimeMs,
  getButtonColors,
} from './components/FloatingPocketControls';
import { GameModals } from './components/GameModals';
import { KubusLogo } from './components/KubusLogo';
import { KubusEngine } from './game/KubusEngine';
import { THEME_ORDER, THEMES } from './game/themes';
import { CameraPreset, GameMode, GamePhase, GameSnapshot, ThemeId } from './game/types';

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: GamePhase.TITLE,
  mode: GameMode.MARATHON,
  score: 0,
  lines: 0,
  level: 1,
  combo: 0,
  backToBack: 0,
  elapsedMs: 0,
  tetrisCount: 0,
  tSpinCount: 0,
  bestScore: 0,
  bestSprintMs: null,
  zenTotalLines: 0,
  isNewRecord: false,
  theme: ThemeId.ATELIER,
  camera: CameraPreset.FOCUS,
  muted: false,
  musicEnabled: true,
  callout: null,
  dangerRatio: 0,
};

const MODES: { id: GameMode; label: string }[] = [
  { id: GameMode.MARATHON, label: 'Marathon' },
  { id: GameMode.SPRINT, label: 'Sprint 40' },
  { id: GameMode.ZEN, label: 'Zen' },
];

const CAMERA_LABELS: Record<CameraPreset, string> = {
  [CameraPreset.FOCUS]: 'Fokus',
  [CameraPreset.ANGLE]: 'Sudut',
  [CameraPreset.HIGH]: 'Atas',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KubusEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new KubusEngine(
      el,
      (nextSnap) => setSnap(nextSnap),
      () => setWebglError(true),
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const theme = THEMES[snap.theme];
  const btn = getButtonColors(snap.theme);

  const bestSummary =
    snap.mode === GameMode.SPRINT
      ? snap.bestSprintMs !== null
        ? `Terbaik ${formatTimeMs(snap.bestSprintMs)}`
        : 'Target 40 baris'
      : snap.mode === GameMode.ZEN
        ? snap.zenTotalLines > 0
          ? `Total ${snap.zenTotalLines.toLocaleString('id-ID')} baris`
          : 'Santai tanpa game over'
        : snap.bestScore > 0
          ? `Terbaik ${snap.bestScore.toLocaleString('id-ID')}`
          : '';

  return (
    <div
      className="relative h-screen w-screen overflow-hidden"
      style={{ backgroundColor: theme.backgroundHex }}
    >
      {/* 100% Full-Screen Isolated WebGL Canvas */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Graceful fallback if WebGL is unavailable */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#181a20] p-6 text-center text-[#f4efe6]">
          <div className="max-w-sm">
            <h2 className="font-display text-2xl font-bold">WebGL Tidak Tersedia</h2>
            <p className="mt-2 text-sm text-[#a6a095]">
              Browser atau perangkat ini belum mengaktifkan akselerasi grafis 3D untuk menampilkan Kubus.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen: ALL settings (Mode, Tema, Kamera) live cleanly here */}
      {!webglError && snap.phase === GamePhase.TITLE && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-end p-5 sm:justify-center sm:p-10 lg:p-14">
          {/* Responsive scrim: bottom fade on mobile portrait, left fade on desktop */}
          <div
            className="pointer-events-none fixed inset-0 -z-10 sm:hidden"
            style={{
              background:
                'linear-gradient(0deg, rgba(16,18,24,0.94) 0%, rgba(16,18,24,0.72) 42%, rgba(16,18,24,0) 68%)',
            }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none fixed inset-y-0 left-0 hidden w-[46%] -z-10 sm:block"
            style={{
              background:
                'linear-gradient(90deg, rgba(16,18,24,0.9) 0%, rgba(16,18,24,0.58) 58%, rgba(16,18,24,0) 100%)',
            }}
            aria-hidden="true"
          />

          <div className="pointer-events-auto flex w-full max-w-sm flex-col gap-4">
            <div className="flex items-end justify-between gap-3 sm:flex-col sm:items-start">
              <KubusLogo accentColor={btn.face} />
              {bestSummary && (
                <div className="font-mono text-xs tabular-nums" style={{ color: theme.hudMuted }}>
                  {bestSummary}
                </div>
              )}
            </div>

            {/* Compact Mode, Theme, Camera Controls */}
            <div
              className="flex flex-col gap-2.5 rounded-2xl border p-3.5"
              style={{ backgroundColor: theme.hudSurface, borderColor: theme.hudBorder }}
            >
              {/* Mode */}
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/25 p-1">
                {MODES.map((m) => {
                  const active = snap.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => engineRef.current?.setMode(m.id)}
                      className="rounded-lg px-2 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap"
                      style={{
                        backgroundColor: active ? 'rgba(255,255,255,0.16)' : 'transparent',
                        color: active ? theme.hudText : theme.hudMuted,
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Tema */}
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-medium" style={{ color: theme.hudMuted }}>
                  Tema
                </span>
                <div className="flex items-center gap-1">
                  {THEME_ORDER.map((id) => {
                    const t = THEMES[id];
                    const active = snap.theme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => engineRef.current?.setTheme(id)}
                        className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors duration-150 whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'rgba(255,255,255,0.16)' : 'transparent',
                          color: active ? theme.hudText : theme.hudMuted,
                        }}
                      >
                        <span
                          className="h-2 w-2 rounded-sm"
                          style={{ backgroundColor: t.accentColor }}
                          aria-hidden="true"
                        />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kamera */}
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-medium" style={{ color: theme.hudMuted }}>
                  Kamera
                </span>
                <div className="flex items-center gap-1">
                  {Object.values(CameraPreset).map((preset) => {
                    const active = snap.camera === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => engineRef.current?.setCameraPreset(preset)}
                        className="rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'rgba(255,255,255,0.16)' : 'transparent',
                          color: active ? theme.hudText : theme.hudMuted,
                        }}
                      >
                        {CAMERA_LABELS[preset]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.startGame(snap.mode)}
              className="w-full rounded-xl py-3.5 text-sm sm:text-base font-bold tracking-tight transition-transform duration-100 active:translate-y-[2px] cursor-pointer"
              style={{
                backgroundColor: btn.face,
                color: btn.text,
                boxShadow: `0 4px 0 ${btn.rim}, 0 10px 22px rgba(0,0,0,0.36)`,
              }}
            >
              Mulai Main
            </button>
          </div>
        </div>
      )}

      {/* Clean Active Gameplay Controls (zero score overlay, zero settings, zero extra text) */}
      {!webglError && snap.phase !== GamePhase.TITLE && (
        <FloatingPocketControls
          snap={snap}
          onPause={() => engineRef.current?.togglePause()}
          onReset={() => engineRef.current?.startGame(snap.mode)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleMusic={() => engineRef.current?.toggleMusic()}
          onLeftDown={() => engineRef.current?.setLeftHeld(true)}
          onLeftUp={() => engineRef.current?.setLeftHeld(false)}
          onRightDown={() => engineRef.current?.setRightHeld(true)}
          onRightUp={() => engineRef.current?.setRightHeld(false)}
          onDownDown={() => engineRef.current?.setSoftDropHeld(true)}
          onDownUp={() => engineRef.current?.setSoftDropHeld(false)}
          onRotate={() => engineRef.current?.actionRotate(1)}
          onHold={() => engineRef.current?.actionHold()}
        />
      )}

      {/* Transient Event Callout (TETRIS / T-SPIN / COMBO) */}
      {snap.callout && (
        <div
          key={snap.callout.id}
          className="kubus-callout pointer-events-none fixed left-1/2 top-[16%] z-20 flex flex-col items-center text-center"
        >
          <span
            className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]"
            style={{ color: snap.callout.accent }}
          >
            {snap.callout.title}
          </span>
          {snap.callout.subtitle && (
            <span className="mt-0.5 font-mono text-xs sm:text-sm font-medium text-[#f4efe6] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {snap.callout.subtitle}
            </span>
          )}
        </div>
      )}

      {/* Pause / Victory / Game Over Modal */}
      <GameModals
        snap={snap}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.startGame(snap.mode)}
        onReturnTitle={() => engineRef.current?.returnToTitle()}
      />
    </div>
  );
}
