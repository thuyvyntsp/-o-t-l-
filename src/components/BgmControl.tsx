import { useEffect, useRef, useState } from 'react';
import { ChevronUp, Music, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { bgmManager, type BgmSnapshot } from '../lib/bgmManager';
import { sfxManager, type SfxSnapshot } from '../lib/sfxManager';
import { BGM_THEME_LABELS, type PlayableBgmTheme } from '../lib/bgmLogic';

export function BgmControl({ screen }: { screen?: string }) {
  const [snap, setSnap] = useState<BgmSnapshot>(() => bgmManager.getSnapshot());
  const [sfxSnap, setSfxSnap] = useState<SfxSnapshot>(() => sfxManager.getSnapshot());
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimer = useRef<number | null>(null);

  useEffect(() => {
    setSnap(bgmManager.getSnapshot());
    setSfxSnap(sfxManager.getSnapshot());
    const unsubBgm = bgmManager.subscribe(() => {
      setSnap(bgmManager.getSnapshot());
    });
    const unsubSfx = sfxManager.subscribe(() => {
      setSfxSnap(sfxManager.getSnapshot());
    });
    return () => {
      unsubBgm();
      unsubSfx();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (hoverCloseTimer.current !== null) {
        window.clearTimeout(hoverCloseTimer.current);
      }
    };
  }, []);

  if (snap.theme === 'off') {
    return null;
  }

  const bgmPct = Math.round((snap.enabled ? snap.volume : 0) * 100);
  const sfxPct = Math.round((sfxSnap.sfxEnabled ? sfxSnap.sfxVolume : 0) * 100);
  const themeLabel = BGM_THEME_LABELS[snap.theme as PlayableBgmTheme] ?? 'Nhạc nền';
  const showPopover = open || hovered;
  const anchorRight = screen === 'login';
  const positionClass = anchorRight
    ? 'fixed bottom-3 right-3 z-50 items-end'
    : screen === 'game1'
    ? 'fixed bottom-[70px] left-2.5 sm:bottom-3 sm:left-3 z-50 items-start'
    : screen === 'game2' || screen === 'game3'
    ? 'fixed bottom-[78px] left-3 z-50 items-start'
    : screen === 'game4'
    ? 'fixed bottom-[76px] left-3 xl:bottom-3 xl:left-3 z-50 items-start'
    : 'fixed bottom-3 left-3 z-50 items-start';

  const handleMouseEnter = () => {
    if (hoverCloseTimer.current !== null) {
      window.clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
    setHovered(true);
  };

  const handleMouseLeave = () => {
    if (hoverCloseTimer.current !== null) {
      window.clearTimeout(hoverCloseTimer.current);
    }
    hoverCloseTimer.current = window.setTimeout(() => {
      setHovered(false);
    }, 180);
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`${positionClass} flex flex-col gap-2 select-none`}
      data-testid="bgm-control"
    >
      {showPopover && (
        <div
          role="region"
          aria-label="Điều chỉnh âm thanh nhạc nền và hiệu ứng"
          data-testid="bgm-volume-popover"
          className="w-64 rounded-2xl bg-[#FFFDF7]/98 border-2 border-[#5C3A21] shadow-[0_6px_0_rgba(92,58,33,0.18)] p-3 flex flex-col gap-3 backdrop-blur-xs"
        >
          {/* Row 1: Background Music (BGM) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Music className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="font-display font-extrabold text-xs text-[#3B2314] truncate">
                  Nhạc nền (BGM)
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-display font-extrabold text-[11px] text-[#7C4D27] tabular-nums w-8 text-right">
                  {bgmPct}%
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={snap.enabled}
                  aria-label="Bật hoặc tắt nhạc nền"
                  data-testid="bgm-switch-btn"
                  data-sfx="click"
                  onClick={() => bgmManager.toggleEnabled()}
                  className={`relative w-9 h-5 rounded-full border border-[#5C3A21] transition-colors cursor-pointer ${
                    snap.enabled ? 'bg-emerald-500' : 'bg-[#E5D7C3]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white border border-[#5C3A21]/40 transition-transform ${
                      snap.enabled ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(snap.volume * 100)}
              aria-label="Âm lượng nhạc nền"
              data-testid="bgm-volume-slider"
              onChange={(e) => {
                const pct = Number(e.target.value);
                bgmManager.setVolume(pct / 100);
                if (pct > 0 && !snap.enabled) {
                  bgmManager.setEnabled(true);
                }
              }}
              className="w-full h-2 rounded-full appearance-none bg-[#E7D2B6] accent-amber-500 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            />
            <div className="flex items-center justify-between text-[11px] font-bold text-[#7C4D27]">
              <span className="truncate">{themeLabel}</span>
              <span className="shrink-0 ml-1">
                {snap.theme === 'test' ? 'Chế độ êm' : snap.ducked ? 'Tạm nhỏ' : snap.enabled ? 'Đang bật' : 'Đã tắt'}
              </span>
            </div>
          </div>

          <div className="h-px bg-[#EAD8BE]" />

          {/* Row 2: Sound Effects (SFX) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span className="font-display font-extrabold text-xs text-[#3B2314] truncate">
                  Hiệu ứng bấm nút (SFX)
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-display font-extrabold text-[11px] text-[#7C4D27] tabular-nums w-8 text-right">
                  {sfxPct}%
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={sfxSnap.sfxEnabled}
                  aria-label="Bật hoặc tắt hiệu ứng âm thanh"
                  data-testid="sfx-switch-btn"
                  data-sfx="none"
                  onClick={() => sfxManager.toggleEnabled()}
                  className={`relative w-9 h-5 rounded-full border border-[#5C3A21] transition-colors cursor-pointer ${
                    sfxSnap.sfxEnabled ? 'bg-sky-500' : 'bg-[#E5D7C3]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white border border-[#5C3A21]/40 transition-transform ${
                      sfxSnap.sfxEnabled ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(sfxSnap.sfxVolume * 100)}
              aria-label="Âm lượng hiệu ứng bấm nút"
              data-testid="sfx-volume-slider"
              onChange={(e) => {
                const pct = Number(e.target.value);
                sfxManager.setVolume(pct / 100);
                if (pct > 0 && !sfxSnap.sfxEnabled) {
                  sfxManager.setEnabled(true);
                }
              }}
              className="w-full h-2 rounded-full appearance-none bg-[#D9E7F2] accent-sky-500 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            />
          </div>
        </div>
      )}

      <div className={`flex items-center gap-1.5 ${anchorRight ? 'flex-row-reverse' : ''}`}>
        <button
          type="button"
          onClick={() => bgmManager.toggleEnabled()}
          aria-pressed={snap.enabled}
          aria-label={snap.enabled ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
          title={snap.enabled ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
          data-testid="bgm-toggle-btn"
          data-sfx="click"
          className={`tactile-btn w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 border-[#5C3A21] shadow-[0_3px_0_#5C3A21] flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 ${
            snap.enabled
              ? 'bg-amber-300 hover:bg-amber-200 text-[#3B2314]'
              : 'bg-[#FFFDF7]/95 hover:bg-amber-50 text-[#8B6F56]'
          }`}
        >
          {snap.enabled ? (
            <Volume2 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" strokeWidth={2.4} />
          ) : (
            <VolumeX className="w-4 h-4 sm:w-[18px] sm:h-[18px]" strokeWidth={2.4} />
          )}
        </button>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Mở bảng chỉnh âm lượng nhạc nền và hiệu ứng"
          title="Chỉnh âm lượng"
          data-testid="bgm-slider-toggle"
          data-sfx="click"
          className="tactile-btn w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#FFFDF7]/95 hover:bg-amber-50 border-2 border-[#5C3A21] shadow-[0_2px_0_#5C3A21] text-[#5C3A21] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <ChevronUp
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              showPopover ? 'rotate-180' : ''
            }`}
            strokeWidth={2.8}
          />
        </button>
      </div>
    </div>
  );
}
