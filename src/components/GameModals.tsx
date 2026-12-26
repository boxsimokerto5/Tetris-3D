import { THEMES } from '../game/themes';
import { GameMode, GamePhase, GameSnapshot } from '../game/types';
import { formatTimeMs } from './FloatingPocketControls';

interface GameModalsProps {
  snap: GameSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function GameModals({ snap, onResume, onRestart, onReturnTitle }: GameModalsProps) {
  if (snap.phase !== GamePhase.PAUSED && snap.phase !== GamePhase.GAME_OVER && snap.phase !== GamePhase.VICTORY) {
    return null;
  }

  const theme = THEMES[snap.theme];
  const isPaused = snap.phase === GamePhase.PAUSED;
  const isVictory = snap.phase === GamePhase.VICTORY;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <div
        className="w-full max-w-sm rounded-2xl border p-6 sm:p-7"
        style={{
          backgroundColor: theme.hudSurface,
          borderColor: theme.hudBorder,
          color: theme.hudText,
        }}
      >
        <div className="mb-5">
          {snap.isNewRecord && !isPaused && (
            <div className="mb-1 text-xs font-semibold" style={{ color: theme.accentColor }}>
              Rekor Baru
            </div>
          )}
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {isPaused ? 'Permainan Dijeda' : isVictory ? 'Sprint Selesai' : 'Selesai'}
          </h2>
          <p className="mt-1 text-sm" style={{ color: theme.hudMuted }}>
            {isPaused
              ? 'Tarik napas sebentar, lanjutkan kapan saja.'
              : isVictory
                ? '40 baris berhasil diselesaikan.'
                : 'Tumpukan mencapai batas atas papan.'}
          </p>
        </div>

        {/* Clean tabular stats strip */}
        <div
          className="mb-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y py-4"
          style={{ borderColor: theme.hudBorder }}
        >
          {snap.mode === GameMode.SPRINT ? (
            <>
              <div>
                <div className="text-xs" style={{ color: theme.hudMuted }}>Waktu</div>
                <div className="font-mono text-xl font-semibold tabular-nums">
                  {formatTimeMs(snap.elapsedMs)}
                </div>
              </div>
              <div>
                <div className="text-xs" style={{ color: theme.hudMuted }}>Terbaik</div>
                <div className="font-mono text-xl font-semibold tabular-nums">
                  {snap.bestSprintMs !== null ? formatTimeMs(snap.bestSprintMs) : '—'}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-xs" style={{ color: theme.hudMuted }}>Skor</div>
                <div className="font-mono text-xl font-semibold tabular-nums">
                  {snap.score.toLocaleString('id-ID')}
                </div>
              </div>
              <div>
                <div className="text-xs" style={{ color: theme.hudMuted }}>Terbaik</div>
                <div className="font-mono text-xl font-semibold tabular-nums">
                  {snap.bestScore.toLocaleString('id-ID')}
                </div>
              </div>
            </>
          )}
          <div>
            <div className="text-xs" style={{ color: theme.hudMuted }}>Baris</div>
            <div className="font-mono text-lg font-semibold tabular-nums">{snap.lines}</div>
          </div>
          <div>
            <div className="text-xs" style={{ color: theme.hudMuted }}>
              {snap.tSpinCount > 0 ? 'Tetris · T-Spin' : 'Tetris'}
            </div>
            <div className="font-mono text-lg font-semibold tabular-nums">
              {snap.tSpinCount > 0 ? `${snap.tetrisCount} · ${snap.tSpinCount}` : snap.tetrisCount}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full rounded-xl px-4 py-3 text-sm font-semibold transition-transform duration-150 active:scale-[0.98]"
              style={{
                backgroundColor: theme.accentColor,
                color: '#141518',
              }}
            >
              Lanjutkan
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestart}
              className="w-full rounded-xl px-4 py-3 text-sm font-semibold transition-transform duration-150 active:scale-[0.98]"
              style={{
                backgroundColor: theme.accentColor,
                color: '#141518',
              }}
            >
              Main Lagi
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors duration-150 hover:bg-white/10"
              style={{ borderColor: theme.hudBorder, color: theme.hudText }}
            >
              Ulang dari Awal
            </button>
          )}

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors duration-150 hover:bg-white/10"
            style={{ borderColor: theme.hudBorder, color: theme.hudMuted }}
          >
            Kembali ke Menu
          </button>
        </div>
      </div>
    </div>
  );
}
