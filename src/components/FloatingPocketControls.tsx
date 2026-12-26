import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Layers,
  Music,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GamePhase, GameSnapshot, ThemeId } from '../game/types';

export function formatTimeMs(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((totalSec * 10) % 10);
  return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

export function getButtonColors(themeId: ThemeId) {
  if (themeId === ThemeId.GEODE) {
    return {
      face: '#f2cf5b',
      rim: '#9d7c1e',
      text: '#1b1d24',
      utilFace: '#e3ecf7',
      utilRim: '#7a90ad',
    };
  }
  if (themeId === ThemeId.TERMINAL) {
    return {
      face: '#ea5c36',
      rim: '#8e2c14',
      text: '#fff5ec',
      utilFace: '#ded8ca',
      utilRim: '#7c786e',
    };
  }
  return {
    face: '#f6d23e',
    rim: '#a6820e',
    text: '#1b1d24',
    utilFace: '#f6d23e',
    utilRim: '#a6820e',
  };
}

interface FloatingPocketControlsProps {
  snap: GameSnapshot;
  onPause: () => void;
  onReset: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onLeftDown: () => void;
  onLeftUp: () => void;
  onRightDown: () => void;
  onRightUp: () => void;
  onDownDown: () => void;
  onDownUp: () => void;
  onRotate: () => void;
  onHold: () => void;
}

export function FloatingPocketControls({
  snap,
  onPause,
  onReset,
  onToggleMute,
  onToggleMusic,
  onLeftDown,
  onLeftUp,
  onRightDown,
  onRightUp,
  onDownDown,
  onDownUp,
  onRotate,
  onHold,
}: FloatingPocketControlsProps) {
  const btn = getButtonColors(snap.theme);
  const isPlaying = snap.phase === GamePhase.PLAYING;
  const isPaused = snap.phase === GamePhase.PAUSED;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Minimal Top-Right Utility Row: 4 compact round buttons only (never overflows) */}
      <div className="flex justify-end">
        <div className="pointer-events-auto flex items-center gap-2">
          <MiniPocketButton
            label={snap.muted ? 'Aktifkan suara' : 'Bisukan suara'}
            onClick={onToggleMute}
            face={btn.utilFace}
            rim={btn.utilRim}
            textColor={btn.text}
            dim={snap.muted}
          >
            {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </MiniPocketButton>

          <MiniPocketButton
            label={snap.musicEnabled ? 'Matikan musik' : 'Aktifkan musik'}
            onClick={onToggleMusic}
            face={btn.utilFace}
            rim={btn.utilRim}
            textColor={btn.text}
            dim={!snap.musicEnabled}
          >
            <Music className="h-3.5 w-3.5" />
          </MiniPocketButton>

          <MiniPocketButton
            label={isPaused ? 'Lanjutkan' : 'Jeda'}
            onClick={onPause}
            face={btn.utilFace}
            rim={btn.utilRim}
            textColor={btn.text}
            dim={false}
          >
            {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </MiniPocketButton>

          <MiniPocketButton
            label="Ulang permainan"
            onClick={onReset}
            face={btn.utilFace}
            rim={btn.utilRim}
            textColor={btn.text}
            dim={false}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </MiniPocketButton>
        </div>
      </div>

      {/* Bottom Perimeter (Clean, Zero Text Declarations): Left & Right Tactile Controls */}
      <div className="flex items-end justify-between gap-3 pb-1 sm:pb-2">
        {/* Bottom-Left: Hold circle above + Circular LEFT & RIGHT arrows */}
        <div
          className={`pointer-events-auto flex flex-col items-start gap-2.5 sm:gap-3 transition-opacity duration-200 ${
            isPlaying ? 'opacity-100' : 'opacity-40'
          }`}
        >
          <RoundActionButton
            sizeClass="h-10 w-10 sm:h-12 sm:w-12"
            face={btn.utilFace}
            rim={btn.utilRim}
            textColor={btn.text}
            label="Simpan blok"
            onPressStart={onHold}
          >
            <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
          </RoundActionButton>

          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <RoundActionButton
              sizeClass="h-[52px] w-[52px] sm:h-16 sm:w-16"
              face={btn.face}
              rim={btn.rim}
              textColor={btn.text}
              label="Geser kiri"
              hapticMs={6}
              onPressStart={onLeftDown}
              onPressEnd={onLeftUp}
            >
              <ArrowLeft className="h-6 w-6 sm:h-7 sm:w-7 stroke-[2.6]" />
            </RoundActionButton>

            <RoundActionButton
              sizeClass="h-[52px] w-[52px] sm:h-16 sm:w-16"
              face={btn.face}
              rim={btn.rim}
              textColor={btn.text}
              label="Geser kanan"
              hapticMs={6}
              onPressStart={onRightDown}
              onPressEnd={onRightUp}
            >
              <ArrowRight className="h-6 w-6 sm:h-7 sm:w-7 stroke-[2.6]" />
            </RoundActionButton>
          </div>
        </div>

        {/* Bottom-Right: Holdable Rapid DOWN Arrow + LARGE Round Rotate Button */}
        <div
          className={`pointer-events-auto flex items-end gap-2.5 sm:gap-4 transition-opacity duration-200 ${
            isPlaying ? 'opacity-100' : 'opacity-40'
          }`}
        >
          <div className="pb-1">
            <RoundActionButton
              sizeClass="h-[52px] w-[52px] sm:h-16 sm:w-16"
              face={btn.face}
              rim={btn.rim}
              textColor={btn.text}
              label="Tahan untuk turun cepat"
              onPressStart={onDownDown}
              onPressEnd={onDownUp}
            >
              <ArrowDown className="h-6 w-6 sm:h-7 sm:w-7 stroke-[2.6]" />
            </RoundActionButton>
          </div>

          <div className="relative flex h-[104px] w-[104px] sm:h-[132px] sm:w-[132px] items-center justify-center shrink-0">
            <svg
              viewBox="0 0 132 132"
              className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
              aria-hidden="true"
            >
              <path
                d="M 28 34 A 48 48 0 0 1 106 38"
                fill="none"
                stroke="rgba(255,255,255,0.82)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <polygon points="110,45 96,41 107,30" fill="rgba(255,255,255,0.82)" />
            </svg>
            <RoundActionButton
              sizeClass="h-[74px] w-[74px] sm:h-[94px] sm:w-[94px]"
              face={btn.face}
              rim={btn.rim}
              textColor={btn.text}
              label="Putar blok"
              onPressStart={onRotate}
            >
              <RotateCw className="h-8 w-8 sm:h-11 sm:w-11 stroke-[2.6]" />
            </RoundActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniPocketButton({
  children,
  label,
  onClick,
  face,
  rim,
  textColor,
  dim,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  face: string;
  rim: string;
  textColor: string;
  dim: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full transition-transform duration-75 active:translate-y-[2px] cursor-pointer"
      style={{
        backgroundColor: dim ? 'rgba(255,255,255,0.22)' : face,
        color: dim ? 'rgba(255,255,255,0.72)' : textColor,
        boxShadow: dim
          ? '0 2px 0 rgba(0,0,0,0.45)'
          : `0 3px 0 ${rim}, 0 5px 12px rgba(0,0,0,0.38)`,
      }}
    >
      {children}
    </button>
  );
}

function RoundActionButton({
  children,
  sizeClass,
  face,
  rim,
  textColor,
  label,
  hapticMs = 10,
  onPressStart,
  onPressEnd,
}: {
  children: React.ReactNode;
  sizeClass: string;
  face: string;
  rim: string;
  textColor: string;
  label: string;
  hapticMs?: number;
  onPressStart: () => void;
  onPressEnd?: () => void;
}) {
  const handleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      navigator.vibrate?.(hapticMs);
    } catch {
      // Ignore if vibration API unavailable
    }
    if (onPressEnd) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture isn't supported
      }
    }
    onPressStart();
  };

  const handleUp = () => {
    if (onPressEnd) onPressEnd();
  };

  return (
    <button
      type="button"
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={label}
      title={label}
      className={`flex ${sizeClass} touch-none select-none items-center justify-center rounded-full active:translate-y-[4px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80`}
      style={{
        background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.36) 0%, rgba(255,255,255,0) 58%), ${face}`,
        color: textColor,
        boxShadow: `0 5px 0 ${rim}, 0 10px 20px rgba(0,0,0,0.46)`,
      }}
    >
      {children}
    </button>
  );
}
