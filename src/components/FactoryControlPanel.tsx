import { ArrowDown, Check, Grid, Lock, RotateCw, Sparkles } from 'lucide-react';
import { FractionDisplay } from './FractionDisplay';
import { getFactoryLevel, type SimpleFraction } from '../game/factoryLevels';
import {
  getActiveSimplifiableFraction,
  getNextValidFactoryDivisor,
  isFractionEqual,
  type FactorySpotlightTarget,
  type FactoryState,
  type SlotPart,
} from '../game/factoryLogic';

interface FactoryControlPanelProps {
  state: FactoryState;
  spotlightTarget: FactorySpotlightTarget | null;
  lockGuideTarget: FactorySpotlightTarget | null;
  shakeKey: number;
  shakingId: string | null;
  onSetActiveSlot: (slot: SlotPart) => void;
  onPickNumberTile: (val: number) => void;
  onClearSlot: (slot: SlotPart) => void;
  onApplyDivisor: (divisor: number) => void;
  onToggleBottle: (bottleIdx: number) => void;
  onSelectFractionChoice: (choice: SimpleFraction) => void;
  onFlipValve: () => void;
  onToggleJar: (jarIdx: number) => void;
  onToggleTray: (trayIdx: number) => void;
  onDivideTank: () => void;
  onToggleTier: (tierIdx: number) => void;
  onSelectWholeChoice: (val: number) => void;
}

export function FactoryControlPanel({
  state,
  spotlightTarget,
  lockGuideTarget,
  shakeKey,
  shakingId,
  onSetActiveSlot,
  onPickNumberTile,
  onClearSlot,
  onApplyDivisor,
  onToggleBottle,
  onSelectFractionChoice,
  onFlipValve,
  onToggleJar,
  onToggleTray,
  onDivideTank,
  onToggleTier,
  onSelectWholeChoice,
}: FactoryControlPanelProps) {
  const spec = getFactoryLevel(state.levelId);

  // =========================================================================
  // 1. MULTIPLY TWO FRACTIONS (Batch 1: 3/4 × 1/2 = 3/8)
  // =========================================================================
  if (spec.kind === 'mul_two_fractions') {
    const tileSpot = spotlightTarget === 'number-tile' || lockGuideTarget === 'number-tile';
    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-teal-300/90 shadow-sm px-4 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center overflow-hidden">
        {/* Left: Formula Equation with Interactive Numerator / Denominator Slots */}
        <div className="md:col-span-6 h-full rounded-xl bg-orange-50/75 border-2 border-orange-200 px-3 py-2 flex items-center justify-center gap-3">
          <div className="flex items-center gap-2.5">
            <FractionDisplay fraction={spec.leftFraction!} size="lg" className="text-orange-700" />
            <span className="font-display font-black text-2xl text-slate-700">×</span>
            <FractionDisplay fraction={spec.rightFraction!} size="lg" className="text-sky-700" />
            <span className="font-display font-black text-2xl text-slate-700">=</span>
          </div>

          <div className="flex flex-col items-center gap-1 bg-white px-3 py-2 rounded-2xl border-2 border-teal-400 shadow-xs">
            <button
              type="button"
              onClick={() => (state.slotNum !== null ? onClearSlot('num') : onSetActiveSlot('num'))}
              data-testid="factory-slot-num"
              aria-label="Ô tử số"
              className={`min-w-[54px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer transition-colors ${
                state.activeSlot === 'num'
                  ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-300 text-teal-900'
                  : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
              }`}
            >
              {state.slotNum ?? '?'}
            </button>
            <span className="w-12 h-1 rounded-full bg-slate-800" />
            <button
              type="button"
              onClick={() => (state.slotDen !== null ? onClearSlot('den') : onSetActiveSlot('den'))}
              data-testid="factory-slot-den"
              aria-label="Ô mẫu số"
              className={`min-w-[54px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer transition-colors ${
                state.activeSlot === 'den'
                  ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-300 text-teal-900'
                  : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
              }`}
            >
              {state.slotDen ?? '?'}
            </button>
          </div>
          <span className="font-display font-extrabold text-sm text-slate-600">lít</span>
        </div>

        {/* Right: Tap-to-Move Number Tiles */}
        <div className="md:col-span-6 h-full rounded-xl bg-teal-50/70 border-2 border-teal-200 px-3.5 py-2.5 flex flex-col justify-center gap-2">
          <div className="text-xs sm:text-sm font-extrabold text-slate-700">
            Chạm thẻ số điền vào{' '}
            <strong className="text-teal-700">
              {state.activeSlot === 'num' ? 'Tử số (trên)' : 'Mẫu số (dưới)'}
            </strong>{' '}
            <span className="text-slate-500 font-bold">(chạm ô để trả thẻ ra)</span>:
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            {(spec.numberTileOptions ?? []).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onPickNumberTile(n)}
                data-testid={`factory-tile-${n}`}
                className={`tactile-btn min-w-[52px] min-h-[52px] rounded-xl border-2 border-teal-400 bg-white hover:bg-teal-100 text-slate-900 font-display font-extrabold text-xl cursor-pointer shadow-xs ${
                  tileSpot ? 'animate-idle-spotlight' : ''
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. MULTIPLY FRACTION × WHOLE (Batch 2: 2/5 × 3 = 6/5)
  // =========================================================================
  if (spec.kind === 'mul_fraction_whole') {
    const req = spec.requiredBottles ?? 3;
    const allPoured = state.pouredBottles.length >= req;
    const bottleSpot = spotlightTarget === 'bottle-pour' || lockGuideTarget === 'bottle-pour';
    const choiceSpot = spotlightTarget === 'fraction-choice' || lockGuideTarget === 'fraction-choice';

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-pink-300/90 shadow-sm px-4 py-2.5 flex flex-col justify-between gap-2 overflow-hidden">
        {/* Step 1: 3 Tappable Strawberry Bottles */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-extrabold text-slate-800">
              1. Chạm đưa đủ 3 chai si-rô dâu (2/5 lít) vào bồn{' '}
              <span className="text-pink-700">({state.pouredBottles.length}/3 chai)</span>:
            </span>
            {lockGuideTarget === 'bottle-pour' && !allPoured && (
              <span className="inline-flex items-center gap-1 bg-amber-400 text-slate-950 border border-amber-700 px-2 py-0.5 rounded-lg text-[11px] font-extrabold animate-lock-arrow">
                <ArrowDown className="w-3.5 h-3.5" /> Đổ đủ 3 chai trước!
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((idx) => {
              const poured = state.pouredBottles.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onToggleBottle(idx)}
                  data-testid={`factory-bottle-btn-${idx + 1}`}
                  className={`tactile-btn min-h-[54px] rounded-xl border-2 px-3 py-1.5 flex items-center justify-between cursor-pointer transition-colors ${
                    poured
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                      : 'bg-pink-50 border-pink-400 hover:bg-pink-100 text-pink-950 shadow-xs'
                  } ${bottleSpot && !poured ? 'animate-idle-spotlight' : ''}`}
                >
                  <div className="text-left">
                    <div className="font-display font-extrabold text-sm">Chai dâu #{idx + 1}</div>
                    <div className="text-xs font-bold opacity-80">2/5 lít si-rô</div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                      poured ? 'bg-emerald-500 text-white' : 'bg-pink-500 text-white'
                    }`}
                  >
                    {poured ? '✓ Đã đổ (Trả)' : 'Đổ vào bồn'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Fraction Result Cards (Locked until 3 bottles poured) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-extrabold text-slate-800">
              2. Chọn thẻ tổng lượng si-rô dâu trong bồn (giữ nguyên dạng phân số):
            </span>
            {!allPoured && (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                <Lock className="w-3.5 h-3.5" /> Khóa · Chờ đổ đủ 3 chai
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {(spec.fractionChoiceOptions ?? []).map((opt) => {
              const selected = isFractionEqual(state.selectedFractionChoice, opt);
              const keyStr = `${opt.num}-${opt.den}`;
              const isShaking = shakingId === `frac-${keyStr}`;
              return (
                <button
                  key={`${keyStr}-${isShaking ? shakeKey : 0}`}
                  type="button"
                  onClick={() => onSelectFractionChoice(opt)}
                  data-testid={`factory-choice-${opt.num}-${opt.den}`}
                  className={`tactile-btn min-h-[56px] rounded-xl border-2 px-3 py-1 flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    !allPoured
                      ? 'bg-slate-100 border-slate-300 text-slate-400'
                      : selected
                        ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300 text-emerald-900 shadow-sm'
                        : 'bg-white border-pink-300 hover:bg-pink-50 text-slate-900'
                  } ${choiceSpot && allPoured && !selected ? 'animate-idle-spotlight' : ''} ${
                    isShaking ? 'animate-jug-shake border-rose-500' : ''
                  }`}
                >
                  <FractionDisplay fraction={opt} size="md" />
                  <span className="text-xs font-extrabold">lít</span>
                  {selected && <Check className="w-4 h-4 text-emerald-600" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. MULTIPLY & SIMPLIFY (Batch 3: 2/3 × 3/4 = 6/12 -> 1/2)
  // =========================================================================
  if (spec.kind === 'mul_and_simplify') {
    const activeSimp = getActiveSimplifiableFraction(state);
    const isReduced = activeSimp && isFractionEqual(activeSimp, spec.targetFraction);
    const tileSpot = spotlightTarget === 'number-tile' || lockGuideTarget === 'number-tile';
    const simpSpot = spotlightTarget === 'simplify-btn' || lockGuideTarget === 'simplify-btn';
    const nextDiv = getNextValidFactoryDivisor(activeSimp, spec.divisorOptions ?? []);

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-orange-300/90 shadow-sm px-4 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center overflow-hidden">
        {/* Phase 1: Multiply directly -> 6/12 */}
        <div className="md:col-span-7 h-full rounded-xl bg-orange-50/70 border-2 border-orange-200 px-3 py-2 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-orange-900 uppercase">
              Bước 1 · Ghép kết quả nhân 2/3 × 3/4
            </span>
            {activeSimp && (
              <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                ✓ Đã có 6/12
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <FractionDisplay fraction={spec.leftFraction!} size="md" className="text-orange-700" />
              <span className="font-display font-black text-xl text-slate-700">×</span>
              <FractionDisplay fraction={spec.rightFraction!} size="md" className="text-sky-700" />
              <span className="font-display font-black text-xl text-slate-700">=</span>
              <div className="flex flex-col items-center gap-1 bg-white px-2.5 py-1.5 rounded-xl border-2 border-orange-400">
                <button
                  type="button"
                  onClick={() => (state.slotNum !== null ? onClearSlot('num') : onSetActiveSlot('num'))}
                  data-testid="factory-slot-num"
                  className={`min-w-[46px] min-h-[38px] rounded-lg border-2 font-display font-extrabold text-xl cursor-pointer ${
                    state.activeSlot === 'num' && !activeSimp
                      ? 'border-orange-500 bg-orange-50 ring-2 ring-orange-300 text-orange-900'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                >
                  {state.slotNum ?? '?'}
                </button>
                <span className="w-10 h-0.5 bg-slate-800" />
                <button
                  type="button"
                  onClick={() => (state.slotDen !== null ? onClearSlot('den') : onSetActiveSlot('den'))}
                  data-testid="factory-slot-den"
                  className={`min-w-[46px] min-h-[38px] rounded-lg border-2 font-display font-extrabold text-xl cursor-pointer ${
                    state.activeSlot === 'den' && !activeSimp
                      ? 'border-orange-500 bg-orange-50 ring-2 ring-orange-300 text-orange-900'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                >
                  {state.slotDen ?? '?'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {(spec.numberTileOptions ?? []).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onPickNumberTile(n)}
                  disabled={Boolean(activeSimp)}
                  data-testid={`factory-tile-${n}`}
                  className={`tactile-btn min-w-[46px] min-h-[46px] rounded-xl border-2 border-orange-400 bg-white hover:bg-orange-100 disabled:opacity-45 text-slate-900 font-display font-extrabold text-lg cursor-pointer ${
                    tileSpot && !activeSimp ? 'animate-idle-spotlight' : ''
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Phase 2: Simplify to 1/2 */}
        <div className="md:col-span-5 h-full rounded-xl bg-teal-50/75 border-2 border-teal-200 px-3 py-2 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-extrabold text-teal-900 uppercase">
              Bước 2 · Rút gọn tối giản
            </span>
            {!activeSimp ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                <Lock className="w-3 h-3" /> Điền Bước 1 trước
              </span>
            ) : isReduced ? (
              <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                ✓ Tối giản 1/2
              </span>
            ) : null}
          </div>

          <div className="flex items-center justify-center gap-2">
            <span className="text-xs font-bold text-slate-600">Hiện tại:</span>
            <div className="px-3 py-1 rounded-xl bg-white border-2 border-teal-400 font-display font-extrabold text-xl text-teal-900">
              {activeSimp ? `${activeSimp.num}/${activeSimp.den}` : '?/?'}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(spec.divisorOptions ?? []).map((div) => {
              const isShaking = shakingId === `div-${div}`;
              const highlightThis = simpSpot && Boolean(activeSimp) && !isReduced && nextDiv === div;
              return (
                <button
                  key={`${div}-${isShaking ? shakeKey : 0}`}
                  type="button"
                  onClick={() => onApplyDivisor(div)}
                  data-testid={`factory-div-${div}`}
                  className={`tactile-btn min-h-[46px] rounded-xl border-2 font-display font-extrabold text-base cursor-pointer transition-colors ${
                    !activeSimp || isReduced
                      ? 'bg-slate-100 border-slate-300 text-slate-400'
                      : 'bg-white border-teal-500 hover:bg-teal-100 text-teal-900 shadow-xs'
                  } ${highlightThis ? 'animate-idle-spotlight' : ''} ${
                    isShaking ? 'animate-jug-shake border-rose-500 bg-rose-50' : ''
                  }`}
                >
                  ÷ {div}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. DIVIDE SAME DENOMINATOR (Batch 4: 3/4 : 1/4 -> flip -> 3 honey jars)
  // =========================================================================
  if (spec.kind === 'div_same_den') {
    const flipSpot = spotlightTarget === 'flip-valve' || lockGuideTarget === 'flip-valve';
    const jarSpot = spotlightTarget === 'jar-toggle' || lockGuideTarget === 'jar-toggle';

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-amber-300/90 shadow-sm px-4 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center overflow-hidden">
        {/* Left: Invert Valve Control */}
        <div className="md:col-span-5 h-full rounded-xl bg-amber-50/80 border-2 border-amber-200 px-3 py-2 flex flex-col justify-center items-center gap-2">
          <div className="flex items-center gap-2 font-display font-black text-xl text-slate-800">
            <FractionDisplay fraction={spec.dividendFraction!} size="md" className="text-amber-700" />
            <span>{state.valveFlipped ? '×' : ':'}</span>
            <FractionDisplay
              fraction={
                state.valveFlipped
                  ? { num: spec.divisorFraction!.den, den: spec.divisorFraction!.num }
                  : spec.divisorFraction!
              }
              size="md"
              className={state.valveFlipped ? 'text-emerald-700' : 'text-amber-700'}
            />
            {state.valveFlipped && <span className="text-emerald-700">= 12/4</span>}
          </div>

          {lockGuideTarget === 'flip-valve' && !state.valveFlipped && (
            <div className="inline-flex items-center gap-1 bg-amber-400 text-slate-950 border border-amber-700 px-2 py-0.5 rounded-lg text-[11px] font-extrabold animate-lock-arrow">
              <ArrowDown className="w-3.5 h-3.5" /> Bấm đây trước!
            </div>
          )}

          <button
            type="button"
            onClick={onFlipValve}
            disabled={state.valveFlipped}
            data-testid="factory-flip-valve-btn"
            className={`tactile-btn w-full min-h-[48px] px-3 rounded-xl border-2 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer ${
              state.valveFlipped
                ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950 shadow-sm'
            } ${flipSpot && !state.valveFlipped ? 'animate-idle-spotlight' : ''}`}
          >
            <RotateCw className="w-4 h-4" />
            <span>
              {state.valveFlipped ? '✓ Đã lật van thành × 4/1' : 'Lật van đảo ngược (↻)'}
            </span>
          </button>
        </div>

        {/* Right: 4 Honey Jar Toggle Buttons */}
        <div className="md:col-span-7 h-full rounded-xl bg-sky-50/70 border-2 border-sky-200 px-3 py-2 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-extrabold text-slate-800">
              Chạm đặt đủ số lọ mật ong (1/4 lít) lên băng chuyền{' '}
              <strong className="text-amber-700">({state.placedJars.length} lọ)</strong>:
            </span>
            {!state.valveFlipped && (
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                <Lock className="w-3 h-3" /> Lật van trước
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((idx) => {
              const placed = state.placedJars.includes(idx);
              const isShaking = shakingId === `jar-${idx}`;
              return (
                <button
                  key={`${idx}-${isShaking ? shakeKey : 0}`}
                  type="button"
                  onClick={() => onToggleJar(idx)}
                  data-testid={`factory-jar-btn-${idx + 1}`}
                  className={`tactile-btn min-h-[64px] rounded-xl border-2 px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    !state.valveFlipped
                      ? 'bg-slate-100 border-slate-300 text-slate-400'
                      : placed
                        ? 'bg-amber-100 border-amber-500 ring-2 ring-emerald-400 text-amber-950'
                        : 'bg-white border-amber-300 hover:bg-amber-50 text-slate-800'
                  } ${jarSpot && state.valveFlipped && !placed ? 'animate-idle-spotlight' : ''} ${
                    isShaking ? 'animate-jug-shake border-rose-500' : ''
                  }`}
                >
                  <span className="font-display font-extrabold text-sm">Lọ #{idx + 1}</span>
                  <span className="text-[11px] font-bold">1/4 lít</span>
                  <span className="text-[10px] font-extrabold text-emerald-700">
                    {placed ? '✓ Trên chuyền' : '+ Đặt lên'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 5. DIVIDE DIFFERENT DENOMINATORS (Batch 5: 2/3 : 3/5 -> flip -> 10/9)
  // =========================================================================
  if (spec.kind === 'div_diff_den') {
    const flipSpot = spotlightTarget === 'flip-valve' || lockGuideTarget === 'flip-valve';
    const tileSpot = spotlightTarget === 'number-tile' || lockGuideTarget === 'number-tile';

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-lime-400/90 shadow-sm px-4 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center overflow-hidden">
        {/* Left: Invert Valve */}
        <div className="md:col-span-5 h-full rounded-xl bg-lime-50/80 border-2 border-lime-300 px-3 py-2 flex flex-col justify-center items-center gap-2">
          <div className="flex items-center gap-2 font-display font-black text-xl text-slate-800">
            <FractionDisplay fraction={spec.dividendFraction!} size="md" className="text-lime-700" />
            <span>{state.valveFlipped ? '×' : ':'}</span>
            <FractionDisplay
              fraction={
                state.valveFlipped
                  ? { num: spec.divisorFraction!.den, den: spec.divisorFraction!.num }
                  : spec.divisorFraction!
              }
              size="md"
              className={state.valveFlipped ? 'text-emerald-700' : 'text-amber-700'}
            />
          </div>

          {lockGuideTarget === 'flip-valve' && !state.valveFlipped && (
            <div className="inline-flex items-center gap-1 bg-amber-400 text-slate-950 border border-amber-700 px-2 py-0.5 rounded-lg text-[11px] font-extrabold animate-lock-arrow">
              <ArrowDown className="w-3.5 h-3.5" /> Bấm đây trước!
            </div>
          )}

          <button
            type="button"
            onClick={onFlipValve}
            disabled={state.valveFlipped}
            data-testid="factory-flip-valve-btn"
            className={`tactile-btn w-full min-h-[48px] px-3 rounded-xl border-2 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer ${
              state.valveFlipped
                ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950 shadow-sm'
            } ${flipSpot && !state.valveFlipped ? 'animate-idle-spotlight' : ''}`}
          >
            <RotateCw className="w-4 h-4" />
            <span>
              {state.valveFlipped ? '✓ Đã lật thành 2/3 × 5/3' : 'Lật van đảo ngược (↻)'}
            </span>
          </button>
        </div>

        {/* Right: Numerator / Denominator Slots + Number Tiles */}
        <div className="md:col-span-7 h-full rounded-xl bg-teal-50/70 border-2 border-teal-200 px-3 py-2 flex items-center justify-between gap-3">
          <div className="flex flex-col items-center gap-1 shrink-0 bg-white px-3 py-1.5 rounded-2xl border-2 border-teal-400">
            <span className="text-[10px] font-extrabold uppercase text-teal-800">Kết quả</span>
            <button
              type="button"
              onClick={() => (state.slotNum !== null ? onClearSlot('num') : onSetActiveSlot('num'))}
              data-testid="factory-slot-num"
              className={`min-w-[50px] min-h-[42px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer ${
                state.activeSlot === 'num' && state.valveFlipped
                  ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-300 text-teal-900'
                  : 'border-slate-300 bg-white text-slate-800'
              }`}
            >
              {state.slotNum ?? '?'}
            </button>
            <span className="w-11 h-1 rounded-full bg-slate-800" />
            <button
              type="button"
              onClick={() => (state.slotDen !== null ? onClearSlot('den') : onSetActiveSlot('den'))}
              data-testid="factory-slot-den"
              className={`min-w-[50px] min-h-[42px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer ${
                state.activeSlot === 'den' && state.valveFlipped
                  ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-300 text-teal-900'
                  : 'border-slate-300 bg-white text-slate-800'
              }`}
            >
              {state.slotDen ?? '?'}
            </button>
          </div>

          <div className="flex-1 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-extrabold text-slate-700">
                Chọn thẻ điền vào{' '}
                <strong className="text-teal-700">
                  {state.activeSlot === 'num' ? 'Tử số' : 'Mẫu số'}
                </strong>
                :
              </span>
              {!state.valveFlipped && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                  <Lock className="w-3 h-3" /> Lật van trước
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {(spec.numberTileOptions ?? []).map((n) => {
                const isShaking = shakingId === `tile-${n}`;
                return (
                  <button
                    key={`${n}-${isShaking ? shakeKey : 0}`}
                    type="button"
                    onClick={() => onPickNumberTile(n)}
                    data-testid={`factory-tile-${n}`}
                    className={`tactile-btn min-w-[48px] min-h-[48px] rounded-xl border-2 font-display font-extrabold text-xl cursor-pointer ${
                      !state.valveFlipped
                        ? 'bg-slate-100 border-slate-300 text-slate-400'
                        : 'bg-white border-teal-400 hover:bg-teal-100 text-slate-900 shadow-xs'
                    } ${tileSpot && state.valveFlipped ? 'animate-idle-spotlight' : ''} ${
                      isShaking ? 'animate-jug-shake border-rose-500' : ''
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. DIVIDE FRACTION BY WHOLE + SIMPLIFY (Batch 6: 4/5 : 2 -> 4/10 -> 2/5)
  // =========================================================================
  if (spec.kind === 'div_fraction_whole') {
    const activeSimp = getActiveSimplifiableFraction(state);
    const isReduced = activeSimp && isFractionEqual(activeSimp, spec.targetFraction);
    const flipSpot = spotlightTarget === 'flip-valve' || lockGuideTarget === 'flip-valve';
    const tileSpot = spotlightTarget === 'number-tile' || lockGuideTarget === 'number-tile';
    const simpSpot = spotlightTarget === 'simplify-btn' || lockGuideTarget === 'simplify-btn';
    const nextDiv = getNextValidFactoryDivisor(activeSimp, spec.divisorOptions ?? []);

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-emerald-300/90 shadow-sm px-3.5 py-2 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center overflow-hidden">
        {/* Step A: Convert 2 -> 2/1 & Flip Valve */}
        <div className="md:col-span-4 h-full rounded-xl bg-emerald-50/75 border-2 border-emerald-200 px-2.5 py-2 flex flex-col justify-center items-center gap-1.5">
          <div className="flex items-center gap-1.5 font-display font-black text-lg text-slate-800">
            <FractionDisplay fraction={spec.dividendFraction!} size="sm" className="text-emerald-700" />
            <span>{state.valveFlipped ? '×' : ':'}</span>
            {state.valveFlipped ? (
              <FractionDisplay fraction={{ num: 1, den: 2 }} size="sm" className="text-teal-700" />
            ) : (
              <span className="text-xl text-amber-700">2</span>
            )}
          </div>
          {lockGuideTarget === 'flip-valve' && !state.valveFlipped && (
            <div className="inline-flex items-center gap-1 bg-amber-400 text-slate-950 border border-amber-700 px-2 py-0.5 rounded-lg text-[10.5px] font-extrabold animate-lock-arrow">
              <ArrowDown className="w-3 h-3" /> Bấm đây trước!
            </div>
          )}
          <button
            type="button"
            onClick={onFlipValve}
            disabled={state.valveFlipped}
            data-testid="factory-flip-valve-btn"
            className={`tactile-btn w-full min-h-[46px] px-2.5 rounded-xl border-2 font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer text-center ${
              state.valveFlipped
                ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950 shadow-sm'
            } ${flipSpot && !state.valveFlipped ? 'animate-idle-spotlight' : ''}`}
          >
            <RotateCw className="w-4 h-4 shrink-0" />
            <span>
              {state.valveFlipped ? '✓ Đã đổi: 4/5 × 1/2' : 'Đổi 2 thành 2/1 & Lật van (↻)'}
            </span>
          </button>
        </div>

        {/* Step B: Fill 4/10 */}
        <div className="md:col-span-4 h-full rounded-xl bg-sky-50/70 border-2 border-sky-200 px-2.5 py-2 flex flex-col justify-between gap-1">
          <span className="text-[11px] font-extrabold text-sky-900 uppercase">
            2. Điền kết quả 4/5 × 1/2
          </span>
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col items-center gap-0.5 bg-white px-2 py-1 rounded-xl border-2 border-sky-400 shrink-0">
              <button
                type="button"
                onClick={() => (state.slotNum !== null ? onClearSlot('num') : onSetActiveSlot('num'))}
                data-testid="factory-slot-num"
                className={`min-w-[40px] min-h-[34px] rounded-lg border-2 font-display font-extrabold text-lg cursor-pointer ${
                  state.activeSlot === 'num' && state.valveFlipped && !activeSimp
                    ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-300'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {state.slotNum ?? '?'}
              </button>
              <span className="w-8 h-0.5 bg-slate-800" />
              <button
                type="button"
                onClick={() => (state.slotDen !== null ? onClearSlot('den') : onSetActiveSlot('den'))}
                data-testid="factory-slot-den"
                className={`min-w-[40px] min-h-[34px] rounded-lg border-2 font-display font-extrabold text-lg cursor-pointer ${
                  state.activeSlot === 'den' && state.valveFlipped && !activeSimp
                    ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-300'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {state.slotDen ?? '?'}
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {(spec.numberTileOptions ?? []).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onPickNumberTile(n)}
                  disabled={Boolean(activeSimp)}
                  data-testid={`factory-tile-${n}`}
                  className={`tactile-btn min-w-[44px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-base cursor-pointer ${
                    !state.valveFlipped || activeSimp
                      ? 'bg-slate-100 border-slate-300 text-slate-400'
                      : 'bg-white border-sky-400 hover:bg-sky-100 text-slate-900'
                  } ${tileSpot && state.valveFlipped && !activeSimp ? 'animate-idle-spotlight' : ''}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Step C: Simplify ÷ 2 -> 2/5 */}
        <div className="md:col-span-4 h-full rounded-xl bg-teal-50/75 border-2 border-teal-200 px-2.5 py-2 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-extrabold text-teal-900 uppercase">
              3. Rút gọn tối giản
            </span>
            {isReduced && (
              <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                ✓ 2/5 L
              </span>
            )}
          </div>
          <div className="text-center font-display font-extrabold text-lg text-teal-900 bg-white rounded-lg border border-teal-300 py-0.5">
            {activeSimp ? `${activeSimp.num}/${activeSimp.den} lít` : 'Chờ điền 4/10'}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(spec.divisorOptions ?? []).map((div) => {
              const isShaking = shakingId === `div-${div}`;
              const highlightThis = simpSpot && Boolean(activeSimp) && !isReduced && nextDiv === div;
              return (
                <button
                  key={`${div}-${isShaking ? shakeKey : 0}`}
                  type="button"
                  onClick={() => onApplyDivisor(div)}
                  data-testid={`factory-div-${div}`}
                  className={`tactile-btn min-h-[44px] rounded-xl border-2 font-display font-extrabold text-base cursor-pointer ${
                    !activeSimp || isReduced
                      ? 'bg-slate-100 border-slate-300 text-slate-400'
                      : 'bg-white border-teal-500 hover:bg-teal-100 text-teal-900'
                  } ${highlightThis ? 'animate-idle-spotlight' : ''} ${
                    isShaking ? 'animate-jug-shake border-rose-500 bg-rose-50' : ''
                  }`}
                >
                  ÷ {div}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 7. FRACTION OF A NUMBER — ORANGE TRAYS (Batch 7: 2/3 of 12 = 8 oranges)
  // =========================================================================
  if (spec.kind === 'fraction_of_number_trays') {
    const traySpot = spotlightTarget === 'tray-toggle' || lockGuideTarget === 'tray-toggle';
    const wholeSpot = spotlightTarget === 'whole-choice' || lockGuideTarget === 'whole-choice';
    const hasTrays = state.selectedTrays.length > 0;

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-amber-300/90 shadow-sm px-4 py-2.5 flex flex-col justify-between gap-2 overflow-hidden">
        {/* Step 1: 3 Orange Tray Toggle Buttons */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-extrabold text-slate-800">
              1. Chạm chọn đúng <strong className="text-orange-700">2 khay</strong> trong 3 khay cam (mỗi khay 4 quả):
            </span>
            <span className="text-xs font-extrabold text-orange-800 bg-orange-100 px-2.5 py-0.5 rounded-lg">
              Đang chọn: {state.selectedTrays.length} khay ({state.selectedTrays.length * 4} quả)
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((idx) => {
              const selected = state.selectedTrays.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onToggleTray(idx)}
                  data-testid={`factory-tray-btn-${idx + 1}`}
                  className={`tactile-btn min-h-[54px] rounded-xl border-2 px-3 py-1.5 flex items-center justify-between cursor-pointer transition-colors ${
                    selected
                      ? 'bg-orange-100 border-orange-500 ring-2 ring-emerald-400 text-orange-950'
                      : 'bg-white border-amber-300 hover:bg-amber-50 text-slate-800'
                  } ${traySpot && !selected ? 'animate-idle-spotlight' : ''}`}
                >
                  <div className="text-left">
                    <div className="font-display font-extrabold text-sm">Khay cam #{idx + 1}</div>
                    <div className="text-xs font-bold text-orange-700">4 quả cam tươi</div>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-lg text-xs font-extrabold ${
                      selected ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {selected ? '✓ Đã chọn' : 'Chọn khay'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Confirm Number Card (8 oranges) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-extrabold text-slate-800">
              2. Chọn thẻ xác nhận tổng số quả cam cần lấy (12 × 2/3):
            </span>
            {!hasTrays && (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                <Lock className="w-3.5 h-3.5" /> Chọn khay cam trước
              </span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {(spec.wholeChoiceOptions ?? []).map((val) => {
              const selected = state.selectedWholeChoice === val;
              const isShaking = shakingId === `whole-${val}`;
              return (
                <button
                  key={`${val}-${isShaking ? shakeKey : 0}`}
                  type="button"
                  onClick={() => onSelectWholeChoice(val)}
                  data-testid={`factory-whole-${val}`}
                  className={`tactile-btn min-h-[50px] rounded-xl border-2 font-display font-extrabold text-lg cursor-pointer transition-colors ${
                    !hasTrays
                      ? 'bg-slate-100 border-slate-300 text-slate-400'
                      : selected
                        ? 'bg-emerald-500 border-emerald-700 text-white shadow-sm'
                        : 'bg-white border-orange-300 hover:bg-orange-50 text-slate-900'
                  } ${wholeSpot && hasTrays && !selected ? 'animate-idle-spotlight' : ''} ${
                    isShaking ? 'animate-jug-shake border-rose-500' : ''
                  }`}
                >
                  {val} quả
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 8. FRACTION OF A NUMBER — MILK TANK (Batch 8: 3/5 of 20L = 12L)
  // =========================================================================
  if (spec.kind === 'fraction_of_number_tank') {
    const divSpot = spotlightTarget === 'divide-tank' || lockGuideTarget === 'divide-tank';
    const tierSpot = spotlightTarget === 'tier-toggle' || lockGuideTarget === 'tier-toggle';
    const wholeSpot = spotlightTarget === 'whole-choice' || lockGuideTarget === 'whole-choice';
    const hasTiers = state.selectedTiers.length > 0;

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-sky-300/90 shadow-sm px-4 py-2 flex flex-col justify-between gap-1.5 overflow-hidden">
        {/* Top row: Divide Tank Button + 5 Tier Buttons */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={onDivideTank}
            disabled={state.tankDivided}
            data-testid="factory-divide-tank-btn"
            className={`tactile-btn min-h-[44px] px-3.5 rounded-xl border-2 font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer ${
              state.tankDivided
                ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950 shadow-sm'
            } ${divSpot && !state.tankDivided ? 'animate-idle-spotlight' : ''}`}
          >
            <Grid className="w-4 h-4" />
            <span>
              {state.tankDivided
                ? '✓ Đã chia bồn làm 5 phần (4 lít/phần)'
                : 'Chia bồn làm 5 phần bằng nhau'}
            </span>
          </button>

          {lockGuideTarget === 'divide-tank' && !state.tankDivided && (
            <span className="inline-flex items-center gap-1 bg-amber-400 text-slate-950 border border-amber-700 px-2 py-0.5 rounded-lg text-[11px] font-extrabold animate-lock-arrow">
              <ArrowDown className="w-3.5 h-3.5" /> Bấm chia bồn trước!
            </span>
          )}

          <span className="text-xs font-extrabold text-sky-800 bg-sky-100 px-2.5 py-1 rounded-lg">
            Đang chọn: {state.selectedTiers.length}/5 tầng ({state.selectedTiers.length * 4} lít)
          </span>
        </div>

        {/* Middle: 5 Selectable Milk Tiers */}
        <div className="grid grid-cols-5 gap-2">
          {[0, 1, 2, 3, 4].map((idx) => {
            const selected = state.selectedTiers.includes(idx);
            const isShaking = shakingId === `tier-${idx}`;
            return (
              <button
                key={`${idx}-${isShaking ? shakeKey : 0}`}
                type="button"
                onClick={() => onToggleTier(idx)}
                data-testid={`factory-tier-btn-${idx + 1}`}
                className={`tactile-btn min-h-[48px] rounded-xl border-2 px-2 py-1 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                  !state.tankDivided
                    ? 'bg-slate-100 border-slate-300 text-slate-400'
                    : selected
                      ? 'bg-sky-500 border-sky-700 text-white shadow-sm'
                      : 'bg-white border-sky-300 hover:bg-sky-50 text-slate-800'
                } ${tierSpot && state.tankDivided && !selected ? 'animate-idle-spotlight' : ''} ${
                  isShaking ? 'animate-jug-shake border-rose-500' : ''
                }`}
              >
                <span className="font-display font-extrabold text-xs sm:text-sm">Tầng {idx + 1}</span>
                <span className="text-[11px] font-bold">
                  {state.tankDivided ? '4 lít' : 'Chưa chia'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom: Confirm Liters Card */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-slate-700 shrink-0">Chọn số lít chiết ra:</span>
          <div className="flex-1 grid grid-cols-5 gap-2">
            {(spec.wholeChoiceOptions ?? []).map((val) => {
              const selected = state.selectedWholeChoice === val;
              const isShaking = shakingId === `whole-${val}`;
              return (
                <button
                  key={`${val}-${isShaking ? shakeKey : 0}`}
                  type="button"
                  onClick={() => onSelectWholeChoice(val)}
                  data-testid={`factory-whole-${val}`}
                  className={`tactile-btn min-h-[44px] rounded-xl border-2 font-display font-extrabold text-base cursor-pointer transition-colors ${
                    !hasTiers
                      ? 'bg-slate-100 border-slate-300 text-slate-400'
                      : selected
                        ? 'bg-emerald-500 border-emerald-700 text-white shadow-sm'
                        : 'bg-white border-sky-300 hover:bg-sky-50 text-slate-900'
                  } ${wholeSpot && hasTiers && !selected ? 'animate-idle-spotlight' : ''} ${
                    isShaking ? 'animate-jug-shake border-rose-500' : ''
                  }`}
                >
                  {val} lít
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 9. FINALE TWO-STEP (Batch 9: Step 1 = 2/5 of 15L -> 6L; Step 2 = 6 : 3/4 -> 8)
  // STRICTLY SHOWS ONLY ONE TASK PER STEP
  // =========================================================================
  if (state.finaleStep === 1) {
    const divSpot = spotlightTarget === 'divide-tank' || lockGuideTarget === 'divide-tank';
    const tierSpot = spotlightTarget === 'tier-toggle' || lockGuideTarget === 'tier-toggle';
    return (
      <div
        className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-amber-400 shadow-sm px-4 py-2.5 flex flex-col justify-between gap-2 overflow-hidden"
        data-testid="factory-finale-step1"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-display font-extrabold text-xs">
              BƯỚC 1 / 2 · TRÍCH 2/5 BỒN 15 LÍT
            </span>
            <button
              type="button"
              onClick={onDivideTank}
              disabled={state.tankDivided}
              data-testid="factory-divide-tank-btn"
              className={`tactile-btn min-h-[44px] px-3.5 rounded-xl border-2 font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer ${
                state.tankDivided
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                  : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950 shadow-sm'
              } ${divSpot && !state.tankDivided ? 'animate-idle-spotlight' : ''}`}
            >
              <Grid className="w-4 h-4" />
              <span>
                {state.tankDivided
                  ? '✓ Đã chia 5 phần (3 lít/phần)'
                  : 'Chia bồn làm 5 phần bằng nhau'}
              </span>
            </button>
          </div>
          <span className="text-xs font-extrabold text-amber-900 bg-amber-100 px-2.5 py-1 rounded-lg">
            Đã chọn: {state.selectedTiers.length}/5 phần ({state.selectedTiers.length * 3} lít)
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2.5">
          {[0, 1, 2, 3, 4].map((idx) => {
            const selected = state.selectedTiers.includes(idx);
            const isShaking = shakingId === `tier-${idx}`;
            return (
              <button
                key={`${idx}-${isShaking ? shakeKey : 0}`}
                type="button"
                onClick={() => onToggleTier(idx)}
                data-testid={`factory-tier-btn-${idx + 1}`}
                className={`tactile-btn min-h-[60px] rounded-xl border-2 px-2 py-1.5 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                  !state.tankDivided
                    ? 'bg-slate-100 border-slate-300 text-slate-400'
                    : selected
                      ? 'bg-amber-500 border-amber-700 text-white shadow-sm'
                      : 'bg-white border-amber-300 hover:bg-amber-50 text-slate-900'
                } ${tierSpot && state.tankDivided && !selected ? 'animate-idle-spotlight' : ''} ${
                  isShaking ? 'animate-jug-shake border-rose-500' : ''
                }`}
              >
                <span className="font-display font-extrabold text-sm">Phần {idx + 1}</span>
                <span className="text-xs font-bold">
                  {state.tankDivided ? '3 lít' : 'Chưa chia'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="text-xs font-bold text-slate-600 flex items-center justify-between">
          <span>Chọn đúng 2 phần (tổng 6 lít) rồi bấm nút "Chuyển 6 lít sang máy đóng chai" bên dưới nhé!</span>
          {state.selectedTiers.length === 2 && (
            <span className="inline-flex items-center gap-1 text-emerald-700 font-extrabold">
              <Sparkles className="w-4 h-4" /> Đủ 6 lít rồi!
            </span>
          )}
        </div>
      </div>
    );
  }

  // Batch 9 Step 2: 6 : 3/4 -> flip -> 6 × 4/3 = 24/3 -> 8 bottles
  const flipSpot = spotlightTarget === 'flip-valve' || lockGuideTarget === 'flip-valve';
  const wholeSpot = spotlightTarget === 'whole-choice' || lockGuideTarget === 'whole-choice';

  return (
    <div
      className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-emerald-400 shadow-sm px-4 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center overflow-hidden"
      data-testid="factory-finale-step2"
    >
      {/* Left: Invert Valve 6 : 3/4 -> 6 × 4/3 */}
      <div className="md:col-span-5 h-full rounded-xl bg-amber-50/80 border-2 border-amber-300 px-3 py-2 flex flex-col justify-center items-center gap-2">
        <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white font-display font-extrabold text-[11px]">
          BƯỚC 2 / 2 · RÓT 6 LÍT VÀO CHAI 3/4 LÍT
        </span>
        <div className="flex items-center gap-2 font-display font-black text-xl text-slate-900">
          <span className="text-2xl text-amber-700">6</span>
          <span>{state.valveFlipped ? '×' : ':'}</span>
          <FractionDisplay
            fraction={state.valveFlipped ? { num: 4, den: 3 } : { num: 3, den: 4 }}
            size="md"
            className={state.valveFlipped ? 'text-emerald-700' : 'text-amber-700'}
          />
          {state.valveFlipped && <span className="text-emerald-700">= 24/3</span>}
        </div>
        <button
          type="button"
          onClick={onFlipValve}
          disabled={state.valveFlipped}
          data-testid="factory-flip-valve-btn"
          className={`tactile-btn w-full min-h-[46px] px-3 rounded-xl border-2 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer ${
            state.valveFlipped
              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
              : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950 shadow-sm'
          } ${flipSpot && !state.valveFlipped ? 'animate-idle-spotlight' : ''}`}
        >
          <RotateCw className="w-4 h-4" />
          <span>{state.valveFlipped ? '✓ Đã lật thành 6 × 4/3' : 'Lật van đảo ngược (↻)'}</span>
        </button>
      </div>

      {/* Right: Choose 8 bottles */}
      <div className="md:col-span-7 h-full rounded-xl bg-emerald-50/70 border-2 border-emerald-200 px-3.5 py-2.5 flex flex-col justify-center gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs sm:text-sm font-extrabold text-slate-800">
            Chọn số chai nước chanh (3/4 lít) đóng được từ 6 lít:
          </span>
          {!state.valveFlipped && (
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
              <Lock className="w-3 h-3" /> Lật van trước
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {(spec.wholeChoiceOptions ?? []).map((val) => {
            const selected = state.selectedWholeChoice === val;
            const isShaking = shakingId === `whole-${val}`;
            return (
              <button
                key={`${val}-${isShaking ? shakeKey : 0}`}
                type="button"
                onClick={() => onSelectWholeChoice(val)}
                data-testid={`factory-whole-${val}`}
                className={`tactile-btn min-h-[54px] rounded-xl border-2 font-display font-extrabold text-lg cursor-pointer transition-colors ${
                  !state.valveFlipped
                    ? 'bg-slate-100 border-slate-300 text-slate-400'
                    : selected
                      ? 'bg-emerald-500 border-emerald-700 text-white shadow-sm'
                      : 'bg-white border-emerald-400 hover:bg-emerald-50 text-slate-900'
                } ${wholeSpot && state.valveFlipped && !selected ? 'animate-idle-spotlight' : ''} ${
                  isShaking ? 'animate-jug-shake border-rose-500' : ''
                }`}
              >
                {val} chai
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
