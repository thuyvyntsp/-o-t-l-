export type BgmTheme = 'off' | 'menu' | 'test' | 'game1' | 'game2' | 'game3' | 'game4';

export type PlayableBgmTheme = Exclude<BgmTheme, 'off'>;

export interface BgmPreferences {
  enabled: boolean;
  volume: number; // 0..1
}

export const BGM_STORAGE_KEY = 'dao_ti_le_bgm_prefs_v1';
export const DEFAULT_BGM_VOLUME = 0.22;
export const TEST_THEME_VOLUME_FACTOR = 0.7; // 30% quieter for EntryDiagnosticTest
export const SPEECH_DUCK_FACTOR = 0.25; // Drop to 25% when speech/AI voice plays
export const BGM_FADE_OUT_MS = 400;
export const BGM_FADE_IN_MS = 400;

export const PLAYABLE_BGM_THEMES: readonly PlayableBgmTheme[] = [
  'menu',
  'test',
  'game1',
  'game2',
  'game3',
  'game4',
];

export const BGM_THEME_LABELS: Record<PlayableBgmTheme, string> = {
  menu: 'Phiêu lưu Đảo Tỉ Lệ',
  test: 'Tập trung nhẹ nhàng',
  game1: 'Quán Ăn Siêu Tốc',
  game2: 'Phiêu Lưu Xây Cầu',
  game3: 'Đường Đua Tỉ Lệ',
  game4: 'Xưởng Pha Chế Dây Chuyền',
};

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BGM_VOLUME;
  return Math.max(0, Math.min(1, value));
}

export function getBgmThemeForRoute(route: string): BgmTheme {
  switch (route) {
    case 'teacher_dashboard':
      return 'off';
    case 'diagnostic':
      return 'test';
    case 'game1':
      return 'game1';
    case 'game2':
      return 'game2';
    case 'game3':
      return 'game3';
    case 'game4':
      return 'game4';
    case 'login':
    case 'diagnostic_checking':
    case 'island_map':
    default:
      return 'menu';
  }
}

export function getThemeAudioUrl(theme: PlayableBgmTheme): string {
  return `/audio/${theme}.mp3`;
}

export function isValidAudioResponse(
  ok: boolean,
  contentType: string | null | undefined
): boolean {
  if (!ok) return false;
  if (!contentType) return false;
  const normalized = contentType.trim().toLowerCase();
  if (normalized.includes('text/html') || normalized.includes('application/json')) {
    return false;
  }
  return (
    normalized.startsWith('audio/') ||
    normalized.includes('octet-stream') ||
    normalized.includes('mpeg') ||
    normalized.includes('mp3')
  );
}

export function computeEffectiveBgmGain(params: {
  theme: BgmTheme;
  enabled: boolean;
  volume: number;
  ducked: boolean;
}): number {
  if (!params.enabled || params.theme === 'off') return 0;
  const base = clampVolume(params.volume);
  const themeFactor = params.theme === 'test' ? TEST_THEME_VOLUME_FACTOR : 1;
  const duckFactor = params.ducked ? SPEECH_DUCK_FACTOR : 1;
  return Number((base * themeFactor * duckFactor).toFixed(4));
}

export function parseBgmPreferences(raw: string | null | undefined): BgmPreferences {
  if (!raw) {
    return { enabled: true, volume: DEFAULT_BGM_VOLUME };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<BgmPreferences>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      volume:
        typeof parsed.volume === 'number'
          ? clampVolume(parsed.volume)
          : DEFAULT_BGM_VOLUME,
    };
  } catch {
    return { enabled: true, volume: DEFAULT_BGM_VOLUME };
  }
}

export function serializeBgmPreferences(prefs: BgmPreferences): string {
  return JSON.stringify({
    enabled: Boolean(prefs.enabled),
    volume: Math.round(clampVolume(prefs.volume) * 100) / 100,
  });
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
