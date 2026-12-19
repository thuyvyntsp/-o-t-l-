import { Factory, Volume2, VolumeX, Layers } from 'lucide-react';
import { getFactoryLevel } from '../game/factoryLevels';
import { getActiveSimplifiableFraction, type FactoryState } from '../game/factoryLogic';

export type FactoryMachinePhase = 'idle' | 'running' | 'warning';

interface FactoryLineSceneProps {
  state: FactoryState;
  machinePhase: FactoryMachinePhase;
  message: string;
  isErrorTone: boolean;
  isSpeaking: boolean;
  onToggleSpeak: () => void;
}

function GlassBottleSvg({
  x,
  y,
  liquidColor,
  label,
  filled = true,
  dimmed = false,
  scale = 1,
}: {
  x: number;
  y: number;
  liquidColor: string;
  label?: string;
  filled?: boolean;
  dimmed?: boolean;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} opacity={dimmed ? 0.35 : 1}>
      {/* Cap */}
      <rect x="13" y="0" width="18" height="7" rx="2.5" fill="#0F172A" />
      {/* Neck */}
      <rect x="15" y="7" width="14" height="10" fill="#E0F2FE" stroke="#0F172A" strokeWidth="1.8" />
      {/* Body */}
      <rect
        x="4"
        y="17"
        width="36"
        height="48"
        rx="8"
        fill="#F8FAFC"
        stroke="#0F172A"
        strokeWidth="2"
      />
      {/* Liquid fill */}
      {filled && (
        <rect
          x="7"
          y="27"
          width="30"
          height="35"
          rx="5"
          fill={liquidColor}
        />
      )}
      {/* Specular gloss */}
      <rect x="10" y="21" width="4" height="36" rx="2" fill="#FFFFFF" opacity="0.55" />
      {/* Label */}
      {label && (
        <>
          <rect
            x="6"
            y="36"
            width="32"
            height="17"
            rx="4"
            fill="#FFFFFF"
            stroke="#0F172A"
            strokeWidth="1.2"
          />
          <text
            x="22"
            y="48"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="#0F172A"
            fontFamily="Baloo 2, Nunito, sans-serif"
          >
            {label}
          </text>
        </>
      )}
    </g>
  );
}

function InvertValveSvg({
  x,
  y,
  flipped,
  beforeText,
  afterText,
}: {
  x: number;
  y: number;
  flipped: boolean;
  beforeText: string;
  afterText: string;
}) {
  const ringColor = flipped ? '#10B981' : '#F59E0B';
  const bgFill = flipped ? '#ECFDF5' : '#FFFBEB';
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="factory-invert-valve-svg">
      {/* Valve wheel top & bottom nubs */}
      <rect x="44" y="1" width="36" height="8" rx="4" fill={ringColor} stroke="#0F172A" strokeWidth="1.8" />
      <rect x="44" y="95" width="36" height="8" rx="4" fill={ringColor} stroke="#0F172A" strokeWidth="1.8" />
      {/* Outer valve housing */}
      <rect x="0" y="7" width="124" height="90" rx="24" fill={bgFill} stroke={ringColor} strokeWidth="4.5" />
      {/* Inner dial face */}
      <rect x="7" y="14" width="110" height="76" rx="18" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
      <text
        x="62"
        y="33"
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill={flipped ? '#047857' : '#B45309'}
        fontFamily="Baloo 2, Nunito, sans-serif"
      >
        {flipped ? 'ĐÃ LẬT VAN ✓' : 'VAN ĐẢO NGƯỢC'}
      </text>
      <text
        x="62"
        y="59"
        textAnchor="middle"
        fontSize="19"
        fontWeight="900"
        fill="#0F172A"
        fontFamily="Baloo 2, Nunito, sans-serif"
      >
        {flipped ? afterText : beforeText}
      </text>
      <text
        x="62"
        y="78"
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill={flipped ? '#059669' : '#64748B'}
        fontFamily="Baloo 2, Nunito, sans-serif"
      >
        {flipped ? 'Nhân đảo ngược' : 'Chưa lật (↻)'}
      </text>
    </g>
  );
}

export function FactoryLineScene({
  state,
  machinePhase,
  message,
  isErrorTone,
  isSpeaking,
  onToggleSpeak,
}: FactoryLineSceneProps) {
  const spec = getFactoryLevel(state.levelId);
  const isWarning = machinePhase === 'warning';
  const isRunning = machinePhase === 'running';

  const activeSimp = getActiveSimplifiableFraction(state);
  const displaySlotText =
    activeSimp
      ? `${activeSimp.num}/${activeSimp.den}`
      : state.slotNum !== null || state.slotDen !== null
        ? `${state.slotNum ?? '?'}/${state.slotDen ?? '?'}`
        : '?/?';

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-teal-300/90 shadow-md bg-[#ECFEFF] flex flex-col">
      {/* Foreman Speech Banner (with Batch X/9 Badge cleanly beside Vietnamese Speaker button) */}
      <div className="relative z-10 flex items-center gap-2.5 px-3 py-1.5 bg-white/95 border-b border-teal-200/90 shrink-0">
        <div
          className={`flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl shrink-0 border-2 ${
            isErrorTone
              ? 'bg-amber-100 border-amber-400 text-amber-800'
              : 'bg-teal-100 border-teal-400 text-teal-800'
          }`}
          aria-hidden="true"
        >
          <Factory className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-teal-700">
              Quản đốc Xưởng Pha Chế
            </span>
            {spec.kind === 'finale_two_step' && (
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                Bước {state.finaleStep} / 2
              </span>
            )}
          </div>
          <p
            className={`text-xs sm:text-sm font-bold leading-snug line-clamp-2 ${
              isErrorTone ? 'text-amber-900' : 'text-slate-800'
            }`}
            data-testid="factory-foreman-speech"
          >
            {message}
          </p>
        </div>

        {/* Batch indicator cleanly placed here so SVG artwork is 100% unobstructed */}
        <div
          data-testid="factory-batch-badge"
          className="hidden sm:flex items-center gap-1.5 bg-slate-900 text-amber-300 border border-slate-700 px-2.5 h-9 rounded-xl text-xs font-display font-extrabold shrink-0 tabular-nums"
        >
          <Layers className="w-3.5 h-3.5 text-amber-300" />
          <span>Mẻ {spec.id}/9</span>
        </div>

        <button
          type="button"
          onClick={onToggleSpeak}
          aria-label={isSpeaking ? 'Dừng đọc hướng dẫn' : 'Nghe đọc hướng dẫn tiếng Việt'}
          title={isSpeaking ? 'Dừng đọc' : 'Đọc tiếng Việt'}
          data-testid="factory-speak-btn"
          className={`tactile-btn min-w-[44px] min-h-[40px] px-2.5 rounded-xl border-2 flex items-center justify-center gap-1.5 font-extrabold text-xs shrink-0 cursor-pointer ${
            isSpeaking
              ? 'bg-teal-600 text-white border-teal-800 shadow-sm'
              : 'bg-teal-50 text-teal-900 border-teal-300 hover:bg-teal-100'
          }`}
        >
          {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span className="hidden sm:inline">{isSpeaking ? 'Dừng' : 'Nghe'}</span>
        </button>
      </div>

      {/* Sunlit Fruit Juice Factory Conveyor SVG — preserveAspectRatio="xMidYMid meet" prevents ANY bottom clipping */}
      <div
        className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden bg-[linear-gradient(180deg,#E0F2FE_0%,#F0FDFA_74%,#CBD5E1_74%,#94A3B8_100%)]"
        data-testid="factory-scene-container"
      >
        <svg
          viewBox="0 0 1120 220"
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block"
          role="img"
          aria-label={`Dây chuyền Xưởng Pha Chế ${spec.drinkName}`}
          data-testid="factory-scene-svg"
        >
          <defs>
            <linearGradient id="factoryWallGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#F0FDFA" />
            </linearGradient>
            <linearGradient id="beltGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
            <pattern id="factoryTile" width="56" height="44" patternUnits="userSpaceOnUse">
              <rect width="56" height="44" fill="none" stroke="#BAE6FD" strokeWidth="1" opacity="0.45" />
            </pattern>
            <pattern id="beltChevron" width="24" height="14" patternUnits="userSpaceOnUse">
              <path d="M0 14 L12 0 L24 14" fill="none" stroke="#94A3B8" strokeWidth="2" opacity="0.45" />
            </pattern>
          </defs>

          {/* Clean Sunlit Factory Wall + Subtle Tile Grid */}
          <rect x="0" y="0" width="1120" height="172" fill="url(#factoryWallGrad)" />
          <rect x="0" y="0" width="1120" height="172" fill="url(#factoryTile)" />

          {/* Compact Factory Ceiling Rail + Status Beacon Lamp */}
          <rect x="0" y="0" width="1120" height="18" fill="#0F766E" />
          <rect x="0" y="18" width="1120" height="4" fill="#14B8A6" />

          {/* Status Beacon Lamp (Yellow warning on mistake, Emerald glow on running) */}
          <g transform="translate(1038, 22)" data-testid="factory-status-lamp">
            <rect x="14" y="0" width="12" height="8" rx="2" fill="#334155" />
            <circle
              cx="20"
              cy="18"
              r="11"
              fill={isWarning ? '#FACC15' : isRunning ? '#10B981' : '#94A3B8'}
              stroke="#0F172A"
              strokeWidth="2"
            />
            {(isWarning || isRunning) && (
              <circle
                cx="20"
                cy="18"
                r="17"
                fill={isWarning ? '#FDE047' : '#34D399'}
                opacity="0.35"
              />
            )}
          </g>

          {/* Factory Floor & Main Conveyor Belt Deck */}
          <rect x="0" y="172" width="1120" height="48" fill="#CBD5E1" />
          <rect x="28" y="178" width="1064" height="24" rx="12" fill="url(#beltGrad)" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="44" y="183" width="1032" height="14" rx="7" fill="url(#beltChevron)" />
          {[90, 230, 370, 510, 650, 790, 930, 1030].map((cx) => (
            <circle key={cx} cx={cx} cy="190" r="6" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.8" />
          ))}

          {/* ================================================================= */}
          {/* BATCH 1 & BATCH 3: MULTIPLY TWO FRACTIONS (AREA TANK + GAUGE)     */}
          {/* ================================================================= */}
          {(spec.kind === 'mul_two_fractions' || spec.kind === 'mul_and_simplify') && (
            <>
              {/* Left Mixing Glass Tank with Visual Area Grid */}
              <g transform="translate(62, 34)" data-testid="factory-mul-grid-tank">
                <rect x="0" y="0" width="276" height="136" rx="14" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
                <rect x="14" y="8" width="248" height="22" rx="6" fill="#0F172A" />
                <text x="138" y="23" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#FEF08A" fontFamily="Baloo 2, Nunito, sans-serif">
                  Bồn trộn {spec.drinkName} ({spec.leftFraction!.num}/{spec.leftFraction!.den} × {spec.rightFraction!.num}/{spec.rightFraction!.den})
                </text>

                {/* Grid representing leftFraction columns × rightFraction rows */}
                {(() => {
                  const cols = spec.leftFraction!.den;
                  const rows = spec.rightFraction!.den;
                  const fillCols = spec.leftFraction!.num;
                  const fillRows = spec.rightFraction!.num;
                  const gx = 18;
                  const gy = 38;
                  const gw = 240;
                  const gh = 86;
                  const cw = gw / cols;
                  const rh = gh / rows;
                  const cells = [];
                  for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                      const inLeft = c < fillCols;
                      const inRight = r < fillRows;
                      const both = inLeft && inRight;
                      cells.push(
                        <rect
                          key={`${r}-${c}`}
                          x={gx + c * cw}
                          y={gy + r * rh}
                          width={cw}
                          height={rh}
                          fill={both ? spec.liquidColor : inLeft ? spec.liquidAccent : '#F8FAFC'}
                          stroke="#334155"
                          strokeWidth="1.5"
                        />
                      );
                    }
                  }
                  return (
                    <g>
                      {cells}
                      <rect x={gx} y={gy} width={gw} height={gh} fill="none" stroke="#0F172A" strokeWidth="2.2" rx="4" />
                    </g>
                  );
                })()}
              </g>

              {/* Connecting Juice Pipe */}
              <path d="M338 102 L438 102" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
              <path d="M338 102 L438 102" stroke={spec.liquidColor} strokeWidth="8" strokeLinecap="round" />

              {/* Center Digital Formula Gauge */}
              <g transform="translate(442, 46)" data-testid="factory-formula-gauge">
                <rect x="0" y="0" width="320" height="114" rx="16" fill="#0F172A" stroke="#14B8A6" strokeWidth="3" />
                <text x="160" y="26" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#5EEAD4" fontFamily="Baloo 2, Nunito, sans-serif">
                  ĐỒNG HỒ CÔNG THỨC TỈ LỆ
                </text>
                <text x="160" y="64" textAnchor="middle" fontSize="24" fontWeight="900" fill="#FFFFFF" fontFamily="Baloo 2, Nunito, sans-serif">
                  {spec.leftFraction!.num}/{spec.leftFraction!.den} × {spec.rightFraction!.num}/{spec.rightFraction!.den} = {displaySlotText}
                </text>
                <text x="160" y="94" textAnchor="middle" fontSize="13" fontWeight="800" fill="#FDE047" fontFamily="Baloo 2, Nunito, sans-serif">
                  {spec.kind === 'mul_and_simplify' && activeSimp
                    ? activeSimp.num === spec.targetFraction!.num && activeSimp.den === spec.targetFraction!.den
                      ? '✓ Đã tối giản 1/2 lít!'
                      : `Đang là ${activeSimp.num}/${activeSimp.den} · Hãy rút gọn về tối giản!`
                    : 'Nhân tử với tử · Mẫu với mẫu'}
                </text>
              </g>

              {/* Right Pipe -> Ready Bottling Output */}
              <path d="M762 102 L862 102" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
              <path d="M762 102 L862 102" stroke={spec.liquidColor} strokeWidth="8" strokeLinecap="round" />

              <g transform="translate(876, 112)">
                <GlassBottleSvg x={0} y={0} liquidColor={spec.liquidColor} label={displaySlotText} filled={isRunning || displaySlotText !== '?/?'} />
                <GlassBottleSvg x={62} y={0} liquidColor={spec.liquidColor} label={displaySlotText} filled={isRunning} dimmed={!isRunning} />
              </g>
            </>
          )}

          {/* ================================================================= */}
          {/* BATCH 2: MULTIPLY FRACTION × WHOLE (3 STRAWBERRY BOTTLES -> VAT)  */}
          {/* ================================================================= */}
          {spec.kind === 'mul_fraction_whole' && (
            <>
              {/* Left 3 Strawberry Syrup Bottles on Conveyor */}
              <g transform="translate(64, 48)" data-testid="factory-batch2-bottles">
                <rect x="0" y="0" width="276" height="24" rx="7" fill="#0F172A" />
                <text x="138" y="16" textAnchor="middle" fontSize="12" fontWeight="800" fill="#F9A8D4" fontFamily="Baloo 2, Nunito, sans-serif">
                  3 chai si-rô dâu (mỗi chai 2/5 lít)
                </text>
                {[0, 1, 2].map((idx) => {
                  const poured = state.pouredBottles.includes(idx);
                  return (
                    <g key={idx}>
                      <GlassBottleSvg
                        x={24 + idx * 88}
                        y={58}
                        liquidColor={spec.liquidColor}
                        label="2/5"
                        filled={!poured}
                        dimmed={poured}
                      />
                      {poured && (
                        <text
                          x={46 + idx * 88}
                          y={50}
                          textAnchor="middle"
                          fontSize="11.5"
                          fontWeight="800"
                          fill="#059669"
                          fontFamily="Baloo 2, Nunito, sans-serif"
                        >
                          Đã rót ✓
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>

              {/* Pink Delivery Pipe */}
              <path d="M352 106 L464 106" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
              <path d="M352 106 L464 106" stroke={spec.liquidColor} strokeWidth="8" strokeLinecap="round" />

              {/* Tall Graduated Syrup Vat (0 to 8/5 with crisp 2/5, 4/5, 6/5 marks — NO mixed numbers!) */}
              <g transform="translate(476, 28)" data-testid="factory-batch2-vat">
                <rect x="0" y="0" width="236" height="146" rx="14" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.6" />
                {/* Dynamic liquid height: 0, 2/5, 4/5, 6/5 out of 8/5 max scale */}
                {(() => {
                  const pouredCount = state.pouredBottles.length;
                  const numFifths = pouredCount * 2; // 0, 2, 4, 6
                  const maxFifths = 8;
                  const innerBottom = 138;
                  const innerHeight = 112;
                  const fillH = (numFifths / maxFifths) * innerHeight;
                  return (
                    <>
                      {fillH > 0 && (
                        <rect
                          x="8"
                          y={innerBottom - fillH}
                          width="156"
                          height={fillH}
                          rx="6"
                          fill={spec.liquidColor}
                          opacity="0.88"
                        />
                      )}
                      {/* Graduation lines at 2/5, 4/5, 5/5 (1L), 6/5 */}
                      {[
                        { fifths: 2, label: '2/5 L' },
                        { fifths: 4, label: '4/5 L' },
                        { fifths: 6, label: '6/5 L' },
                      ].map((mark) => {
                        const my = innerBottom - (mark.fifths / maxFifths) * innerHeight;
                        const reached = numFifths >= mark.fifths;
                        return (
                          <g key={mark.fifths}>
                            <line
                              x1="8"
                              y1={my}
                              x2="168"
                              y2={my}
                              stroke={reached ? '#831843' : '#94A3B8'}
                              strokeWidth={reached ? '2' : '1.4'}
                              strokeDasharray="5 4"
                            />
                            <text
                              x="176"
                              y={my + 4}
                              fontSize="12.5"
                              fontWeight="900"
                              fill={reached ? '#BE185D' : '#64748B'}
                              fontFamily="Baloo 2, Nunito, sans-serif"
                            >
                              {mark.label}
                            </text>
                          </g>
                        );
                      })}
                      {/* Top live readout */}
                      <rect x="14" y="6" width="208" height="22" rx="6" fill="#0F172A" />
                      <text x="118" y="21" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#FDE047" fontFamily="Baloo 2, Nunito, sans-serif">
                        Mực si-rô trong bồn: {numFifths}/5 lít
                      </text>
                    </>
                  );
                })()}
              </g>

              {/* Right Summary Readout Box */}
              <g transform="translate(758, 52)">
                <rect x="0" y="0" width="246" height="98" rx="14" fill="#0F172A" stroke="#EC4899" strokeWidth="2.6" />
                <text x="123" y="28" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#F9A8D4" fontFamily="Baloo 2, Nunito, sans-serif">
                  CÔNG THỨC ĐƠN HÀNG
                </text>
                <text x="123" y="62" textAnchor="middle" fontSize="22" fontWeight="900" fill="#FFFFFF" fontFamily="Baloo 2, Nunito, sans-serif">
                  2/5 × 3 = {state.selectedFractionChoice ? `${state.selectedFractionChoice.num}/${state.selectedFractionChoice.den}` : '?/?'}
                </text>
                <text x="123" y="84" textAnchor="middle" fontSize="12" fontWeight="700" fill="#E2E8F0" fontFamily="Baloo 2, Nunito, sans-serif">
                  Đã rót {state.pouredBottles.length}/3 chai vào bồn
                </text>
              </g>
            </>
          )}

          {/* ================================================================= */}
          {/* BATCHES 4, 5, 6: DIVISION WITH ANIMATED INVERT VALVE              */}
          {/* ================================================================= */}
          {(spec.kind === 'div_same_den' ||
            spec.kind === 'div_diff_den' ||
            spec.kind === 'div_fraction_whole') && (
            <>
              {/* Left Supply Tank */}
              <g transform="translate(56, 38)" data-testid="factory-div-supply-tank">
                <rect x="0" y="0" width="224" height="132" rx="14" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
                <rect x="12" y="8" width="200" height="22" rx="6" fill="#0F172A" />
                <text x="112" y="23" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FDE047" fontFamily="Baloo 2, Nunito, sans-serif">
                  Bồn {spec.drinkName}
                </text>
                {/* Segmented visual liquid */}
                {(() => {
                  const num = spec.dividendFraction!.num;
                  const den = spec.dividendFraction!.den;
                  const segW = 192 / den;
                  return (
                    <g transform="translate(16, 40)">
                      {Array.from({ length: den }).map((_, i) => (
                        <rect
                          key={i}
                          x={i * segW}
                          y={0}
                          width={segW}
                          height={54}
                          fill={i < num ? spec.liquidColor : '#F1F5F9'}
                          stroke="#0F172A"
                          strokeWidth="1.6"
                        />
                      ))}
                      <text x="96" y="76" textAnchor="middle" fontSize="18" fontWeight="900" fill="#0F172A" fontFamily="Baloo 2, Nunito, sans-serif">
                        {num}/{den} lít
                      </text>
                    </g>
                  );
                })()}
              </g>

              {/* Left Pipe -> Central Invert Valve */}
              <path d="M280 104 L388 104" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
              <path d="M280 104 L388 104" stroke={spec.liquidColor} strokeWidth="8" strokeLinecap="round" />

              <InvertValveSvg
                x={390}
                y={52}
                flipped={state.valveFlipped}
                beforeText={
                  spec.kind === 'div_fraction_whole'
                    ? `: ${spec.divisorWhole}`
                    : `: ${spec.divisorFraction!.num}/${spec.divisorFraction!.den}`
                }
                afterText={
                  spec.kind === 'div_fraction_whole'
                    ? `× 1/${spec.divisorWhole}`
                    : `× ${spec.divisorFraction!.den}/${spec.divisorFraction!.num}`
                }
              />

              {/* Right Pipe -> Output Zone */}
              <path d="M514 104 L616 104" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
              <path
                d="M514 104 L616 104"
                stroke={state.valveFlipped ? spec.liquidColor : '#CBD5E1'}
                strokeWidth="8"
                strokeLinecap="round"
              />

              {/* Batch 4 Output: 4 Honey Jars on Conveyor */}
              {spec.kind === 'div_same_den' && (
                <g transform="translate(630, 42)" data-testid="factory-batch4-jars">
                  <rect x="0" y="0" width="374" height="26" rx="7" fill="#0F172A" />
                  <text x="187" y="17" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#FDE68A" fontFamily="Baloo 2, Nunito, sans-serif">
                    {state.valveFlipped
                      ? `3/4 × 4/1 = 12/4 · Đã xếp ${state.placedJars.length} lọ mật ong`
                      : 'Lật van đảo ngược để mở băng chuyền lọ mật ong!'}
                  </text>
                  {[0, 1, 2, 3].map((idx) => {
                    const placed = state.placedJars.includes(idx);
                    return (
                      <g key={idx}>
                        <rect
                          x={16 + idx * 90}
                          y={52}
                          width="68"
                          height="80"
                          rx="10"
                          fill={placed ? 'rgba(245,158,11,0.16)' : 'rgba(148,163,184,0.12)'}
                          stroke={placed ? '#D97706' : '#94A3B8'}
                          strokeWidth="2"
                          strokeDasharray={placed ? undefined : '5 4'}
                        />
                        <GlassBottleSvg
                          x={28 + idx * 90}
                          y={60}
                          liquidColor={spec.liquidColor}
                          label="1/4"
                          filled={placed}
                          dimmed={!placed}
                        />
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Batch 5 Output: Digital Formula Gauge */}
              {spec.kind === 'div_diff_den' && (
                <g transform="translate(632, 46)" data-testid="factory-batch5-gauge">
                  <rect x="0" y="0" width="368" height="114" rx="16" fill="#0F172A" stroke="#84CC16" strokeWidth="3" />
                  <text x="184" y="28" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#BEF264" fontFamily="Baloo 2, Nunito, sans-serif">
                    KẾT QUẢ PHA CHẾ TỈ LỆ
                  </text>
                  <text x="184" y="68" textAnchor="middle" fontSize="24" fontWeight="900" fill="#FFFFFF" fontFamily="Baloo 2, Nunito, sans-serif">
                    {state.valveFlipped ? `2/3 × 5/3 = ${displaySlotText}` : '2/3 : 3/5 = ?/?'}
                  </text>
                  <text x="184" y="96" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#E2E8F0" fontFamily="Baloo 2, Nunito, sans-serif">
                    {state.valveFlipped ? 'Điền tử số và mẫu số vào bảng bên dưới!' : 'Bấm Lật van đảo ngược trước nhé!'}
                  </text>
                </g>
              )}

              {/* Batch 6 Output: 2 Apple Juice Pitchers + Simplify Gauge */}
              {spec.kind === 'div_fraction_whole' && (
                <g transform="translate(626, 38)" data-testid="factory-batch6-pitchers">
                  <rect x="0" y="0" width="380" height="28" rx="7" fill="#0F172A" />
                  <text x="190" y="18.5" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#86EFAC" fontFamily="Baloo 2, Nunito, sans-serif">
                    {state.valveFlipped
                      ? `4/5 × 1/2 = ${displaySlotText} lít mỗi bình`
                      : 'Đổi 2 thành 2/1 & Lật van đảo ngược!'}
                  </text>
                  <g transform="translate(46, 56)">
                    <GlassBottleSvg x={0} y={0} liquidColor={spec.liquidColor} label={displaySlotText} filled={state.valveFlipped} scale={1.15} />
                    <text x="26" y="88" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0F172A" fontFamily="Baloo 2, Nunito, sans-serif">
                      Bình 1
                    </text>
                  </g>
                  <g transform="translate(230, 56)">
                    <GlassBottleSvg x={0} y={0} liquidColor={spec.liquidColor} label={displaySlotText} filled={state.valveFlipped} scale={1.15} />
                    <text x="26" y="88" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0F172A" fontFamily="Baloo 2, Nunito, sans-serif">
                      Bình 2
                    </text>
                  </g>
                </g>
              )}
            </>
          )}

          {/* ================================================================= */}
          {/* BATCH 7: FRACTION OF A NUMBER — 3 TRAYS OF 4 ORANGES (12 TOTAL)   */}
          {/* ================================================================= */}
          {spec.kind === 'fraction_of_number_trays' && (
            <>
              <g transform="translate(52, 32)" data-testid="factory-batch7-trays">
                {[0, 1, 2].map((trayIdx) => {
                  const selected = state.selectedTrays.includes(trayIdx);
                  const tx = trayIdx * 238;
                  return (
                    <g key={trayIdx} transform={`translate(${tx}, 0)`} data-testid={`factory-tray-svg-${trayIdx + 1}`}>
                      {/* Wooden tray crate */}
                      <rect
                        x="0"
                        y="16"
                        width="216"
                        height="120"
                        rx="16"
                        fill={selected ? '#FEF3C7' : '#FFFFFF'}
                        stroke={selected ? '#D97706' : '#94A3B8'}
                        strokeWidth={selected ? '3.5' : '2'}
                      />
                      <rect
                        x="14"
                        y="6"
                        width="188"
                        height="24"
                        rx="8"
                        fill={selected ? '#D97706' : '#334155'}
                      />
                      <text
                        x="108"
                        y="22"
                        textAnchor="middle"
                        fontSize="12.5"
                        fontWeight="800"
                        fill="#FFFFFF"
                        fontFamily="Baloo 2, Nunito, sans-serif"
                      >
                        {selected ? `✓ Khay ${trayIdx + 1} · 4 quả cam` : `Khay ${trayIdx + 1} · 4 quả cam`}
                      </text>
                      {/* 4 bright oranges with green leaves */}
                      {[0, 1, 2, 3].map((oIdx) => {
                        const ox = 36 + oIdx * 48;
                        const oy = 82;
                        return (
                          <g key={oIdx}>
                            <circle
                              cx={ox}
                              cy={oy}
                              r="19"
                              fill={selected ? '#F97316' : '#FDBA74'}
                              stroke="#9A3412"
                              strokeWidth="2"
                            />
                            <circle cx={ox - 5} cy={oy - 6} r="4.5" fill="#FFEDD5" opacity="0.7" />
                            <ellipse cx={ox + 4} cy={oy - 20} rx="7" ry="3.5" fill="#16A34A" transform={`rotate(-18 ${ox + 4} ${oy - 20})`} />
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </g>

              {/* Right Live Counter */}
              <g transform="translate(784, 46)">
                <rect x="0" y="0" width="232" height="114" rx="16" fill="#0F172A" stroke="#F59E0B" strokeWidth="3" />
                <text x="116" y="28" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FDE68A" fontFamily="Baloo 2, Nunito, sans-serif">
                  CẦN LẤY 2/3 CỦA 12 QUẢ
                </text>
                <text x="116" y="68" textAnchor="middle" fontSize="26" fontWeight="900" fill="#FFFFFF" fontFamily="Baloo 2, Nunito, sans-serif">
                  {state.selectedTrays.length * 4} quả cam
                </text>
                <text x="116" y="96" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#FDBA74" fontFamily="Baloo 2, Nunito, sans-serif">
                  Đã chọn {state.selectedTrays.length}/3 khay
                </text>
              </g>
            </>
          )}

          {/* ================================================================= */}
          {/* BATCH 8 & BATCH 9 STEP 1: DIVIDABLE CRYSTAL TANK (5 TIERS)        */}
          {/* ================================================================= */}
          {(spec.kind === 'fraction_of_number_tank' ||
            (spec.kind === 'finale_two_step' && state.finaleStep === 1)) && (
            <>
              {/* Big Crystal Tank with 5 Optional Equal Tiers */}
              <g transform="translate(86, 26)" data-testid="factory-tiered-tank-svg">
                <rect x="0" y="0" width="468" height="148" rx="16" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.8" />
                {!state.tankDivided ? (
                  <>
                    <rect
                      x="10"
                      y="10"
                      width="448"
                      height="128"
                      rx="10"
                      fill={spec.liquidAccent}
                      stroke={spec.liquidColor}
                      strokeWidth="2"
                    />
                    <text x="234" y="68" textAnchor="middle" fontSize="26" fontWeight="900" fill="#0F172A" fontFamily="Baloo 2, Nunito, sans-serif">
                      Bồn {spec.drinkName}: {spec.totalUnits} lít
                    </text>
                    <text x="234" y="102" textAnchor="middle" fontSize="14.5" fontWeight="800" fill="#334155" fontFamily="Baloo 2, Nunito, sans-serif">
                      Bấm "Chia bồn làm 5 phần bằng nhau" ở bảng bên dưới!
                    </text>
                  </>
                ) : (
                  Array.from({ length: 5 }).map((_, tierIdx) => {
                    const selected = state.selectedTiers.includes(tierIdx);
                    const tierH = 25.5;
                    const ty = 10 + tierIdx * tierH;
                    return (
                      <g key={tierIdx} data-testid={`factory-tank-tier-svg-${tierIdx + 1}`}>
                        <rect
                          x="10"
                          y={ty}
                          width="448"
                          height={tierH - 2}
                          rx="5"
                          fill={selected ? spec.liquidColor : '#F1F5F9'}
                          stroke="#0F172A"
                          strokeWidth="1.6"
                        />
                        <text
                          x="234"
                          y={ty + 17}
                          textAnchor="middle"
                          fontSize="13.5"
                          fontWeight="900"
                          fill={selected ? '#FFFFFF' : '#334155'}
                          fontFamily="Baloo 2, Nunito, sans-serif"
                        >
                          Phần {tierIdx + 1}: {spec.perGroupValue} lít {selected ? '✓ (Đã chọn)' : ''}
                        </text>
                      </g>
                    );
                  })
                )}
              </g>

              {/* Pipe -> Live Extraction Meter */}
              <path d="M554 100 L664 100" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
              <path
                d="M554 100 L664 100"
                stroke={state.selectedTiers.length > 0 ? spec.liquidColor : '#CBD5E1'}
                strokeWidth="8"
                strokeLinecap="round"
              />

              <g transform="translate(674, 42)">
                <rect x="0" y="0" width="336" height="118" rx="16" fill="#0F172A" stroke={spec.liquidColor} strokeWidth="3" />
                <text x="168" y="28" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#FDE68A" fontFamily="Baloo 2, Nunito, sans-serif">
                  CẦN CHIẾT {spec.fractionOfSpec!.num}/{spec.fractionOfSpec!.den} CỦA {spec.totalUnits} LÍT
                </text>
                <text x="168" y="68" textAnchor="middle" fontSize="28" fontWeight="900" fill="#FFFFFF" fontFamily="Baloo 2, Nunito, sans-serif">
                  {state.selectedTiers.length * (spec.perGroupValue ?? 0)} lít
                </text>
                <text x="168" y="98" textAnchor="middle" fontSize="13" fontWeight="800" fill="#7DD3FC" fontFamily="Baloo 2, Nunito, sans-serif">
                  {state.tankDivided
                    ? `Đã chọn ${state.selectedTiers.length}/5 tầng (mỗi tầng ${spec.perGroupValue} lít)`
                    : 'Chưa chia tầng bồn chứa'}
                </text>
              </g>
            </>
          )}

          {/* ================================================================= */}
          {/* BATCH 9 STEP 2: 6L LEMONADE : 3/4L BOTTLES FINALE                 */}
          {/* ================================================================= */}
          {spec.kind === 'finale_two_step' && state.finaleStep === 2 && (
            <>
              {/* Left 6L Extracted Lemonade Vat */}
              <g transform="translate(52, 42)" data-testid="factory-batch9-step2-vat">
                <rect x="0" y="0" width="212" height="126" rx="14" fill="#FEF9C3" stroke="#0F172A" strokeWidth="2.5" />
                <rect x="12" y="10" width="188" height="22" rx="6" fill="#0F172A" />
                <text x="106" y="25" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FEF08A" fontFamily="Baloo 2, Nunito, sans-serif">
                  Nước chanh đã trích
                </text>
                <text x="106" y="82" textAnchor="middle" fontSize="34" fontWeight="900" fill="#854D0E" fontFamily="Baloo 2, Nunito, sans-serif">
                  6 lít
                </text>
                <text x="106" y="110" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#A16207" fontFamily="Baloo 2, Nunito, sans-serif">
                  Rót vào chai 3/4 lít
                </text>
              </g>

              {/* Pipe -> Invert Valve */}
              <path d="M264 104 L362 104" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
              <path d="M264 104 L362 104" stroke="#EAB308" strokeWidth="8" strokeLinecap="round" />

              <InvertValveSvg
                x={364}
                y={52}
                flipped={state.valveFlipped}
                beforeText=": 3/4"
                afterText="× 4/3"
              />

              {/* Pipe -> Bottling Output Line (8 mini bottles preview) */}
              <path d="M488 104 L574 104" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" />
              <path
                d="M488 104 L574 104"
                stroke={state.valveFlipped ? '#EAB308' : '#CBD5E1'}
                strokeWidth="8"
                strokeLinecap="round"
              />

              <g transform="translate(586, 38)" data-testid="factory-batch9-step2-bottles">
                <rect x="0" y="0" width="424" height="28" rx="7" fill="#0F172A" />
                <text x="212" y="18.5" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#FEF08A" fontFamily="Baloo 2, Nunito, sans-serif">
                  {state.valveFlipped
                    ? `6 × 4/3 = 24/3 · Chọn: ${state.selectedWholeChoice ?? '?'} chai (3/4 lít)`
                    : 'Bấm Lật van đảo ngược (↻) để tính số chai!'}
                </text>
                {Array.from({ length: 8 }).map((_, idx) => {
                  const activeCount = state.selectedWholeChoice ?? 0;
                  const lit = state.valveFlipped && idx < Math.min(8, activeCount);
                  return (
                    <GlassBottleSvg
                      key={idx}
                      x={10 + idx * 51}
                      y={60}
                      liquidColor="#EAB308"
                      label="3/4"
                      filled={lit}
                      dimmed={!lit}
                      scale={0.88}
                    />
                  );
                })}
              </g>
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
