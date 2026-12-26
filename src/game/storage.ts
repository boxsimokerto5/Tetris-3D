import { CameraPreset, StoredRecords, ThemeId } from './types';

const STORAGE_KEY = 'kubus_records_v1';

const DEFAULT_RECORDS: StoredRecords = {
  marathonBestScore: 0,
  sprintBestMs: null,
  zenTotalLines: 0,
  theme: ThemeId.ATELIER,
  camera: CameraPreset.FOCUS,
  muted: false,
  musicEnabled: true,
};

export function loadRecords(): StoredRecords {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw) as Partial<StoredRecords>;
    const validTheme = Object.values(ThemeId).includes(parsed.theme as ThemeId)
      ? (parsed.theme as ThemeId)
      : DEFAULT_RECORDS.theme;
    const validCamera = Object.values(CameraPreset).includes(parsed.camera as CameraPreset)
      ? (parsed.camera as CameraPreset)
      : DEFAULT_RECORDS.camera;
    return {
      marathonBestScore: typeof parsed.marathonBestScore === 'number' ? parsed.marathonBestScore : 0,
      sprintBestMs: typeof parsed.sprintBestMs === 'number' ? parsed.sprintBestMs : null,
      zenTotalLines: typeof parsed.zenTotalLines === 'number' ? parsed.zenTotalLines : 0,
      theme: validTheme,
      camera: validCamera,
      muted: Boolean(parsed.muted),
      musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : true,
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveRecords(records: StoredRecords): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Storage quota or privacy mode fallback
  }
}
