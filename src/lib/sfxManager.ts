import {
  SFX_DEDUPE_MS,
  SFX_STORAGE_KEY,
  clampSfxVolume,
  classifyAddedElementSfx,
  classifyAnimationClassSfx,
  classifyButtonSfx,
  parseSfxPreferences,
  serializeSfxPreferences,
  shouldDedupeSfx,
  type SfxKind,
} from './sfxLogic';

export interface SfxSnapshot {
  sfxEnabled: boolean;
  sfxVolume: number;
  teacherMode: boolean;
}

function readInitialSfxPrefs() {
  if (typeof window === 'undefined') {
    return parseSfxPreferences(null);
  }
  try {
    return parseSfxPreferences(window.localStorage.getItem(SFX_STORAGE_KEY));
  } catch {
    return parseSfxPreferences(null);
  }
}

function saveSfxPrefs(sfxEnabled: boolean, sfxVolume: number) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SFX_STORAGE_KEY,
      serializeSfxPreferences({ sfxEnabled, sfxVolume })
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

class SfxManager {
  private sfxEnabled: boolean;
  private sfxVolume: number;
  private teacherMode = false;

  private audioCtx: AudioContext | null = null;
  private lastGlobalClickAt = 0;
  private lastKindAt = new Map<SfxKind, number>();
  private listeners = new Set<() => void>();

  constructor() {
    const initial = readInitialSfxPrefs();
    this.sfxEnabled = initial.sfxEnabled;
    this.sfxVolume = initial.sfxVolume;
  }

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot(): SfxSnapshot {
    return {
      sfxEnabled: this.sfxEnabled,
      sfxVolume: this.sfxVolume,
      teacherMode: this.teacherMode,
    };
  }

  setTeacherMode(active: boolean) {
    if (this.teacherMode === active) return;
    this.teacherMode = active;
    this.emit();
  }

  setEnabled(nextEnabled: boolean) {
    this.sfxEnabled = Boolean(nextEnabled);
    saveSfxPrefs(this.sfxEnabled, this.sfxVolume);
    if (this.sfxEnabled && !this.teacherMode) {
      this.unlock();
      this.playClick();
    }
    this.emit();
  }

  toggleEnabled() {
    this.setEnabled(!this.sfxEnabled);
  }

  setVolume(nextVolume: number) {
    this.sfxVolume = clampSfxVolume(nextVolume);
    saveSfxPrefs(this.sfxEnabled, this.sfxVolume);
    this.emit();
  }

  unlock() {
    try {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore AudioContext unlock issues on restricted browsers
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.audioCtx = new Ctor();
    }
    return this.audioCtx;
  }

  private canPlay(kind: SfxKind, bypassTeacherMode = false): AudioContext | null {
    if (!this.sfxEnabled || this.sfxVolume <= 0.001) return null;
    if (this.teacherMode && !bypassTeacherMode) return null;

    const nowMs = Date.now();
    const prev = this.lastKindAt.get(kind) ?? 0;
    if (shouldDedupeSfx(prev, nowMs, SFX_DEDUPE_MS)) return null;
    if (kind === 'click' && shouldDedupeSfx(this.lastGlobalClickAt, nowMs, SFX_DEDUPE_MS)) {
      return null;
    }

    this.lastKindAt.set(kind, nowMs);
    if (kind === 'click') {
      this.lastGlobalClickAt = nowMs;
    }

    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  }

  private playTone(
    ctx: AudioContext,
    opts: {
      wave: OscillatorType;
      startHz: number;
      endHz?: number;
      delaySec?: number;
      durationSec: number;
      peakGain: number;
      filterHz?: number;
    }
  ) {
    const startAt = ctx.currentTime + (opts.delaySec ?? 0);
    const endAt = startAt + opts.durationSec;

    const osc = ctx.createOscillator();
    osc.type = opts.wave;
    osc.frequency.setValueAtTime(opts.startHz, startAt);
    if (typeof opts.endHz === 'number' && opts.endHz !== opts.startHz) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endHz), endAt);
    }

    const env = ctx.createGain();
    const scaledPeak = Math.max(0.001, Math.min(0.6, opts.peakGain * this.sfxVolume));
    env.gain.setValueAtTime(0.0001, startAt);
    env.gain.linearRampToValueAtTime(scaledPeak, startAt + Math.min(0.01, opts.durationSec * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, endAt);

    if (opts.filterHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.filterHz, startAt);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(endAt + 0.02);
  }

  /** 1. Soft wooden bubble pop (~50ms) for standard buttons & tabs */
  playClick() {
    try {
      const ctx = this.canPlay('click');
      if (!ctx) return;
      this.playTone(ctx, {
        wave: 'sine',
        startHz: 520,
        endHz: 250,
        durationSec: 0.052,
        peakGain: 0.28,
        filterHz: 2000,
      });
    } catch {
      // Safe no-op on unsupported audio environments
    }
  }

  /** 2. Gentle upward tap for placing items, cards, planks, or choosing answers */
  playPlace() {
    try {
      const ctx = this.canPlay('place');
      if (!ctx) return;
      this.playTone(ctx, {
        wave: 'triangle',
        startHz: 340,
        endHz: 580,
        durationSec: 0.075,
        peakGain: 0.3,
        filterHz: 2200,
      });
      this.playTone(ctx, {
        wave: 'sine',
        startHz: 680,
        endHz: 760,
        delaySec: 0.018,
        durationSec: 0.06,
        peakGain: 0.14,
      });
    } catch {
      // Safe no-op
    }
  }

  /** 3. Soft downward whoosh/drop for undo, reset, or removing a piece */
  playUndo() {
    try {
      const ctx = this.canPlay('undo');
      if (!ctx) return;
      this.playTone(ctx, {
        wave: 'triangle',
        startHz: 480,
        endHz: 210,
        durationSec: 0.115,
        peakGain: 0.24,
        filterHz: 1800,
      });
    } catch {
      // Safe no-op
    }
  }

  /** 4. Playful mechanical double-chime for cutting, splitting, simplifying, flipping */
  playTool() {
    try {
      const ctx = this.canPlay('tool');
      if (!ctx) return;
      this.playTone(ctx, {
        wave: 'triangle',
        startHz: 620,
        endHz: 740,
        durationSec: 0.055,
        peakGain: 0.22,
        filterHz: 2500,
      });
      this.playTone(ctx, {
        wave: 'sine',
        startHz: 780,
        endHz: 940,
        delaySec: 0.045,
        durationSec: 0.068,
        peakGain: 0.2,
      });
    } catch {
      // Safe no-op
    }
  }

  /** 5. Warm soft low double wooden knock ("cộc-cộc") when touching a locked control */
  playLocked() {
    try {
      const ctx = this.canPlay('locked');
      if (!ctx) return;
      this.playTone(ctx, {
        wave: 'sine',
        startHz: 195,
        endHz: 130,
        durationSec: 0.065,
        peakGain: 0.34,
        filterHz: 700,
      });
      this.playTone(ctx, {
        wave: 'sine',
        startHz: 175,
        endHz: 118,
        delaySec: 0.088,
        durationSec: 0.075,
        peakGain: 0.3,
        filterHz: 650,
      });
    } catch {
      // Safe no-op
    }
  }

  /** 6. Bright happy ascending arpeggio C5 - E5 - G5 */
  playCorrect() {
    try {
      const ctx = this.canPlay('correct');
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((hz, idx) => {
        this.playTone(ctx, {
          wave: 'triangle',
          startHz: hz,
          delaySec: idx * 0.075,
          durationSec: idx === 2 ? 0.28 : 0.16,
          peakGain: 0.24,
          filterHz: 2800,
        });
        this.playTone(ctx, {
          wave: 'sine',
          startHz: hz * 2,
          delaySec: idx * 0.075,
          durationSec: idx === 2 ? 0.22 : 0.12,
          peakGain: 0.07,
        });
      });
    } catch {
      // Safe no-op
    }
  }

  /** 7. Friendly gentle 2-note descending cue (no harsh buzzer) */
  playWrong() {
    try {
      const ctx = this.canPlay('wrong');
      if (!ctx) return;
      this.playTone(ctx, {
        wave: 'triangle',
        startHz: 349.23, // F4
        endHz: 329.63,
        durationSec: 0.13,
        peakGain: 0.24,
        filterHz: 1200,
      });
      this.playTone(ctx, {
        wave: 'triangle',
        startHz: 293.66, // D4
        endHz: 261.63,
        delaySec: 0.125,
        durationSec: 0.21,
        peakGain: 0.22,
        filterHz: 1050,
      });
    } catch {
      // Safe no-op
    }
  }

  /** 8. Cute soft bell chime ("tinh") when Rô-bốt AI replies */
  playRobot() {
    try {
      const ctx = this.canPlay('robot');
      if (!ctx) return;
      this.playTone(ctx, {
        wave: 'sine',
        startHz: 880,
        delaySec: 0,
        durationSec: 0.16,
        peakGain: 0.16,
      });
      this.playTone(ctx, {
        wave: 'sine',
        startHz: 1174.66, // D6
        delaySec: 0.06,
        durationSec: 0.24,
        peakGain: 0.15,
      });
    } catch {
      // Safe no-op
    }
  }

  playByKind(kind: SfxKind) {
    switch (kind) {
      case 'click':
        this.playClick();
        break;
      case 'place':
        this.playPlace();
        break;
      case 'undo':
        this.playUndo();
        break;
      case 'tool':
        this.playTool();
        break;
      case 'locked':
        this.playLocked();
        break;
      case 'correct':
        this.playCorrect();
        break;
      case 'wrong':
        this.playWrong();
        break;
      case 'robot':
        this.playRobot();
        break;
    }
  }

  /**
   * Attaches lightweight global click delegation and DOM outcome observer so
   * existing games, diagnostic test, and AI tutor drawers gain full SFX without
   * modifying their internal source files.
   */
  installGlobalListeners(): () => void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return () => {};
    }

    const onPointerDown = (e: PointerEvent) => {
      try {
        this.unlock();
        if (this.teacherMode) return;
        const target = e.target as Element | null;
        if (!target || typeof target.closest !== 'function') return;

        // Avoid double pops when dragging volume range sliders
        if (target.closest('input[type="range"]')) return;

        const el = target.closest(
          'button, [role="button"], [role="radio"], [role="tab"]'
        ) as HTMLElement | null;
        if (!el) return;

        const isDisabled =
          ('disabled' in el && Boolean((el as HTMLButtonElement).disabled)) ||
          el.getAttribute('aria-disabled') === 'true';

        const kind = classifyButtonSfx({
          explicitSfx: el.getAttribute('data-sfx'),
          testId: el.getAttribute('data-testid'),
          ariaLabel: el.getAttribute('aria-label'),
          text: el.textContent?.slice(0, 80) ?? '',
          role: el.getAttribute('role'),
          disabled: isDisabled,
          lockedAttr: el.getAttribute('data-locked') === 'true',
        });

        if (kind) {
          this.playByKind(kind);
        }
      } catch {
        // Never break user clicks
      }
    };

    const onKeyDown = () => {
      this.unlock();
    };

    const inspectAddedNode = (node: Node) => {
      if (!(node instanceof Element)) return;
      const ownKind = classifyAddedElementSfx(node.getAttribute('data-testid'));
      if (ownKind) {
        this.playByKind(ownKind);
        return;
      }
      const nested = node.querySelector?.(
        '[data-testid="tutor-msg-robot"],[data-testid="bridge-tutor-msg-robot"],[data-testid="race-tutor-msg-robot"],[data-testid="happy-feedback-bubble"],[data-testid="confused-feedback-bubble"],[data-testid="bridge-victory-modal"],[data-testid="race-victory-modal"],[data-testid="factory-victory-modal"],[data-testid="diagnostic-summary"],[data-testid="associative-bonus-banner"],[data-testid="lock-guide-arrow"],[data-testid="soft-drag-warning-toast"],[data-testid="student-login-error"],[data-testid="student-pin-error"],[data-testid="teacher-login-error"]'
      );
      if (nested) {
        const nestedKind = classifyAddedElementSfx(nested.getAttribute('data-testid'));
        if (nestedKind) {
          this.playByKind(nestedKind);
        }
      }
    };

    const observer =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver((mutations) => {
            try {
              if (this.teacherMode || !this.sfxEnabled) return;
              for (const m of mutations) {
                if (m.type === 'childList') {
                  for (const added of m.addedNodes) {
                    inspectAddedNode(added);
                  }
                } else if (m.type === 'attributes' && m.attributeName === 'class') {
                  const target = m.target as Element;
                  const cls = target.getAttribute('class') ?? '';
                  const animKind = classifyAnimationClassSfx(cls);
                  if (animKind) {
                    this.playByKind(animKind);
                  }
                }
              }
            } catch {
              // Ignore observer errors safely
            }
          })
        : null;

    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    window.addEventListener('keydown', onKeyDown, { capture: true, passive: true });
    observer?.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      observer?.disconnect();
    };
  }
}

export const sfxManager = new SfxManager();
