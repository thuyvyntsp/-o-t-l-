import {
  BGM_FADE_IN_MS,
  BGM_FADE_OUT_MS,
  BGM_STORAGE_KEY,
  clampVolume,
  computeEffectiveBgmGain,
  getThemeAudioUrl,
  isValidAudioResponse,
  midiToFrequency,
  parseBgmPreferences,
  serializeBgmPreferences,
  type BgmTheme,
  type PlayableBgmTheme,
} from './bgmLogic';

export type BgmSourceKind = 'none' | 'mp3' | 'synth';

export interface BgmSnapshot {
  theme: BgmTheme;
  enabled: boolean;
  volume: number;
  ducked: boolean;
  isPlaying: boolean;
  isUnlocked: boolean;
  source: BgmSourceKind;
}

interface SynthThemePattern {
  bpm: number;
  stepsPerBeat: number;
  filterHz: number;
  melodyGain: number;
  bassGain: number;
  arpGain: number;
  wave: OscillatorType;
  decaySec: number;
  // Arrays of 16 steps (MIDI note numbers, null = rest)
  melody: Array<number | null>;
  bass: Array<number | null>;
  arp: Array<number | null>;
}

// Gentle pentatonic & major arrangements crafted for elementary students
const SYNTH_PATTERNS: Record<PlayableBgmTheme, SynthThemePattern> = {
  // Bright island adventure (C major pentatonic, moderate tempo)
  menu: {
    bpm: 108,
    stepsPerBeat: 2,
    filterHz: 2200,
    melodyGain: 0.24,
    bassGain: 0.16,
    arpGain: 0.09,
    wave: 'triangle',
    decaySec: 0.28,
    melody: [72, 74, 76, null, 79, 76, 74, 72, 74, 76, 79, null, 81, 79, 76, null],
    bass: [48, null, null, null, 55, null, null, null, 53, null, null, null, 55, null, 52, null],
    arp: [60, 64, 67, 64, 62, 67, 71, 67, 65, 69, 72, 69, 64, 67, 72, 67],
  },
  // Calm slow focus music for Entry Diagnostic (F major, warm soft tone)
  test: {
    bpm: 74,
    stepsPerBeat: 2,
    filterHz: 1450,
    melodyGain: 0.18,
    bassGain: 0.11,
    arpGain: 0.07,
    wave: 'sine',
    decaySec: 0.52,
    melody: [65, null, 69, null, 72, null, 69, null, 67, null, 70, null, 69, null, null, null],
    bass: [53, null, null, null, 50, null, null, null, 46, null, null, null, 48, null, null, null],
    arp: [60, null, 65, null, 62, null, 65, null, 58, null, 62, null, 60, null, 64, null],
  },
  // Cheerful, lightly upbeat diner marimba (G major)
  game1: {
    bpm: 118,
    stepsPerBeat: 2,
    filterHz: 2350,
    melodyGain: 0.23,
    bassGain: 0.15,
    arpGain: 0.1,
    wave: 'triangle',
    decaySec: 0.21,
    melody: [74, 79, 76, 74, 71, null, 74, 76, 79, 76, 74, 71, 69, null, 71, 74],
    bass: [55, null, 50, null, 52, null, 47, null, 48, null, 55, null, 50, null, 54, null],
    arp: [67, 71, 74, 71, 64, 67, 71, 67, 60, 64, 67, 64, 62, 66, 69, 66],
  },
  // Airy exploratory canyon theme (D major)
  game2: {
    bpm: 98,
    stepsPerBeat: 2,
    filterHz: 1950,
    melodyGain: 0.22,
    bassGain: 0.14,
    arpGain: 0.1,
    wave: 'triangle',
    decaySec: 0.36,
    melody: [74, null, 78, 81, 79, null, 76, null, 74, null, 76, 78, 76, null, 74, null],
    bass: [50, null, null, 57, 55, null, null, 52, 47, null, null, 54, 49, null, 50, null],
    arp: [62, 66, 69, 74, 67, 71, 74, 71, 62, 66, 69, 74, 64, 69, 73, 69],
  },
  // Friendly faster racing pulse (C major pentatonic, exciting yet soft)
  game3: {
    bpm: 132,
    stepsPerBeat: 2,
    filterHz: 2450,
    melodyGain: 0.22,
    bassGain: 0.16,
    arpGain: 0.1,
    wave: 'triangle',
    decaySec: 0.18,
    melody: [72, 76, 79, 76, 81, 79, 76, 74, 72, 74, 76, 79, 84, 81, 79, null],
    bass: [48, null, 55, null, 53, null, 55, null, 52, null, 57, null, 55, null, 50, null],
    arp: [60, 67, 64, 67, 65, 72, 69, 72, 64, 67, 72, 67, 62, 67, 71, 67],
  },
  // Playful steady conveyor rhythm (C major / A minor groove)
  game4: {
    bpm: 112,
    stepsPerBeat: 2,
    filterHz: 2100,
    melodyGain: 0.22,
    bassGain: 0.16,
    arpGain: 0.11,
    wave: 'triangle',
    decaySec: 0.2,
    melody: [72, 71, 69, 72, 76, null, 74, 72, 69, 72, 76, 79, 76, 74, 72, null],
    bass: [57, null, 52, null, 53, null, 55, null, 57, null, 52, null, 50, null, 55, null],
    arp: [60, 64, 69, 64, 65, 69, 72, 69, 60, 64, 69, 64, 62, 67, 71, 67],
  },
};

function readInitialPrefs() {
  if (typeof window === 'undefined') {
    return parseBgmPreferences(null);
  }
  try {
    return parseBgmPreferences(window.localStorage.getItem(BGM_STORAGE_KEY));
  } catch {
    return parseBgmPreferences(null);
  }
}

function savePrefs(enabled: boolean, volume: number) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      BGM_STORAGE_KEY,
      serializeBgmPreferences({ enabled, volume })
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

class BgmManager {
  private theme: BgmTheme = 'off';
  private activePlayableTheme: PlayableBgmTheme | null = null;
  private enabled: boolean;
  private volume: number;
  private unlocked = false;
  private pageHidden = false;
  private autoSpeechActive = false;
  private manualSpeechCount = 0;
  private source: BgmSourceKind = 'none';
  private isPlaying = false;

  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private synthFilter: BiquadFilterNode | null = null;
  private synthSchedulerTimer: number | null = null;
  private synthNextNoteTime = 0;
  private synthStepIndex = 0;

  private audioEl: HTMLAudioElement | null = null;
  private mp3Availability = new Map<PlayableBgmTheme, boolean>();
  private mp3FadeTimer: number | null = null;
  private currentFadeToken = 0;

  private speechPollTimer: number | null = null;
  private listeners = new Set<() => void>();
  private unlockListenersBound = false;
  private visibilityBound = false;

  constructor() {
    const initial = readInitialPrefs();
    this.enabled = initial.enabled;
    this.volume = initial.volume;

    if (typeof window !== 'undefined') {
      this.pageHidden = Boolean(document.hidden);
      this.bindUnlockListeners();
      this.bindVisibilityListener();
      this.startSpeechMonitor();
    }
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

  getSnapshot(): BgmSnapshot {
    return {
      theme: this.theme,
      enabled: this.enabled,
      volume: this.volume,
      ducked: this.isDucked(),
      isPlaying: this.isPlaying,
      isUnlocked: this.unlocked,
      source: this.source,
    };
  }

  private isDucked(): boolean {
    return this.autoSpeechActive || this.manualSpeechCount > 0;
  }

  private getTargetGain(theme: BgmTheme = this.theme): number {
    return computeEffectiveBgmGain({
      theme,
      enabled: this.enabled,
      volume: this.volume,
      ducked: this.isDucked(),
    });
  }

  private bindUnlockListeners() {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;

    const handleFirstGesture = () => {
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
      this.unlock();
    };

    window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });
  }

  private bindVisibilityListener() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;

    document.addEventListener('visibilitychange', () => {
      this.pageHidden = Boolean(document.hidden);
      if (this.pageHidden) {
        this.pauseImmediate();
      } else {
        this.resumeIfReady();
      }
    });
  }

  private startSpeechMonitor() {
    if (this.speechPollTimer !== null || typeof window === 'undefined') return;
    this.speechPollTimer = window.setInterval(() => {
      if (!('speechSynthesis' in window)) return;
      const synth = window.speechSynthesis;
      const speakingNow = Boolean(synth.speaking || synth.pending);
      if (speakingNow !== this.autoSpeechActive) {
        this.autoSpeechActive = speakingNow;
        this.applyVolumeSmooth(180);
        this.emit();
      }
    }, 150);
  }

  setSpeechDucking(active: boolean) {
    if (active) {
      this.manualSpeechCount += 1;
    } else {
      this.manualSpeechCount = Math.max(0, this.manualSpeechCount - 1);
    }
    this.applyVolumeSmooth(180);
    this.emit();
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.audioCtx = new Ctor();
      this.synthFilter = this.audioCtx.createBiquadFilter();
      this.synthFilter.type = 'lowpass';
      this.synthFilter.frequency.value = 2100;
      this.synthFilter.Q.value = 0.7;

      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = 0;

      this.synthFilter.connect(this.masterGain);
      this.masterGain.connect(this.audioCtx.destination);
    }
    return this.audioCtx;
  }

  unlock() {
    const firstUnlock = !this.unlocked;
    this.unlocked = true;
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Ignore resume rejection if browser requires another gesture
      });
    }
    if (firstUnlock) {
      this.emit();
    }
    if (this.enabled && !this.pageHidden && this.theme !== 'off') {
      void this.transitionToTheme(this.theme);
    }
  }

  setTheme(nextTheme: BgmTheme) {
    if (nextTheme === this.theme) return;
    this.theme = nextTheme;
    this.emit();

    if (nextTheme === 'off') {
      void this.fadeOutAndStop();
      return;
    }

    if (!this.enabled || !this.unlocked || this.pageHidden) {
      return;
    }

    void this.transitionToTheme(nextTheme);
  }

  setEnabled(nextEnabled: boolean) {
    this.enabled = Boolean(nextEnabled);
    savePrefs(this.enabled, this.volume);
    if (this.enabled) {
      this.unlock();
      if (this.theme !== 'off' && !this.pageHidden) {
        void this.transitionToTheme(this.theme);
      }
    } else {
      void this.fadeOutAndStop();
    }
    this.emit();
  }

  toggleEnabled() {
    this.setEnabled(!this.enabled);
  }

  setVolume(nextVolume: number) {
    this.volume = clampVolume(nextVolume);
    savePrefs(this.enabled, this.volume);
    this.applyVolumeSmooth(90);
    this.emit();
  }

  private clearMp3FadeTimer() {
    if (this.mp3FadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.mp3FadeTimer);
      this.mp3FadeTimer = null;
    }
  }

  private fadeMp3Volume(el: HTMLAudioElement, target: number, durationMs: number): Promise<void> {
    this.clearMp3FadeTimer();
    if (typeof window === 'undefined' || durationMs <= 0) {
      el.volume = Math.max(0, Math.min(1, target));
      return Promise.resolve();
    }

    const startVol = el.volume;
    const clampedTarget = Math.max(0, Math.min(1, target));
    const delta = clampedTarget - startVol;
    if (Math.abs(delta) < 0.002) {
      el.volume = clampedTarget;
      return Promise.resolve();
    }

    const stepMs = 25;
    const totalSteps = Math.max(1, Math.round(durationMs / stepMs));
    let step = 0;

    return new Promise<void>((resolve) => {
      this.mp3FadeTimer = window.setInterval(() => {
        step += 1;
        const progress = Math.min(1, step / totalSteps);
        el.volume = Math.max(0, Math.min(1, startVol + delta * progress));
        if (progress >= 1) {
          this.clearMp3FadeTimer();
          resolve();
        }
      }, stepMs);
    });
  }

  private rampSynthGain(target: number, durationMs: number) {
    if (!this.audioCtx || !this.masterGain) return;
    const now = this.audioCtx.currentTime;
    const clamped = Math.max(0, Math.min(1, target));
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(clamped, now + Math.max(0.02, durationMs / 1000));
  }

  private applyVolumeSmooth(durationMs: number) {
    if (!this.isPlaying) return;
    const target = this.getTargetGain();
    if (this.source === 'mp3' && this.audioEl) {
      void this.fadeMp3Volume(this.audioEl, target, durationMs);
    } else if (this.source === 'synth') {
      this.rampSynthGain(target, durationMs);
    }
  }

  private pauseImmediate() {
    this.currentFadeToken += 1;
    this.clearMp3FadeTimer();
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.stopSynthScheduler();
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend().catch(() => {});
    }
    this.isPlaying = false;
    this.emit();
  }

  private resumeIfReady() {
    if (!this.enabled || !this.unlocked || this.pageHidden || this.theme === 'off') {
      return;
    }
    const ctx = this.audioCtx;
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    void this.transitionToTheme(this.theme);
  }

  private async fadeOutCurrent(token: number) {
    if (!this.isPlaying) return;
    if (this.source === 'mp3' && this.audioEl) {
      await this.fadeMp3Volume(this.audioEl, 0, BGM_FADE_OUT_MS);
      if (token !== this.currentFadeToken) return;
      this.audioEl.pause();
    } else if (this.source === 'synth') {
      this.rampSynthGain(0, BGM_FADE_OUT_MS);
      await new Promise((r) => window.setTimeout(r, BGM_FADE_OUT_MS));
      if (token !== this.currentFadeToken) return;
      this.stopSynthScheduler();
    }
  }

  private async fadeOutAndStop() {
    const token = ++this.currentFadeToken;
    await this.fadeOutCurrent(token);
    if (token !== this.currentFadeToken) return;
    this.activePlayableTheme = null;
    this.source = 'none';
    this.isPlaying = false;
    this.emit();
  }

  private async probeMp3Available(theme: PlayableBgmTheme): Promise<boolean> {
    if (this.mp3Availability.has(theme)) {
      return Boolean(this.mp3Availability.get(theme));
    }
    if (typeof fetch === 'undefined') {
      this.mp3Availability.set(theme, false);
      return false;
    }
    const url = getThemeAudioUrl(theme);
    try {
      const res = await fetch(url, { method: 'HEAD' });
      const valid = isValidAudioResponse(res.ok, res.headers.get('content-type'));
      this.mp3Availability.set(theme, valid);
      return valid;
    } catch {
      this.mp3Availability.set(theme, false);
      return false;
    }
  }

  private async transitionToTheme(nextTheme: PlayableBgmTheme) {
    const token = ++this.currentFadeToken;

    // Fade out 0.4s first if switching from another playing track
    if (this.isPlaying && this.activePlayableTheme !== nextTheme) {
      await this.fadeOutCurrent(token);
      if (token !== this.currentFadeToken) return;
    }

    if (!this.enabled || this.pageHidden || this.theme !== nextTheme) {
      this.isPlaying = false;
      this.emit();
      return;
    }

    const canUseMp3 = await this.probeMp3Available(nextTheme);
    if (token !== this.currentFadeToken) return;
    if (!this.enabled || this.pageHidden || this.theme !== nextTheme) return;

    if (canUseMp3) {
      const started = await this.startMp3(nextTheme, token);
      if (started) return;
      if (token !== this.currentFadeToken) return;
    }

    this.startSynth(nextTheme);
  }

  private async startMp3(theme: PlayableBgmTheme, token: number): Promise<boolean> {
    if (typeof Audio === 'undefined') return false;
    const url = getThemeAudioUrl(theme);
    this.stopSynthScheduler();

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.audioEl.preload = 'auto';
    }

    const el = this.audioEl;
    if (!el.src.endsWith(url)) {
      el.src = url;
      el.currentTime = 0;
    }
    el.volume = 0;

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        el.removeEventListener('error', onError);
        resolve(ok);
      };
      const onError = () => {
        this.mp3Availability.set(theme, false);
        done(false);
      };
      el.addEventListener('error', onError, { once: true });

      el.play()
        .then(() => {
          if (token !== this.currentFadeToken) {
            el.pause();
            done(false);
            return;
          }
          this.source = 'mp3';
          this.activePlayableTheme = theme;
          this.isPlaying = true;
          this.emit();
          void this.fadeMp3Volume(el, this.getTargetGain(theme), BGM_FADE_IN_MS);
          done(true);
        })
        .catch((err: unknown) => {
          const isAutoplayBlock =
            err instanceof DOMException && err.name === 'NotAllowedError';
          if (!isAutoplayBlock) {
            this.mp3Availability.set(theme, false);
          }
          done(false);
        });
    });
  }

  private stopSynthScheduler() {
    if (this.synthSchedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.synthSchedulerTimer);
      this.synthSchedulerTimer = null;
    }
  }

  private startSynth(theme: PlayableBgmTheme) {
    if (this.audioEl) {
      this.audioEl.pause();
    }
    const ctx = this.ensureAudioContext();
    if (!ctx || !this.masterGain || !this.synthFilter) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const pattern = SYNTH_PATTERNS[theme];
    this.synthFilter.frequency.setValueAtTime(pattern.filterHz, ctx.currentTime);

    this.stopSynthScheduler();
    this.source = 'synth';
    this.activePlayableTheme = theme;
    this.isPlaying = true;
    this.synthStepIndex = 0;
    this.synthNextNoteTime = ctx.currentTime + 0.04;

    // Fade in smoothly over 0.4s
    this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
    this.masterGain.gain.setValueAtTime(0, ctx.currentTime);
    this.rampSynthGain(this.getTargetGain(theme), BGM_FADE_IN_MS);

    const stepSec = 60 / pattern.bpm / pattern.stepsPerBeat;
    const lookaheadSec = 0.22;

    const scheduleStep = () => {
      if (!this.audioCtx || !this.isPlaying || this.source !== 'synth') return;
      while (this.synthNextNoteTime < this.audioCtx.currentTime + lookaheadSec) {
        const idx = this.synthStepIndex % pattern.melody.length;
        const when = this.synthNextNoteTime;

        const mNote = pattern.melody[idx];
        if (mNote !== null) {
          this.playMarimbaNote(mNote, when, pattern.decaySec, pattern.melodyGain, pattern.wave, true);
        }
        const bNote = pattern.bass[idx];
        if (bNote !== null) {
          this.playMarimbaNote(bNote, when, pattern.decaySec * 2.1, pattern.bassGain, 'sine', false);
        }
        const aNote = pattern.arp[idx];
        if (aNote !== null) {
          this.playMarimbaNote(aNote, when, pattern.decaySec * 0.9, pattern.arpGain, 'sine', false);
        }

        this.synthNextNoteTime += stepSec;
        this.synthStepIndex += 1;
      }
    };

    scheduleStep();
    this.synthSchedulerTimer = window.setInterval(scheduleStep, 80);
    this.emit();
  }

  private playMarimbaNote(
    midi: number,
    when: number,
    decaySec: number,
    peakGain: number,
    wave: OscillatorType,
    addWarmOvertone: boolean
  ) {
    if (!this.audioCtx || !this.synthFilter) return;
    const ctx = this.audioCtx;
    const freq = midiToFrequency(midi);

    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, when);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(peakGain, when + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, when + decaySec);

    osc.connect(env);
    env.connect(this.synthFilter);
    osc.start(when);
    osc.stop(when + decaySec + 0.03);

    // Subtle soft sine overtone for warm marimba / electric-piano sheen
    if (addWarmOvertone) {
      const overtone = ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, when);

      const overEnv = ctx.createGain();
      overEnv.gain.setValueAtTime(0.0001, when);
      overEnv.gain.linearRampToValueAtTime(peakGain * 0.18, when + 0.01);
      overEnv.gain.exponentialRampToValueAtTime(0.0001, when + decaySec * 0.55);

      overtone.connect(overEnv);
      overEnv.connect(this.synthFilter);
      overtone.start(when);
      overtone.stop(when + decaySec * 0.6);
    }
  }
}

export const bgmManager = new BgmManager();

/**
 * Shared helper for Vietnamese TTS narration that guarantees BGM auto-ducking
 * to 25% even before browsers flip window.speechSynthesis.speaking.
 */
export function speakVietnameseWithDucking(
  text: string,
  options?: { rate?: number; pitch?: number; onEnd?: () => void }
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  try {
    synth.cancel();
  } catch {
    // Ignore cancel errors on restricted browsers
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'vi-VN';
  utterance.rate = options?.rate ?? 0.95;
  utterance.pitch = options?.pitch ?? 1.05;

  const voices = synth.getVoices();
  const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
  if (viVoice) {
    utterance.voice = viVoice;
  }

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    bgmManager.setSpeechDucking(false);
    options?.onEnd?.();
  };

  bgmManager.setSpeechDucking(true);
  utterance.onend = release;
  utterance.onerror = release;

  try {
    synth.speak(utterance);
  } catch {
    release();
  }
}
