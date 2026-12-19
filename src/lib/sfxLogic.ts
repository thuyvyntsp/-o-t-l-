export type SfxKind =
  | 'click'
  | 'place'
  | 'undo'
  | 'tool'
  | 'locked'
  | 'correct'
  | 'wrong'
  | 'robot';

export interface SfxPreferences {
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
}

export interface ButtonSfxMeta {
  explicitSfx?: string | null;
  testId?: string | null;
  ariaLabel?: string | null;
  text?: string | null;
  role?: string | null;
  disabled?: boolean;
  lockedAttr?: boolean;
}

export const SFX_STORAGE_KEY = 'dao_ti_le_sfx_prefs_v1';
export const DEFAULT_SFX_VOLUME = 0.5;
export const SFX_DEDUPE_MS = 40;

export function clampSfxVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SFX_VOLUME;
  return Math.max(0, Math.min(1, value));
}

export function parseSfxPreferences(raw: string | null | undefined): SfxPreferences {
  if (!raw) {
    return { sfxEnabled: true, sfxVolume: DEFAULT_SFX_VOLUME };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<SfxPreferences>;
    return {
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? clampSfxVolume(parsed.sfxVolume)
          : DEFAULT_SFX_VOLUME,
    };
  } catch {
    return { sfxEnabled: true, sfxVolume: DEFAULT_SFX_VOLUME };
  }
}

export function serializeSfxPreferences(prefs: SfxPreferences): string {
  return JSON.stringify({
    sfxEnabled: Boolean(prefs.sfxEnabled),
    sfxVolume: Math.round(clampSfxVolume(prefs.sfxVolume) * 100) / 100,
  });
}

export function shouldDedupeSfx(lastAtMs: number, nowMs: number, windowMs = SFX_DEDUPE_MS): boolean {
  if (!Number.isFinite(lastAtMs) || lastAtMs <= 0) return false;
  return nowMs - lastAtMs >= 0 && nowMs - lastAtMs < windowMs;
}

function normalizeLabel(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

export function classifyButtonSfx(meta: ButtonSfxMeta): SfxKind | null {
  const explicit = normalizeLabel(meta.explicitSfx);
  if (explicit === 'none') return null;
  if (
    explicit === 'click' ||
    explicit === 'place' ||
    explicit === 'undo' ||
    explicit === 'tool' ||
    explicit === 'locked' ||
    explicit === 'correct' ||
    explicit === 'wrong' ||
    explicit === 'robot'
  ) {
    return explicit;
  }

  const combined = `${normalizeLabel(meta.testId)} ${normalizeLabel(meta.ariaLabel)} ${normalizeLabel(meta.text)}`;

  const looksLocked =
    Boolean(meta.lockedAttr) ||
    /lệch vạch|bị khóa|đang khóa|chưa mở|locked|unlock/.test(combined);

  if (meta.disabled) {
    // Silent for normal disabled buttons; soft wooden knock for visibly locked items
    return looksLocked ? 'locked' : null;
  }

  if (looksLocked) {
    return 'locked';
  }

  // Loa đọc đề: play a crisp minimal click before TTS begins
  if (/nghe|đọc đề|đọc hướng dẫn|speak|loa/.test(combined)) {
    return 'click';
  }

  // Undo / Reset / Remove
  if (/lùi|↩|làm lại|gỡ|xếp lại|trả thẻ|undo|reset/.test(combined)) {
    return 'undo';
  }

  // Mechanical / math transformation tools
  if (/chia nhỏ|gộp|rút gọn|÷|dao laser|cưa|lật van|đảo ngược|↻|chia bồn|đồng bộ|×2|×3|×4|×5|subdivide|simplify|flip|split/.test(combined)) {
    return 'tool';
  }

  // Placement / selection / interactive tokens & diagnostic answer choices
  if (
    meta.role === 'radio' ||
    /option-[a-d]|miếng pizza|thanh gỗ|tấm ván|thẻ số|ô tử số|ô mẫu số|bình|làn đua|tăng số phần|giảm số phần/.test(
      combined
    )
  ) {
    return 'place';
  }

  return 'click';
}

export function classifyAddedElementSfx(testId: string | null | undefined): SfxKind | null {
  if (!testId) return null;
  switch (testId) {
    case 'tutor-msg-robot':
    case 'bridge-tutor-msg-robot':
    case 'race-tutor-msg-robot':
      return 'robot';
    case 'happy-feedback-bubble':
    case 'bridge-victory-modal':
    case 'race-victory-modal':
    case 'factory-victory-modal':
    case 'diagnostic-summary':
    case 'associative-bonus-banner':
      return 'correct';
    case 'confused-feedback-bubble':
    case 'student-login-error':
    case 'student-pin-error':
    case 'teacher-login-error':
      return 'wrong';
    case 'lock-guide-arrow':
    case 'soft-drag-warning-toast':
      return 'locked';
    default:
      return null;
  }
}

export function classifyAnimationClassSfx(className: string): SfxKind | null {
  if (!className) return null;
  if (className.includes('bridge-truck-braking') || className.includes('race-car-rev-fail')) {
    return 'wrong';
  }
  return null;
}
