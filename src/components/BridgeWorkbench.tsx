import { ArrowUp, Check, Lock, Minus, Plus, Scissors, Trash2 } from 'lucide-react';
import type { BridgeLevelConfig } from '../game/bridgeLevels';
import {
  getPlacedLengthOnBridge,
  isPlankSyncedWithGap,
  type BridgeLevelState,
  type GuideTargetId,
} from '../game/bridgeLogic';
import type { Fraction } from '../game/types';
import { FractionDisplay } from './FractionDisplay';

interface BridgeWorkbenchProps {
  level: BridgeLevelConfig;
  state: BridgeLevelState;
  spotlightTarget: GuideTargetId | null;
  shakeTarget: string | null;
  subdivideFlashId: string | null;
  onTapPlank: (plankId: string) => void;
  onSawSegment: (plankId: string) => void;
  onSelectBlueprintSlot: (slot: 'num' | 'den') => void;
  onPickBlueprintNumber: (value: number) => void;
  onClearBlueprintSlot: (slot: 'num' | 'den') => void;
  onUpdateAreaGrid: (patch: {
    lengthDen?: number;
    lengthNum?: number;
    widthDen?: number;
    widthNum?: number;
  }) => void;
  onToggleAreaBoard: () => void;
  onConfirmLevel9Step1: () => void;
  onSelectLevel9Card: (card: Fraction) => void;
  onAddSupplyPlank: () => void;
}

const BLUEPRINT_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];
const AREA_DIVISIONS = [2, 3, 4, 5];

export function BridgeWorkbench({
  level,
  state,
  spotlightTarget,
  shakeTarget,
  subdivideFlashId,
  onTapPlank,
  onSawSegment,
  onSelectBlueprintSlot,
  onPickBlueprintNumber,
  onClearBlueprintSlot,
  onUpdateAreaGrid,
  onToggleAreaBoard,
  onConfirmLevel9Step1,
  onSelectLevel9Card,
  onAddSupplyPlank,
}: BridgeWorkbenchProps) {
  const isSpotlight = (id: GuideTargetId) => spotlightTarget === id;

  // --- CASE 1: Nhịp 3 — Technical Blueprint (Reverse Equivalent Fraction) ---
  if (level.kind === 'blueprint_equiv') {
    const { num, den, activeSlot } = state.blueprint;
    return (
      <section
        className="relative w-full h-[215px] sm:h-[235px] shrink-0 wood-counter-surface border-t-[3px] border-[#8D5524] px-3 sm:px-6 py-2.5 flex items-center justify-center"
        aria-label="Bàn chế tác Bản Vẽ Kỹ Thuật"
        data-testid="bridge-workbench"
      >
        <div
          className={`w-full max-w-3xl h-full rounded-2xl bg-[#0F2A47] border-[3px] border-[#38BDF8] shadow-[0_4px_0_#082F49] px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-sky-50 ${
            isSpotlight('blueprint-slots') ? 'ring-4 ring-amber-300/90' : ''
          }`}
          data-testid="blueprint-panel"
        >
          {/* Left: Visual Blueprint Equation */}
          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            <div className="text-left">
              <p className="text-[11px] font-bold text-sky-300">Bản Vẽ Kỹ Thuật</p>
              <p className="font-display font-extrabold text-sm sm:text-base text-white">
                Quy đồng khe chia 6 phần
              </p>
            </div>

            <div className="flex items-center gap-3 bg-[#082F49] border-2 border-sky-400/50 rounded-2xl px-4 py-2">
              <FractionDisplay fraction={{ num: 2, den: 3 }} size="lg" className="text-amber-300" />
              <span className="font-display font-extrabold text-2xl text-sky-200">=</span>

              {/* Interactive Numerator & Denominator Slots */}
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    num !== null ? onClearBlueprintSlot('num') : onSelectBlueprintSlot('num')
                  }
                  data-testid="blueprint-slot-num"
                  aria-label={`Ô Tử số: ${num ?? 'chưa điền'}`}
                  className={`tactile-btn min-w-[52px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl tabular-nums flex items-center justify-center cursor-pointer transition-colors ${
                    activeSlot === 'num'
                      ? 'bg-amber-300 text-[#3B2314] border-white shadow-[0_0_0_3px_rgba(251,191,36,0.55)]'
                      : num !== null
                        ? 'bg-sky-100 text-[#0F2A47] border-sky-300'
                        : 'bg-[#0C4A6E] text-sky-200 border-dashed border-sky-300'
                  }`}
                >
                  {num ?? '?'}
                </button>
                <span className="w-12 h-[3px] rounded-full bg-sky-200" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() =>
                    den !== null ? onClearBlueprintSlot('den') : onSelectBlueprintSlot('den')
                  }
                  data-testid="blueprint-slot-den"
                  aria-label={`Ô Mẫu số: ${den ?? 'chưa điền'}`}
                  className={`tactile-btn min-w-[52px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl tabular-nums flex items-center justify-center cursor-pointer transition-colors ${
                    activeSlot === 'den'
                      ? 'bg-amber-300 text-[#3B2314] border-white shadow-[0_0_0_3px_rgba(251,191,36,0.55)]'
                      : den !== null
                        ? 'bg-sky-100 text-[#0F2A47] border-sky-300'
                        : 'bg-[#0C4A6E] text-sky-200 border-dashed border-sky-300'
                  }`}
                >
                  {den ?? '?'}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Tappable Number Tiles 1..8 */}
          <div className="flex flex-col items-center sm:items-end gap-1.5">
            <span className="text-xs font-bold text-amber-200">
              Đang chọn: {activeSlot === 'num' ? 'Ô Tử số (trên)' : 'Ô Mẫu số (dưới)'}
            </span>
            <div className="grid grid-cols-4 gap-2" data-testid="blueprint-number-pad">
              {BLUEPRINT_NUMBERS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onPickBlueprintNumber(n)}
                  data-testid={`blueprint-num-${n}`}
                  aria-label={`Chọn số ${n}`}
                  className="tactile-btn min-w-[46px] min-h-[44px] rounded-xl bg-[#FFFDF7] hover:bg-amber-200 text-[#0F2A47] border-2 border-sky-300 shadow-[0_3px_0_#0369A1] font-display font-extrabold text-xl tabular-nums cursor-pointer"
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // --- CASE 2: Nhịp 9 Step 2 — Simplification Blueprint (ONLY Step 2 visible!) ---
  if (level.kind === 'area_then_reduce' && state.level9Step === 2) {
    const areaNum = state.areaGrid.lengthNum * state.areaGrid.widthNum;
    const areaDen = state.areaGrid.lengthDen * state.areaGrid.widthDen;

    return (
      <section
        className="relative w-full h-[215px] sm:h-[235px] shrink-0 wood-counter-surface border-t-[3px] border-[#8D5524] px-3 sm:px-6 py-2.5 flex items-center justify-center"
        aria-label="Bước 2: Bản Vẽ Kỹ Thuật rút gọn phân số"
        data-testid="bridge-workbench"
      >
        <div
          className={`w-full max-w-3xl h-full rounded-2xl bg-[#0F2A47] border-[3px] border-[#38BDF8] shadow-[0_4px_0_#082F49] px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-4 text-sky-50 ${
            isSpotlight('reduce-choices') ? 'ring-4 ring-amber-300/90' : ''
          }`}
          data-testid="level9-step2-blueprint"
        >
          {/* Left: Created 6/12 m² Board Preview */}
          <div className="flex items-center gap-3.5 shrink-0">
            <div
              className="w-24 h-24 rounded-xl bg-sky-950 border-2 border-sky-300 p-1.5 grid gap-0.5 shrink-0"
              style={{
                gridTemplateColumns: `repeat(${state.areaGrid.lengthDen}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${state.areaGrid.widthDen}, minmax(0, 1fr))`,
              }}
              aria-hidden="true"
            >
              {Array.from({ length: areaDen }).map((_, idx) => {
                const row = Math.floor(idx / state.areaGrid.lengthDen);
                const col = idx % state.areaGrid.lengthDen;
                const filled = row < state.areaGrid.widthNum && col < state.areaGrid.lengthNum;
                return (
                  <div
                    key={idx}
                    className={`rounded-[3px] border ${
                      filled
                        ? 'bg-amber-400 border-amber-700'
                        : 'bg-sky-900/60 border-sky-600/50'
                    }`}
                  />
                );
              })}
            </div>

            <div>
              <p className="text-xs font-bold text-amber-300">Bước 2 · Bản Vẽ Kỹ Thuật</p>
              <p className="font-display font-extrabold text-base sm:text-lg text-white leading-snug">
                Tấm ván vừa tạo: <span className="text-amber-300 tabular-nums">{areaNum}/{areaDen} m²</span>
              </p>
              <p className="text-xs font-semibold text-sky-200 mt-0.5">
                Chọn đúng thẻ phân số tối giản tương ứng:
              </p>
            </div>
          </div>

          {/* Right: 4 Simplified Fraction Cards */}
          <div className="grid grid-cols-4 gap-2.5 shrink-0" data-testid="level9-reduce-cards">
            {(level.reduceChoices ?? []).map((card) => {
              const selected =
                state.selectedReducedCard?.num === card.num &&
                state.selectedReducedCard?.den === card.den;
              return (
                <button
                  key={`${card.num}-${card.den}`}
                  type="button"
                  onClick={() => onSelectLevel9Card(card)}
                  data-testid={`reduce-card-${card.num}-${card.den}`}
                  aria-pressed={selected}
                  aria-label={`Chọn thẻ phân số tối giản ${card.num}/${card.den} mét vuông`}
                  className={`tactile-btn min-w-[66px] min-h-[72px] rounded-2xl border-[3px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                    selected
                      ? 'bg-emerald-400 text-[#052E16] border-white shadow-[0_4px_0_#065F46] -translate-y-1'
                      : 'bg-[#FFFDF7] hover:bg-amber-100 text-[#0F2A47] border-sky-300 shadow-[0_4px_0_#0369A1]'
                  }`}
                >
                  <FractionDisplay fraction={card} size="md" />
                  <span className="text-[11px] font-extrabold">m²</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  // --- CASE 3: Nhịp 7 & Nhịp 9 Step 1 — Area Grid 1m × 1m ---
  if (level.kind === 'area_grid' || (level.kind === 'area_then_reduce' && state.level9Step === 1)) {
    const { lengthDen, lengthNum, widthDen, widthNum, placedOnBridge } = state.areaGrid;
    const totalCells = lengthDen * widthDen;
    const woodCells = lengthNum * widthNum;

    return (
      <section
        className="relative w-full h-[225px] sm:h-[245px] shrink-0 wood-counter-surface border-t-[3px] border-[#8D5524] px-3 sm:px-6 py-2 flex items-center justify-center"
        aria-label="Khung lưới vuông diện tích 1 mét nhân 1 mét"
        data-testid="bridge-workbench"
      >
        <div className="w-full max-w-4xl h-full flex items-center justify-center gap-4 sm:gap-7">
          {/* Left: Interactive 1m × 1m Square Area Grid */}
          <div className="flex flex-col items-center shrink-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-extrabold text-[#5C3A21] bg-[#FFFDF7] border border-[#C69C6D] rounded-lg px-2 py-0.5 tabular-nums">
                Khung 1m × 1m · Chiều dài: {lengthNum}/{lengthDen} m
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Width vertical indicator */}
              <div className="flex flex-col items-center justify-center text-[11px] font-extrabold text-[#5C3A21] tabular-nums">
                <span>Rộng</span>
                <span className="text-emerald-800">{widthNum}/{widthDen}m</span>
              </div>

              {/* The 1m × 1m Grid Board */}
              <div
                className={`relative w-[156px] h-[156px] sm:w-[172px] sm:h-[172px] rounded-xl bg-[#FFFDF7] border-[3px] border-[#5C3A21] shadow-[0_4px_0_rgba(59,35,20,0.3)] p-1 grid gap-0.5 ${
                  isSpotlight('area-grid') ? 'ring-4 ring-amber-400 animate-idle-spotlight' : ''
                }`}
                style={{
                  gridTemplateColumns: `repeat(${lengthDen}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${widthDen}, minmax(0, 1fr))`,
                }}
                data-testid="area-grid-square"
              >
                {Array.from({ length: totalCells }).map((_, idx) => {
                  const row = Math.floor(idx / lengthDen);
                  const col = idx % lengthDen;
                  const inLength = col < lengthNum;
                  const inWidth = row < widthNum;
                  const isIntersection = inLength && inWidth;

                  return (
                    <div
                      key={idx}
                      className={`rounded-[4px] border transition-colors duration-150 flex items-center justify-center ${
                        isIntersection
                          ? 'bg-gradient-to-br from-amber-400 to-amber-600 border-[#5C3A21] shadow-inner'
                          : inLength
                            ? 'bg-sky-100/90 border-sky-300'
                            : inWidth
                              ? 'bg-emerald-100/90 border-emerald-300'
                              : 'bg-amber-50/50 border-[#D6B28D]'
                      }`}
                    >
                      {isIntersection && (
                        <span className="w-2 h-2 rounded-full bg-amber-100/80" aria-hidden="true" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Length & Width Dimension Controls + Live Area Readout + Install/Confirm CTA */}
          <div className="flex-1 max-w-lg flex flex-col justify-between gap-2 bg-[#FFFDF7]/95 border-2 border-[#8D5524] rounded-2xl p-2.5 sm:p-3 shadow-[0_3px_0_rgba(92,58,33,0.25)]">
            {/* Length Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-extrabold text-sky-900 whitespace-nowrap">
                  Chiều dài:
                </span>
                <div className="flex items-center gap-1" role="group" aria-label="Chia chiều dài">
                  {AREA_DIVISIONS.map((d) => (
                    <button
                      key={`len-d-${d}`}
                      type="button"
                      onClick={() => onUpdateAreaGrid({ lengthDen: d })}
                      data-testid={`area-len-den-${d}`}
                      aria-label={`Chia chiều dài thành ${d} phần`}
                      aria-pressed={lengthDen === d}
                      className={`tactile-btn min-w-[38px] min-h-[38px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl border-2 font-display font-extrabold text-sm cursor-pointer ${
                        lengthDen === d
                          ? 'bg-sky-500 text-white border-sky-800 shadow-[0_2px_0_#075985]'
                          : 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-300'
                      }`}
                    >
                      /{d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateAreaGrid({ lengthNum: lengthNum - 1 })}
                  disabled={lengthNum <= 1}
                  data-testid="area-len-minus"
                  aria-label="Giảm số phần chiều dài"
                  className="tactile-btn min-w-[44px] min-h-[44px] rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 border-2 border-[#8D5524] flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-4 h-4 text-[#3B2314]" />
                </button>
                <span
                  className="min-w-[48px] text-center font-display font-extrabold text-base text-sky-900 tabular-nums"
                  data-testid="area-len-readout"
                >
                  {lengthNum}/{lengthDen}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateAreaGrid({ lengthNum: lengthNum + 1 })}
                  disabled={lengthNum >= lengthDen}
                  data-testid="area-len-plus"
                  aria-label="Tăng số phần chiều dài"
                  className="tactile-btn min-w-[44px] min-h-[44px] rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 border-2 border-[#8D5524] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#3B2314]" />
                </button>
              </div>
            </div>

            {/* Width Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-extrabold text-emerald-900 whitespace-nowrap">
                  Chiều rộng:
                </span>
                <div className="flex items-center gap-1" role="group" aria-label="Chia chiều rộng">
                  {AREA_DIVISIONS.map((d) => (
                    <button
                      key={`wid-d-${d}`}
                      type="button"
                      onClick={() => onUpdateAreaGrid({ widthDen: d })}
                      data-testid={`area-wid-den-${d}`}
                      aria-label={`Chia chiều rộng thành ${d} phần`}
                      aria-pressed={widthDen === d}
                      className={`tactile-btn min-w-[38px] min-h-[38px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl border-2 font-display font-extrabold text-sm cursor-pointer ${
                        widthDen === d
                          ? 'bg-emerald-500 text-white border-emerald-800 shadow-[0_2px_0_#065F46]'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300'
                      }`}
                    >
                      /{d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateAreaGrid({ widthNum: widthNum - 1 })}
                  disabled={widthNum <= 1}
                  data-testid="area-wid-minus"
                  aria-label="Giảm số phần chiều rộng"
                  className="tactile-btn min-w-[44px] min-h-[44px] rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 border-2 border-[#8D5524] flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-4 h-4 text-[#3B2314]" />
                </button>
                <span
                  className="min-w-[48px] text-center font-display font-extrabold text-base text-emerald-900 tabular-nums"
                  data-testid="area-wid-readout"
                >
                  {widthNum}/{widthDen}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateAreaGrid({ widthNum: widthNum + 1 })}
                  disabled={widthNum >= widthDen}
                  data-testid="area-wid-plus"
                  aria-label="Tăng số phần chiều rộng"
                  className="tactile-btn min-w-[44px] min-h-[44px] rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 border-2 border-[#8D5524] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#3B2314]" />
                </button>
              </div>
            </div>

            {/* Bottom Row: Live Wood Cell Area Readout + Tap-to-Install / Confirm Step 1 */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-amber-200">
              <div className="text-xs sm:text-sm font-extrabold text-[#5C3A21] tabular-nums" data-testid="area-cells-readout">
                Ô gỗ: <span className="text-amber-700">{woodCells}/{totalCells} m²</span>
              </div>

              {level.kind === 'area_grid' ? (
                <button
                  type="button"
                  onClick={onToggleAreaBoard}
                  data-testid="area-place-btn"
                  className={`tactile-btn min-h-[44px] px-4 rounded-xl border-2 font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    placedOnBridge
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-600'
                      : 'bg-amber-400 hover:bg-amber-300 text-[#3B2314] border-[#5C3A21] shadow-[0_3px_0_#5C3A21]'
                  }`}
                >
                  <ArrowUp className="w-4 h-4 shrink-0" />
                  <span>{placedOnBridge ? 'Đã lắp lên cầu' : 'Chạm lắp tấm ván lên cầu'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConfirmLevel9Step1}
                  data-testid="level9-confirm-board-btn"
                  className={`tactile-btn min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white border-2 border-emerald-800 shadow-[0_3px_0_#064E3B] font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isSpotlight('btn-confirm-board') ? 'ring-4 ring-amber-300 animate-idle-spotlight' : ''
                  }`}
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Xác nhận tấm ván</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // --- CASE 4: Nhịp 8 — Supply Stack of Identical 2/5 m Planks ---
  if (level.kind === 'multiply_natural' && level.supplyPlank) {
    const placedLen = getPlacedLengthOnBridge(state);
    const remaining = level.supplyPlank.maxCount - state.supplyPlacedCount;

    return (
      <section
        className="relative w-full h-[210px] sm:h-[225px] shrink-0 wood-counter-surface border-t-[3px] border-[#8D5524] px-3 sm:px-6 py-3 flex items-center justify-center"
        aria-label="Kho tấm ván 2 phần 5 mét"
        data-testid="bridge-workbench"
      >
        <div className="w-full max-w-3xl flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#FFFDF7]/92 border-2 border-[#8D5524] rounded-2xl px-5 py-3 shadow-[0_4px_0_rgba(92,58,33,0.28)]">
          {/* Interactive Supply Plank Button */}
          <div className="flex flex-col items-center gap-1.5">
            <span className="text-xs font-extrabold text-[#6B4423]">
              Kho ván đồng cỡ (còn {remaining} tấm)
            </span>
            <button
              type="button"
              onClick={onAddSupplyPlank}
              disabled={remaining <= 0}
              data-testid="supply-plank-btn"
              aria-label="Chạm lấy 1 tấm ván 2/5 m lắp lên cầu"
              className={`tactile-btn min-w-[200px] min-h-[68px] px-4 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 border-[3px] border-[#5C3A21] shadow-[0_5px_0_#5C3A21] flex items-center justify-between gap-3 cursor-pointer disabled:opacity-45 ${
                isSpotlight('supply-plank') ? 'ring-4 ring-sky-400 animate-idle-spotlight' : ''
              }`}
            >
              <div className="flex items-center gap-1">
                <span className="w-12 h-8 rounded-l-md bg-amber-200/80 border-2 border-[#78350F] flex items-center justify-center font-display font-extrabold text-xs text-[#3B2314]">
                  1/5
                </span>
                <span className="w-12 h-8 rounded-r-md bg-amber-200/80 border-2 border-[#78350F] -ml-1 flex items-center justify-center font-display font-extrabold text-xs text-[#3B2314]">
                  1/5
                </span>
              </div>
              <div className="flex flex-col items-end text-[#3B2314]">
                <span className="font-display font-extrabold text-base leading-tight">2/5 m</span>
                <span className="text-[11px] font-bold inline-flex items-center gap-0.5">
                  <ArrowUp className="w-3.5 h-3.5" /> Chạm lắp lên cầu
                </span>
              </div>
            </button>
          </div>

          {/* Live Multiplication Formula Readout (STRICTLY improper fraction, NO mixed numbers!) */}
          <div
            className="flex flex-col items-center sm:items-end gap-1 text-center sm:text-right"
            data-testid="multiply-readout"
          >
            <span className="text-xs font-bold text-[#6B4423]">Độ dài đã ghép trên cầu</span>
            <div className="flex items-center gap-2 font-display font-extrabold text-xl sm:text-2xl text-[#3B2314] tabular-nums">
              <FractionDisplay fraction={{ num: 2, den: 5 }} size="md" className="text-amber-700" />
              <span>×</span>
              <span className="px-2.5 py-0.5 rounded-xl bg-sky-100 border-2 border-sky-400 text-sky-900">
                {state.supplyPlacedCount}
              </span>
              <span>=</span>
              <span
                className={`px-3 py-0.5 rounded-xl border-2 ${
                  placedLen.num === level.gapTargetNum
                    ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                    : 'bg-amber-100 border-amber-400 text-[#3B2314]'
                }`}
              >
                {placedLen.num}/{placedLen.den} m
              </span>
            </div>
            <span className="text-xs font-semibold text-[#6B4423]">
              Chạm kho để lắp thêm · Chạm trên cầu để trả bớt
            </span>
          </div>
        </div>
      </section>
    );
  }

  // --- CASE 5: Standard Plank Workbench (Nhịp 1, 2, 4, 5, 6) ---
  const showScrapBin =
    level.kind === 'saw_same_den' ||
    level.kind === 'saw_sync_termite' ||
    level.kind === 'saw_from_whole';

  return (
    <section
      className="relative w-full h-[210px] sm:h-[225px] shrink-0 wood-counter-surface border-t-[3px] border-[#8D5524] px-3 sm:px-6 py-2.5 flex items-center justify-center"
      aria-label="Bàn gỗ chế tác thanh ván"
      data-testid="bridge-workbench"
    >
      <div className="w-full max-w-4xl h-full flex items-center justify-center gap-4">
        {/* Planks Rack */}
        <div className="flex-1 flex flex-col items-center justify-center gap-2.5">
          {state.planks.map((plank) => {
            const synced = isPlankSyncedWithGap(plank, level);
            const isSelected = state.selectedPlankId === plank.id;
            const isFlashing = subdivideFlashId === plank.id;
            const isShaking = shakeTarget === `plank-${plank.id}`;
            const isSpotlit = isSpotlight(`plank-${plank.id}`);
            const canSawNow =
              state.sawMode &&
              !plank.placedOnBridge &&
              synced &&
              plank.num > 1;

            // Width proportional to fraction of 1 meter (max 420px)
            const barPercent = Math.max(24, Math.min(100, (plank.num / plank.den) * 100));

            if (plank.placedOnBridge) {
              return (
                <div
                  key={plank.id}
                  className="w-full max-w-xl h-16 rounded-2xl border-2 border-dashed border-[#8D5524]/70 bg-[#FFFDF7]/50 flex items-center justify-center px-4 text-xs sm:text-sm font-bold text-[#6B4423]"
                  data-testid={`bench-ghost-${plank.id}`}
                >
                  Thanh gỗ {plank.num}/{plank.den} m đang lắp trên cầu — chạm vào thanh trên cầu để đưa về bàn!
                </div>
              );
            }

            return (
              <div
                key={plank.id}
                className={`w-full max-w-xl flex items-center gap-3 ${
                  isShaking ? 'animate-jug-shake' : ''
                }`}
              >
                {/* Fraction Label Badge */}
                <div
                  className={`min-w-[68px] h-16 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 shadow-sm ${
                    isSelected
                      ? 'bg-[#FFFDF7] border-[#3B2314] text-[#3B2314]'
                      : 'bg-[#FFFDF7]/85 border-[#8D5524] text-[#5C3A21]'
                  }`}
                  data-testid={`plank-label-${plank.id}`}
                >
                  {plank.isWholeUndivided ? (
                    <span className="font-display font-extrabold text-xl">1 m</span>
                  ) : (
                    <div className="flex items-center gap-1">
                      <FractionDisplay fraction={{ num: plank.num, den: plank.den }} size="sm" />
                      <span className="text-xs font-extrabold">m</span>
                    </div>
                  )}
                </div>

                {/* Interactive Plank Track */}
                <div className="flex-1 bg-[#78350F]/15 rounded-2xl p-1.5 border border-[#8D5524]/35">
                  <div
                    className={`relative h-14 rounded-xl transition-all duration-200 ${
                      isFlashing ? 'animate-tick-flash' : ''
                    } ${isSpotlit ? 'ring-4 ring-sky-400 animate-idle-spotlight' : ''}`}
                    style={{ width: `${barPercent}%` }}
                  >
                    {canSawNow ? (
                      /* Laser Saw Mode: Segments displayed with clickable right-end cut button */
                      <div
                        className="w-full h-full flex rounded-xl overflow-hidden border-[3px] border-rose-600 shadow-[0_4px_0_#9F1239]"
                        data-testid={`plank-saw-bar-${plank.id}`}
                      >
                        {Array.from({ length: plank.num }).map((_, segIdx) => {
                          const isLastSeg = segIdx === plank.num - 1;
                          const isTermite =
                            plank.termiteSegmentsInGapDen > 0 &&
                            segIdx >= plank.num - plank.termiteSegmentsInGapDen;

                          if (isLastSeg) {
                            return (
                              <button
                                key={segIdx}
                                type="button"
                                onClick={() => onSawSegment(plank.id)}
                                data-testid={`saw-cut-btn-${plank.id}`}
                                aria-label={`Cưa bỏ 1/${plank.den} m cuối thanh gỗ`}
                                className={`flex-1 min-w-[44px] h-full flex flex-col items-center justify-center cursor-pointer transition-colors relative ${
                                  isTermite
                                    ? 'bg-rose-800 hover:bg-rose-700 text-amber-100'
                                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                                }`}
                              >
                                <Scissors className="w-4 h-4 shrink-0" />
                                <span className="text-[10px] font-extrabold leading-none mt-0.5">
                                  {isTermite ? 'Mối' : 'Cắt'}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <div
                              key={segIdx}
                              className={`flex-1 h-full border-r-2 border-[#5C3A21]/60 flex items-center justify-center text-[11px] font-extrabold ${
                                isTermite
                                  ? 'bg-[#7F1D1D] text-amber-100'
                                  : 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#3B2314]'
                              }`}
                            >
                              1/{plank.den}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      /* Normal Tap-to-Move Mode */
                      <button
                        type="button"
                        onClick={() => onTapPlank(plank.id)}
                        data-testid={`bench-plank-${plank.id}`}
                        data-synced={synced ? 'true' : 'false'}
                        aria-label={
                          plank.isWholeUndivided
                            ? 'Thanh gỗ nguyên 1 mét (chưa chia vạch)'
                            : synced
                              ? `Chạm lắp thanh gỗ ${plank.num}/${plank.den} m lên cầu`
                              : `Thanh gỗ ${plank.num}/${plank.den} m đang lệch vạch chia`
                        }
                        className={`tactile-btn w-full h-full rounded-xl border-[3px] flex overflow-hidden cursor-pointer relative ${
                          synced
                            ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 border-[#5C3A21] shadow-[0_4px_0_#5C3A21]'
                            : 'bg-gradient-to-b from-amber-200 to-amber-300 border-[#78350F] shadow-[0_4px_0_#78350F]'
                        }`}
                      >
                        {plank.isWholeUndivided ? (
                          <div className="w-full h-full flex items-center justify-between px-4 text-[#3B2314] font-display font-extrabold text-sm">
                            <span>Thanh gỗ nguyên 1 m</span>
                            <span className="inline-flex items-center gap-1 text-xs bg-amber-100 border border-[#8D5524] rounded-lg px-2 py-0.5">
                              <Lock className="w-3.5 h-3.5" /> Chưa chia vạch
                            </span>
                          </div>
                        ) : (
                          <>
                            {Array.from({ length: plank.num }).map((_, segIdx) => {
                              const isTermite =
                                plank.termiteSegmentsInGapDen > 0 &&
                                segIdx >= plank.num - plank.termiteSegmentsInGapDen;
                              return (
                                <div
                                  key={segIdx}
                                  className={`flex-1 h-full flex items-center justify-center text-[11px] sm:text-xs font-extrabold border-r border-[#5C3A21]/45 last:border-r-0 ${
                                    isTermite
                                      ? 'bg-[#7F1D1D] text-amber-100'
                                      : ''
                                  }`}
                                >
                                  {isTermite ? 'Mối' : `1/${plank.den}`}
                                </div>
                              );
                            })}

                            {/* Subtle right badge: Locked vs Tap-to-Move */}
                            <span
                              className={`absolute right-1.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm ${
                                synced
                                  ? 'bg-[#FFFDF7]/95 text-emerald-800 border border-emerald-500'
                                  : 'bg-[#3B2314]/90 text-amber-200 border border-amber-400'
                              }`}
                            >
                              {synced ? (
                                <>
                                  <ArrowUp className="w-3 h-3" /> Lắp cầu
                                </>
                              ) : (
                                <>
                                  <Lock className="w-3 h-3" /> Lệch vạch
                                </>
                              )}
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Scrap Wood Bin (Visible on Saw Levels 4, 5, 6) */}
        {showScrapBin && (
          <div
            className="w-24 sm:w-28 h-[136px] rounded-2xl bg-[#5C3A21] border-[3px] border-[#2B1A12] shadow-inner p-2 flex flex-col items-center justify-between text-amber-100 shrink-0"
            data-testid="scrap-wood-bin"
            aria-label={`Thùng gỗ vụn: đã cắt ${state.scrapCount} đoạn`}
          >
            <div className="flex items-center gap-1 text-[11px] font-extrabold text-amber-200">
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Gỗ vụn</span>
            </div>

            <div className="flex-1 w-full flex flex-wrap items-end justify-center gap-1 py-1 overflow-hidden">
              {state.scrapCount === 0 ? (
                <span className="text-[11px] text-amber-200/60 font-bold text-center leading-tight">
                  Trống
                </span>
              ) : (
                Array.from({ length: Math.min(state.scrapCount, 6) }).map((_, i) => (
                  <span
                    key={i}
                    className="w-5 h-3.5 rounded bg-amber-400 border border-[#2B1A12] animate-scrap-drop"
                    style={{ transform: `rotate(${(i % 2 === 0 ? -1 : 1) * (8 + i * 5)}deg)` }}
                  />
                ))
              )}
            </div>

            <span className="text-xs font-display font-extrabold text-amber-300 tabular-nums">
              Đã cắt: {state.scrapCount}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
