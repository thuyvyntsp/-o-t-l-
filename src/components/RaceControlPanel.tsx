import { ArrowDown, ArrowRight, Check, Lock, RotateCw, Ruler, Sparkles } from 'lucide-react';
import { FractionDisplay } from './FractionDisplay';
import { getRaceLevel } from '../game/raceLevels';
import {
  getNextValidDivisor,
  type CarId,
  type CompareGate,
  type CompareSign,
  type LaneId,
  type RaceSpotlightTarget,
  type RaceState,
  type SlotPart,
} from '../game/raceLogic';

interface RaceControlPanelProps {
  state: RaceState;
  spotlightTarget: RaceSpotlightTarget | null;
  lockGuideTarget: string | null;
  shakeKey: number;
  shakingId: string | null;
  onApplyDivisor: (divisor: number) => void;
  onSetInspectionSlot: (slot: SlotPart) => void;
  onPickInspectionNumber: (val: number) => void;
  onClearInspectionSlot: (slot: SlotPart) => void;
  onSelectCompareSign: (sign: CompareSign) => void;
  onSyncLaneA: () => void;
  onSelectLane: (lane: LaneId) => void;
  onChooseGate: (gate: CompareGate) => void;
  onFlipReciprocal: () => void;
  onSetReciprocalSlot: (slot: SlotPart) => void;
  onPickReciprocalNumber: (val: number) => void;
  onClearReciprocalSlot: (slot: SlotPart) => void;
  onSyncSortEighths: () => void;
  onToggleSortCar: (carId: CarId) => void;
  onRemovePodiumSlot: (slotIdx: 0 | 1 | 2) => void;
}

function FuelBarVisual({
  num,
  den,
  accentClass = 'from-sky-400 to-cyan-500',
  subTicksPerCell = 0,
}: {
  num: number;
  den: number;
  accentClass?: string;
  subTicksPerCell?: number;
}) {
  return (
    <div
      className="relative w-full h-11 sm:h-12 rounded-xl border-2 border-slate-700 bg-slate-100 overflow-hidden flex shadow-inner"
      role="img"
      aria-label={`Thanh nhiên liệu ${num} phần ${den}`}
    >
      {Array.from({ length: den }).map((_, i) => {
        const filled = i < num;
        return (
          <div
            key={i}
            className={`relative flex-1 h-full border-r-2 last:border-r-0 border-slate-700/80 transition-colors duration-300 flex items-center justify-center ${
              filled ? `bg-gradient-to-b ${accentClass}` : 'bg-white'
            }`}
          >
            {/* Optional subtle original sub-ticks (Lap 3 merged bar 8/12 -> 2/3) */}
            {subTicksPerCell > 1 && (
              <div className="absolute inset-0 flex pointer-events-none">
                {Array.from({ length: subTicksPerCell }).map((__, subIdx) => (
                  <div
                    key={subIdx}
                    className="flex-1 h-full border-r last:border-r-0 border-dashed border-slate-900/20"
                  />
                ))}
              </div>
            )}
            <span
              className={`relative z-10 text-xs font-extrabold tabular-nums ${
                filled ? 'text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.5)]' : 'text-slate-400'
              }`}
            >
              {i + 1}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function RaceControlPanel({
  state,
  spotlightTarget,
  lockGuideTarget,
  shakeKey,
  shakingId,
  onApplyDivisor,
  onSetInspectionSlot,
  onPickInspectionNumber,
  onClearInspectionSlot,
  onSelectCompareSign,
  onSyncLaneA,
  onSelectLane,
  onChooseGate,
  onFlipReciprocal,
  onSetReciprocalSlot,
  onPickReciprocalNumber,
  onClearReciprocalSlot,
  onSyncSortEighths,
  onToggleSortCar,
  onRemovePodiumSlot,
}: RaceControlPanelProps) {
  const spec = getRaceLevel(state.levelId);

  // =========================================================================
  // 1. SIMPLIFY BAR (Laps 1, 2 & Lap 9 Step 1)
  // =========================================================================
  if (spec.kind === 'simplify_bar' || (spec.kind === 'finale_two_step' && state.finaleStep === 1)) {
    const startFrac = spec.startFraction!;
    const targetFrac = spec.targetFraction!;
    const isDone =
      state.currentFraction.num === targetFrac.num && state.currentFraction.den === targetFrac.den;
    const nextValidDiv = getNextValidDivisor(state);

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-amber-300/90 shadow-sm px-4 py-3 flex flex-col justify-between gap-2 overflow-hidden">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <span className="text-xs font-extrabold uppercase tracking-wide text-amber-800 bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-300">
              {spec.kind === 'finale_two_step' ? 'Bước 1 · Tinh gọn động cơ' : 'Bình Nhiên Liệu Tỉ Lệ'}
            </span>
            <div className="flex items-center gap-2 text-slate-700 font-bold text-sm">
              <span className="text-slate-500">Ban đầu:</span>
              <FractionDisplay fraction={startFrac} size="sm" className="text-slate-700" />
              <ArrowRight className="w-4 h-4 text-amber-600" />
              <span className="text-slate-500">Hiện tại:</span>
              <span
                className={`px-2.5 py-0.5 rounded-xl border-2 ${
                  isDone
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                    : 'bg-sky-50 border-sky-400 text-sky-900'
                }`}
                data-testid="simplify-current-fraction"
              >
                <FractionDisplay fraction={state.currentFraction} size="md" />
              </span>
            </div>
          </div>

          {isDone && (
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-300 px-3 py-1 rounded-xl">
              <Check className="w-4 h-4" />
              Đã tối giản gọn nhất!
            </span>
          )}
        </div>

        {/* Visual Fuel Bar (total filled width remains mathematically identical while cells merge!) */}
        <div className="flex flex-col gap-1">
          <FuelBarVisual
            num={state.currentFraction.num}
            den={state.currentFraction.den}
            accentClass={isDone ? 'from-emerald-400 to-emerald-600' : 'from-amber-400 to-orange-500'}
          />
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-0.5">
            <span>
              Đang có {state.currentFraction.num} ô đầy / {state.currentFraction.den} ô bằng nhau
            </span>
            <span>Độ dài phần màu luôn giữ nguyên!</span>
          </div>
        </div>

        {/* Divisor Buttons */}
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <span className="text-xs sm:text-sm font-extrabold text-slate-700">
            Chọn số chia chung cho cả tử và mẫu:
          </span>
          {(spec.divisorOptions ?? []).map((div) => {
            const isSpotlight = spotlightTarget === 'divisor-valid' && nextValidDiv === div;
            const isShaking = shakingId === `div-${div}`;
            return (
              <button
                key={`${div}-${isShaking ? shakeKey : 0}`}
                type="button"
                onClick={() => onApplyDivisor(div)}
                data-testid={`divisor-btn-${div}`}
                className={`tactile-btn min-w-[82px] min-h-[46px] px-4 rounded-xl border-2 font-display font-extrabold text-lg cursor-pointer ${
                  isDone
                    ? 'bg-slate-100 text-slate-400 border-slate-300'
                    : 'bg-sky-50 text-sky-900 border-sky-400 hover:bg-sky-100 shadow-sm'
                } ${isSpotlight ? 'animate-idle-spotlight' : ''} ${isShaking ? 'animate-jug-shake border-rose-500 bg-rose-50 text-rose-700' : ''}`}
              >
                ÷ {div}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. INSPECTION BOARD (Lap 3 — Reverse 8/12 -> 2/3)
  // =========================================================================
  if (spec.kind === 'inspection_board') {
    const orig = spec.originalFraction!;
    const target = spec.targetFraction!;
    const subTicks = Math.round(orig.den / target.den);
    const isTilesSpotlight =
      spotlightTarget === 'inspection-tiles' || lockGuideTarget === 'inspection-tiles';

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-sky-300/90 shadow-sm px-4 py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center overflow-hidden">
        {/* Left: Already-merged 8/12 -> 2/3 visual bar */}
        <div className="md:col-span-6 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wide text-sky-800 bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-300">
              Thanh nhiên liệu đã gộp
            </span>
            <span className="text-xs font-extrabold text-slate-600">
              Từ {orig.num}/{orig.den} gộp thành {target.den} phần lớn
            </span>
          </div>
          <FuelBarVisual
            num={target.num}
            den={target.den}
            accentClass="from-emerald-400 to-teal-500"
            subTicksPerCell={subTicks}
          />
          <p className="text-xs font-bold text-slate-600">
            Mỗi phần lớn gồm {subTicks} ô nhỏ (vạch nét đứt). Đếm số phần lớn màu xanh và tổng số phần lớn nhé!
          </p>
        </div>

        {/* Right: Bảng Kiểm Định + Number Tiles */}
        <div className="md:col-span-6 flex items-center justify-between gap-3 bg-sky-50/70 rounded-xl border-2 border-sky-200 px-3 py-2">
          {/* Fraction Slots */}
          <div className="flex flex-col items-center gap-1 shrink-0">
            <span className="text-[11px] font-extrabold uppercase text-sky-800">Bảng Kiểm Định</span>
            <button
              type="button"
              onClick={() =>
                state.inspectionNum !== null
                  ? onClearInspectionSlot('num')
                  : onSetInspectionSlot('num')
              }
              data-testid="inspection-slot-num"
              title="Chạm để chọn hoặc xóa Tử số"
              className={`min-w-[56px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer transition-colors ${
                state.activeInspectionSlot === 'num'
                  ? 'border-sky-600 bg-white ring-2 ring-sky-300 text-sky-900'
                  : 'border-slate-400 bg-white text-slate-800'
              }`}
            >
              {state.inspectionNum ?? '?'}
            </button>
            <span className="w-12 h-1 rounded-full bg-slate-800" />
            <button
              type="button"
              onClick={() =>
                state.inspectionDen !== null
                  ? onClearInspectionSlot('den')
                  : onSetInspectionSlot('den')
              }
              data-testid="inspection-slot-den"
              title="Chạm để chọn hoặc xóa Mẫu số"
              className={`min-w-[56px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer transition-colors ${
                state.activeInspectionSlot === 'den'
                  ? 'border-sky-600 bg-white ring-2 ring-sky-300 text-sky-900'
                  : 'border-slate-400 bg-white text-slate-800'
              }`}
            >
              {state.inspectionDen ?? '?'}
            </button>
          </div>

          {/* Number Tiles */}
          <div className="flex-1 flex flex-col gap-1.5">
            <span className="text-xs font-extrabold text-slate-700">
              Chạm thẻ số điền vào{' '}
              <strong className="text-sky-700">
                {state.activeInspectionSlot === 'num' ? 'Tử số (ô trên)' : 'Mẫu số (ô dưới)'}
              </strong>
              :
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(spec.numberTileOptions ?? []).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onPickInspectionNumber(n)}
                  data-testid={`inspection-tile-${n}`}
                  className={`tactile-btn min-h-[44px] rounded-xl border-2 border-amber-400 bg-amber-50 hover:bg-amber-100 text-slate-900 font-display font-extrabold text-xl cursor-pointer shadow-xs ${
                    isTilesSpotlight ? 'animate-idle-spotlight' : ''
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. COMPARE SAME DENOMINATOR (Lap 4: 5/7 vs 3/7)
  // =========================================================================
  if (spec.kind === 'compare_same_den') {
    const laneA = spec.laneA!;
    const laneB = spec.laneB!;
    const signSpotlight = spotlightTarget === 'compare-sign' || lockGuideTarget === 'compare-sign';
    const laneSpotlight = spotlightTarget === 'lane-pick' || lockGuideTarget === 'lane-pick';

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-sky-300/90 shadow-sm px-4 py-2.5 flex flex-col justify-between gap-2 overflow-hidden">
        {/* Step A: Pick comparison sign */}
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <span className="text-xs font-extrabold uppercase text-sky-800 bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-300">
            1. Chọn dấu so sánh
          </span>
          <div className="flex items-center gap-2.5">
            <FractionDisplay fraction={laneA.fraction} size="md" className="text-sky-700" />
            <div className="flex items-center gap-1.5">
              {(['>', '<', '='] as CompareSign[]).map((sign) => {
                const active = state.selectedSign === sign;
                return (
                  <button
                    key={sign}
                    type="button"
                    onClick={() => onSelectCompareSign(sign)}
                    data-testid={`compare-sign-${sign === '>' ? 'gt' : sign === '<' ? 'lt' : 'eq'}`}
                    className={`tactile-btn min-w-[46px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer ${
                      active
                        ? 'bg-emerald-500 text-white border-emerald-700 shadow-sm'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-sky-50'
                    } ${signSpotlight && !active ? 'animate-idle-spotlight' : ''}`}
                  >
                    {sign}
                  </button>
                );
              })}
            </div>
            <FractionDisplay fraction={laneB.fraction} size="md" className="text-orange-600" />
          </div>
        </div>

        {/* Step B: Pick the stronger lane */}
        <div className="grid grid-cols-2 gap-3">
          {([
            { id: 'A' as LaneId, data: laneA, grad: 'from-sky-400 to-blue-600', ring: 'border-sky-500 bg-sky-50' },
            { id: 'B' as LaneId, data: laneB, grad: 'from-orange-400 to-amber-600', ring: 'border-orange-500 bg-orange-50' },
          ]).map((item) => {
            const selected = state.selectedLane === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectLane(item.id)}
                data-testid={`lane-card-${item.id}`}
                className={`tactile-btn min-h-[76px] rounded-xl border-2 p-2.5 text-left flex flex-col gap-1.5 cursor-pointer transition-colors ${
                  selected
                    ? `${item.ring} ring-2 ring-emerald-400 shadow-sm`
                    : 'border-slate-300 bg-white hover:bg-slate-50'
                } ${laneSpotlight && !selected ? 'animate-idle-spotlight' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-extrabold text-sm text-slate-800">
                    {item.data.label} · {item.data.fraction.num}/{item.data.fraction.den}
                  </span>
                  <span
                    className={`text-xs font-extrabold px-2 py-0.5 rounded-lg ${
                      selected ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {selected ? '✓ Đã chọn làn' : 'Chạm để chọn'}
                  </span>
                </div>
                <FuelBarVisual
                  num={item.data.fraction.num}
                  den={item.data.fraction.den}
                  accentClass={item.grad}
                />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. COMPARE TO 1 SEQUENTIAL (Lap 5: 1 card per turn -> 3 gates)
  // =========================================================================
  if (spec.kind === 'compare_one_seq') {
    const cards = spec.compareOneCards ?? [];
    const activeCard = cards[state.compareOneIndex] ?? null;
    const allDone = activeCard === null;
    const gateSpotlight = spotlightTarget === 'gate-pick' || lockGuideTarget === 'gate-pick';

    // Visual bar scaled so 2 wholes = 100% width, with "Mốc 1" right at 50%
    const barFillPct = activeCard
      ? Math.min(100, (activeCard.fraction.num / activeCard.fraction.den / 2) * 100)
      : 0;

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-sky-300/90 shadow-sm px-4 py-3 flex flex-col justify-between gap-2 overflow-hidden">
        {/* Top: Single active card OR All-3-open banner */}
        {allDone ? (
          <div className="flex items-center justify-center gap-3 py-3 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-emerald-900">
            <Sparkles className="w-6 h-6 text-emerald-600" />
            <span className="font-display font-extrabold text-base sm:text-lg">
              Tuyệt vời! Cả 3 thẻ (4/5, 6/6, 7/4) đã mở xong 3 cổng — Bấm Ga Xuất Phát ngay thôi!
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-4 bg-sky-50/75 rounded-xl border-2 border-sky-200 px-3.5 py-2">
            <div className="flex flex-col items-center justify-center min-w-[74px] py-1 px-2.5 rounded-xl bg-white border-2 border-sky-400 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-sky-700">
                Thẻ {state.compareOneIndex + 1}/{cards.length}
              </span>
              <FractionDisplay
                fraction={activeCard.fraction}
                size="lg"
                className="text-slate-900"
              />
            </div>

            {/* Visual comparison bar against Reference Mark "1" */}
            <div className="flex-1 flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-600">
                <span>0</span>
                <span className="text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                  Vạch 1 (1 đơn vị)
                </span>
                <span>2</span>
              </div>
              <div className="relative w-full h-9 rounded-xl border-2 border-slate-700 bg-white overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-cyan-500 transition-all duration-300"
                  style={{ width: `${barFillPct}%` }}
                />
                {/* Crisp Mốc 1 vertical marker at 50% */}
                <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-1 bg-amber-500 shadow-xs" />
              </div>
              <span className="text-xs font-bold text-slate-600">
                So sánh tử số ({activeCard.fraction.num}) với mẫu số ({activeCard.fraction.den}) rồi chạm vào cổng đúng bên dưới!
              </span>
            </div>
          </div>
        )}

        {/* Bottom: 3 Gate Buttons */}
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { key: '<1' as CompareGate, title: 'Bé hơn 1', sub: 'Tử < Mẫu', symbol: '< 1' },
              { key: '=1' as CompareGate, title: 'Bằng 1', sub: 'Tử = Mẫu', symbol: '= 1' },
              { key: '>1' as CompareGate, title: 'Lớn hơn 1', sub: 'Tử > Mẫu', symbol: '> 1' },
            ]
          ).map((gate) => {
            const opened = state.openedGates.includes(gate.key);
            const isShaking = shakingId === `gate-${gate.key}`;
            return (
              <button
                key={`${gate.key}-${isShaking ? shakeKey : 0}`}
                type="button"
                disabled={allDone}
                onClick={() => onChooseGate(gate.key)}
                data-testid={`gate-btn-${gate.key === '<1' ? 'lt1' : gate.key === '=1' ? 'eq1' : 'gt1'}`}
                className={`tactile-btn min-h-[54px] rounded-xl border-2 px-3 py-1.5 flex items-center justify-between cursor-pointer transition-colors ${
                  opened
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                    : 'bg-white border-sky-400 hover:bg-sky-50 text-slate-900 shadow-xs'
                } ${gateSpotlight && !opened && !allDone ? 'animate-idle-spotlight' : ''} ${
                  isShaking ? 'animate-jug-shake border-rose-500 bg-rose-50' : ''
                }`}
              >
                <div className="flex flex-col text-left">
                  <span className="font-display font-extrabold text-sm sm:text-base leading-tight">
                    {gate.title}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">{gate.sub}</span>
                </div>
                <span
                  className={`px-2 py-1 rounded-lg font-display font-extrabold text-sm ${
                    opened ? 'bg-emerald-500 text-white' : 'bg-sky-100 text-sky-900'
                  }`}
                >
                  {opened ? '✓' : gate.symbol}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 5. COMPARE DIFFERENT DENOMINATORS (Lap 6: 2/3 vs 5/6 with Lock Guide)
  // =========================================================================
  if (spec.kind === 'compare_diff_den') {
    const laneA = spec.laneA!;
    const laneB = spec.laneB!;
    const mult = spec.syncMultiplier ?? 2;
    const displayLaneANum = state.laneASynced ? laneA.fraction.num * mult : laneA.fraction.num;
    const displayLaneADen = state.laneASynced ? laneA.fraction.den * mult : laneA.fraction.den;
    const showSyncGuide = spotlightTarget === 'lane-sync' || lockGuideTarget === 'lane-sync';
    const laneSpotlight = spotlightTarget === 'lane-pick' || lockGuideTarget === 'lane-pick';

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-sky-300/90 shadow-sm px-4 py-2.5 flex flex-col justify-between gap-2 overflow-hidden">
        {/* Lane A with Sync Button */}
        <div className="flex items-center gap-3">
          <button
            key={`laneA-${shakingId === 'lane-A' ? shakeKey : 0}`}
            type="button"
            onClick={() => onSelectLane('A')}
            data-testid="lane-card-A"
            className={`tactile-btn flex-1 min-h-[64px] rounded-xl border-2 px-3 py-1.5 text-left flex flex-col gap-1 cursor-pointer ${
              !state.laneASynced
                ? 'border-slate-300 bg-slate-50/90 text-slate-500'
                : state.selectedLane === 'A'
                  ? 'border-sky-500 bg-sky-50 ring-2 ring-emerald-400'
                  : 'border-sky-300 bg-white hover:bg-sky-50'
            } ${laneSpotlight && state.laneASynced && state.selectedLane !== 'A' ? 'animate-idle-spotlight' : ''} ${
              shakingId === 'lane-A' ? 'animate-jug-shake border-rose-400' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-display font-extrabold text-sm text-slate-800">
                {laneA.label}: {laneA.fraction.num}/{laneA.fraction.den}
                {state.laneASynced && (
                  <span className="ml-2 text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md text-xs">
                    = {displayLaneANum}/{displayLaneADen}
                  </span>
                )}
              </span>
              {!state.laneASynced ? (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                  <Lock className="w-3.5 h-3.5" /> Khóa · Khác vạch
                </span>
              ) : (
                <span
                  className={`text-xs font-extrabold px-2 py-0.5 rounded-md ${
                    state.selectedLane === 'A' ? 'bg-emerald-500 text-white' : 'bg-sky-100 text-sky-900'
                  }`}
                >
                  {state.selectedLane === 'A' ? '✓ Đã chọn' : 'Chạm chọn làn'}
                </span>
              )}
            </div>
            <FuelBarVisual
              num={displayLaneANum}
              den={displayLaneADen}
              accentClass="from-sky-400 to-blue-600"
            />
          </button>

          {/* Sync Button with Lock Guide Arrow (in-flow so never clipped) */}
          <div className="shrink-0 flex flex-col items-center gap-1">
            {lockGuideTarget === 'lane-sync' && !state.laneASynced && (
              <div className="pointer-events-none flex items-center gap-1 bg-amber-400 text-slate-950 border border-amber-700 px-2 py-0.5 rounded-lg text-[11px] font-extrabold whitespace-nowrap shadow animate-lock-arrow">
                <ArrowDown className="w-3.5 h-3.5" /> Bấm đây trước!
              </div>
            )}
            <button
              type="button"
              onClick={onSyncLaneA}
              disabled={state.laneASynced}
              data-testid="sync-lane-a-btn"
              className={`tactile-btn min-h-[60px] px-3.5 rounded-xl border-2 font-display font-extrabold text-xs sm:text-sm flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                state.laneASynced
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                  : 'bg-amber-400 border-amber-600 text-slate-950 hover:bg-amber-300 shadow-sm'
              } ${showSyncGuide && !state.laneASynced ? 'animate-idle-spotlight' : ''}`}
            >
              <Ruler className="w-4 h-4" />
              <span>{state.laneASynced ? '✓ Đã đồng bộ /6' : 'Đồng bộ vạch'}</span>
              {!state.laneASynced && <span className="text-[11px] opacity-90">(×2 → /6)</span>}
            </button>
          </div>
        </div>

        {/* Lane B */}
        <button
          key={`laneB-${shakingId === 'lane-B' ? shakeKey : 0}`}
          type="button"
          onClick={() => onSelectLane('B')}
          data-testid="lane-card-B"
          className={`tactile-btn w-full min-h-[64px] rounded-xl border-2 px-3 py-1.5 text-left flex flex-col gap-1 cursor-pointer ${
            !state.laneASynced
              ? 'border-slate-300 bg-slate-50/90 text-slate-500'
              : state.selectedLane === 'B'
                ? 'border-orange-500 bg-orange-50 ring-2 ring-emerald-400'
                : 'border-orange-300 bg-white hover:bg-orange-50'
          } ${laneSpotlight && state.laneASynced && state.selectedLane !== 'B' ? 'animate-idle-spotlight' : ''} ${
            shakingId === 'lane-B' ? 'animate-jug-shake border-rose-400' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-display font-extrabold text-sm text-slate-800">
              {laneB.label}: {laneB.fraction.num}/{laneB.fraction.den}
            </span>
            {!state.laneASynced ? (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                <Lock className="w-3.5 h-3.5" /> Khóa · Đồng bộ Làn A trước
              </span>
            ) : (
              <span
                className={`text-xs font-extrabold px-2 py-0.5 rounded-md ${
                  state.selectedLane === 'B' ? 'bg-emerald-500 text-white' : 'bg-orange-100 text-orange-900'
                }`}
              >
                {state.selectedLane === 'B' ? '✓ Đã chọn' : 'Chạm chọn làn'}
              </span>
            )}
          </div>
          <FuelBarVisual
            num={laneB.fraction.num}
            den={laneB.fraction.den}
            accentClass="from-orange-400 to-amber-600"
          />
        </button>
      </div>
    );
  }

  // =========================================================================
  // 6. RECIPROCAL GATE (Lap 7 & Lap 9 Step 2)
  // =========================================================================
  if (
    spec.kind === 'reciprocal_gate' ||
    (spec.kind === 'finale_two_step' && state.finaleStep === 2)
  ) {
    const lock = spec.lockFraction!;
    const flipSpotlight = spotlightTarget === 'flip-card' || lockGuideTarget === 'flip-card';

    return (
      <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-amber-300/90 shadow-sm px-4 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center overflow-hidden">
        {/* Left: Lock Card + Flip Button */}
        <div className="md:col-span-5 flex items-center justify-center gap-3 bg-amber-50/75 rounded-xl border-2 border-amber-200 px-3 py-2.5 h-full">
          <div
            className={`flex flex-col items-center justify-center w-20 h-24 rounded-2xl border-2 shadow-sm transition-transform duration-300 ${
              state.cardFlipped
                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 scale-105'
                : 'bg-white border-amber-400 text-slate-900'
            }`}
            data-testid="reciprocal-source-card"
          >
            <span className="text-[10px] font-extrabold uppercase text-amber-800 mb-0.5">
              {state.cardFlipped ? 'Đã lật!' : 'Thẻ khóa'}
            </span>
            <FractionDisplay
              fraction={state.cardFlipped ? { num: lock.den, den: lock.num } : lock}
              size="lg"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-extrabold text-slate-700">
              {spec.kind === 'finale_two_step'
                ? 'Bước 2 · Cổng Đích Đảo Ngược'
                : 'Đổi chỗ Tử số & Mẫu số'}
            </span>
            <button
              type="button"
              onClick={onFlipReciprocal}
              data-testid="flip-reciprocal-btn"
              className={`tactile-btn min-h-[46px] px-3.5 rounded-xl border-2 font-display font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                state.cardFlipped
                  ? 'bg-emerald-500 text-white border-emerald-700'
                  : 'bg-amber-400 text-slate-950 border-amber-600 hover:bg-amber-300 shadow-sm'
              } ${flipSpotlight ? 'animate-idle-spotlight' : ''}`}
            >
              <RotateCw className="w-4 h-4" />
              <span>{state.cardFlipped ? 'Lật lại (↻)' : 'Xoay lật thẻ (↻)'}</span>
            </button>
          </div>
        </div>

        {/* Right: Gate Key Slots + Manual Number Tiles */}
        <div className="md:col-span-7 flex items-center justify-between gap-3 bg-sky-50/70 rounded-xl border-2 border-sky-200 px-3 py-2 h-full">
          <div className="flex flex-col items-center gap-1 shrink-0">
            <span className="text-[11px] font-extrabold uppercase text-sky-800">Ổ Khóa Cổng</span>
            <button
              type="button"
              onClick={() =>
                state.reciprocalNum !== null
                  ? onClearReciprocalSlot('num')
                  : onSetReciprocalSlot('num')
              }
              data-testid="reciprocal-slot-num"
              className={`min-w-[54px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer ${
                state.activeReciprocalSlot === 'num'
                  ? 'border-sky-600 bg-white ring-2 ring-sky-300 text-sky-900'
                  : 'border-slate-400 bg-white text-slate-800'
              }`}
            >
              {state.reciprocalNum ?? '?'}
            </button>
            <span className="w-12 h-1 rounded-full bg-slate-800" />
            <button
              type="button"
              onClick={() =>
                state.reciprocalDen !== null
                  ? onClearReciprocalSlot('den')
                  : onSetReciprocalSlot('den')
              }
              data-testid="reciprocal-slot-den"
              className={`min-w-[54px] min-h-[44px] rounded-xl border-2 font-display font-extrabold text-2xl cursor-pointer ${
                state.activeReciprocalSlot === 'den'
                  ? 'border-sky-600 bg-white ring-2 ring-sky-300 text-sky-900'
                  : 'border-slate-400 bg-white text-slate-800'
              }`}
            >
              {state.reciprocalDen ?? '?'}
            </button>
          </div>

          <div className="flex-1 flex flex-col gap-1.5">
            <span className="text-xs font-extrabold text-slate-700">
              Hoặc tự chạm thẻ số điền vào{' '}
              <strong className="text-sky-700">
                {state.activeReciprocalSlot === 'num' ? 'Tử số' : 'Mẫu số'}
              </strong>
              :
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {(spec.reciprocalTileOptions ?? []).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onPickReciprocalNumber(n)}
                  data-testid={`reciprocal-tile-${n}`}
                  className="tactile-btn min-w-[46px] min-h-[46px] rounded-xl border-2 border-sky-400 bg-white hover:bg-sky-100 text-slate-900 font-display font-extrabold text-xl cursor-pointer shadow-xs"
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 7. SORT 3 CARS SMALLEST TO LARGEST (Lap 8: 1/2, 3/4, 5/8)
  // =========================================================================
  const sortCars = spec.sortCars ?? [];
  const carById = new Map(sortCars.map((c) => [c.id, c]));
  const syncSpotlight = spotlightTarget === 'sync-eighths';
  const carSpotlight = spotlightTarget === 'podium-car' || lockGuideTarget === 'podium-car';

  return (
    <div className="w-full h-full rounded-2xl bg-[#FFFDF9] border-2 border-sky-300/90 shadow-sm px-3.5 py-2 flex flex-col justify-between gap-2 overflow-hidden">
      {/* Top row: Sync /8 button + instruction */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-extrabold text-slate-700">
          Chạm vào từng xe để xếp lên 3 ô xuất phát theo thứ tự{' '}
          <strong className="text-sky-700">từ bé đến lớn</strong>:
        </span>
        <button
          type="button"
          onClick={onSyncSortEighths}
          disabled={state.carsSyncedToEighths}
          data-testid="sync-eighths-btn"
          className={`tactile-btn min-h-[44px] px-3.5 rounded-xl border-2 font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer ${
            state.carsSyncedToEighths
              ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
              : 'bg-amber-400 border-amber-600 text-slate-950 hover:bg-amber-300 shadow-xs'
          } ${syncSpotlight ? 'animate-idle-spotlight' : ''}`}
        >
          <Ruler className="w-4 h-4" />
          <span>
            {state.carsSyncedToEighths ? '✓ Đã đồng bộ vạch (/8)' : 'Đồng bộ vạch (/8)'}
          </span>
        </button>
      </div>

      {/* Middle: 3 Garage Car Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        {sortCars.map((car) => {
          const placedIdx = state.podiumSlots.indexOf(car.id);
          const isPlaced = placedIdx !== -1;
          const displayNum = state.carsSyncedToEighths ? car.syncedEighthsNum : car.fraction.num;
          const displayDen = state.carsSyncedToEighths ? 8 : car.fraction.den;
          return (
            <button
              key={car.id}
              type="button"
              onClick={() => onToggleSortCar(car.id)}
              data-testid={`sort-car-${car.id}`}
              className={`tactile-btn min-h-[62px] rounded-xl border-2 px-2.5 py-1.5 flex flex-col gap-1 text-left cursor-pointer transition-colors ${
                isPlaced
                  ? 'border-emerald-400 bg-emerald-50/70 opacity-75'
                  : 'border-slate-300 bg-white hover:bg-sky-50 shadow-xs'
              } ${carSpotlight && !isPlaced ? 'animate-idle-spotlight' : ''}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                  <span
                    className="inline-block w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: car.color }}
                  />
                  {car.fraction.num}/{car.fraction.den}
                  {state.carsSyncedToEighths && (
                    <span className="text-[11px] text-emerald-700 font-extrabold">
                      (= {car.syncedEighthsNum}/8)
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-extrabold text-slate-500">
                  {isPlaced ? `Ô ${placedIdx + 1}` : 'Chọn'}
                </span>
              </div>
              <div className="w-full h-5 rounded-md border border-slate-700 bg-slate-100 overflow-hidden flex">
                {Array.from({ length: displayDen }).map((_, i) => (
                  <div
                    key={i}
                    className="flex-1 h-full border-r last:border-r-0 border-slate-700/70"
                    style={{
                      backgroundColor: i < displayNum ? car.color : '#FFFFFF',
                    }}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom: 3 Starting Podium Slots (Tap-to-Return) */}
      <div className="grid grid-cols-3 gap-2.5">
        {([0, 1, 2] as const).map((slotIdx) => {
          const carId = state.podiumSlots[slotIdx];
          const car = carId ? carById.get(carId) : null;
          const slotLabel =
            slotIdx === 0 ? 'Ô 1 · Bé nhất' : slotIdx === 1 ? 'Ô 2 · Ở giữa' : 'Ô 3 · Lớn nhất';
          return (
            <button
              key={slotIdx}
              type="button"
              onClick={() => onRemovePodiumSlot(slotIdx)}
              data-testid={`podium-slot-${slotIdx + 1}`}
              disabled={!car}
              className={`min-h-[44px] rounded-xl border-2 px-2.5 py-1 flex items-center justify-between text-xs font-extrabold transition-colors ${
                car
                  ? 'border-sky-500 bg-sky-50 text-slate-900 cursor-pointer hover:bg-rose-50 hover:border-rose-300'
                  : 'border-dashed border-slate-300 bg-slate-50 text-slate-400 cursor-default'
              }`}
            >
              <span>{slotLabel}</span>
              {car ? (
                <span className="px-2 py-0.5 rounded-md text-white font-display text-sm" style={{ backgroundColor: car.color }}>
                  {car.fraction.num}/{car.fraction.den} ✕
                </span>
              ) : (
                <span>Trống</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
