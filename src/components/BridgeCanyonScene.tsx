import { RotateCcw, Square, Volume2 } from 'lucide-react';
import type { BridgeLevelConfig } from '../game/bridgeLevels';
import { getPlacedLengthOnBridge, type BridgeLevelState } from '../game/bridgeLogic';
import { FractionDisplay } from './FractionDisplay';

export type TruckAnimState = 'idle' | 'crossing' | 'braking';

interface BridgeCanyonSceneProps {
  level: BridgeLevelConfig;
  state: BridgeLevelState;
  truckState: TruckAnimState;
  engineerMessage: string;
  engineerMood: 'guide' | 'happy' | 'warn';
  isSpeaking: boolean;
  onSpeakToggle: () => void;
  onReturnPlank: (plankId: string) => void;
  onReturnSupplyPlank: () => void;
  onReturnAreaBoard: () => void;
}

export function BridgeCanyonScene({
  level,
  state,
  truckState,
  engineerMessage,
  engineerMood,
  isSpeaking,
  onSpeakToggle,
  onReturnPlank,
  onReturnSupplyPlank,
  onReturnAreaBoard,
}: BridgeCanyonSceneProps) {
  const isAreaLevel = level.kind === 'area_grid' || level.kind === 'area_then_reduce';
  const placedPlanks = state.planks.filter((p) => p.placedOnBridge);
  const placedLength = getPlacedLengthOnBridge(state);

  // Full-bleed wide viewBox="0 0 1200 260" centered cleanly across any desktop/tablet/mobile width
  const gapStartX = 390;
  const oneMeterPx = level.kind === 'multiply_natural' ? 325 : 380;
  const unitPx = oneMeterPx / level.gapDen;
  const gapWidthPx = isAreaLevel ? 370 : level.gapTargetNum * unitPx;
  const gapEndX = gapStartX + gapWidthPx;
  const bridgeY = 152;

  // Center waterfall majestically inside the open canyon chasm
  const waterfallWidth = Math.max(76, Math.min(132, gapWidthPx * 0.62));
  const waterfallX = gapStartX + (gapWidthPx - waterfallWidth) / 2;
  const waterfallMidX = waterfallX + waterfallWidth / 2;

  const truckTranslateClass =
    truckState === 'crossing'
      ? 'bridge-truck-crossing'
      : truckState === 'braking'
        ? 'bridge-truck-braking'
        : 'bridge-truck-idle';

  // Cumulative segments of placed planks on the bridge for length levels
  let cursorX = gapStartX;
  const renderedBridgePlanks = placedPlanks.map((p) => {
    const segLen = (p.num / p.den) * oneMeterPx;
    const item = { plank: p, x: cursorX, width: segLen };
    cursorX += segLen;
    return item;
  });

  // For Nhịp 8 supply planks on bridge
  const supplyUnitWidth =
    level.supplyPlank ? (level.supplyPlank.num / level.supplyPlank.den) * oneMeterPx : 0;

  // Area board dimensions on bridge
  const areaPlaced =
    (level.kind === 'area_grid' && state.areaGrid.placedOnBridge) ||
    (level.kind === 'area_then_reduce' && state.level9Step === 2);
  const areaNum = state.areaGrid.lengthNum * state.areaGrid.widthNum;
  const areaDen = state.areaGrid.lengthDen * state.areaGrid.widthDen;

  // Exact match highlight
  const isExactLengthMatch =
    !isAreaLevel &&
    level.kind !== 'blueprint_equiv' &&
    placedLength.num === level.gapTargetNum &&
    placedLength.den === level.gapDen &&
    placedPlanks.every((p) => p.termiteSegmentsInGapDen === 0);

  const moodStyles =
    engineerMood === 'happy'
      ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
      : engineerMood === 'warn'
        ? 'bg-amber-50 border-amber-500 text-amber-950'
        : 'bg-[#FFFDF7] border-[#8D5524] text-[#3B2314]';

  return (
    <section
      className="relative w-full flex-1 min-h-0 flex flex-col overflow-hidden bg-gradient-to-b from-[#7DD3FC] via-[#BAE6FD] to-[#E0F2FE] border-b-[3px] border-[#5C3A21]"
      aria-label="Khung cảnh Hẻm Núi Thác Nước và cây cầu"
      data-testid="bridge-canyon-scene"
    >
      {/* Top Overlay: Compact Engineer Speech Bubble + Vietnamese Speaker Button */}
      <div className="relative z-20 px-3 sm:px-5 pt-2 flex items-start justify-between gap-2 pointer-events-none">
        <div
          className={`pointer-events-auto flex items-center gap-2.5 max-w-3xl rounded-2xl border-2 px-3 py-1.5 shadow-[0_3px_0_rgba(59,35,20,0.2)] transition-colors duration-200 ${moodStyles}`}
          data-testid="engineer-speech-bubble"
        >
          {/* Friendly Engineer Hardhat Avatar SVG */}
          <svg
            viewBox="0 0 48 48"
            className="w-10 h-10 shrink-0 drop-shadow-sm"
            aria-hidden="true"
          >
            <circle cx="24" cy="27" r="14" fill="#FDE68A" stroke="#5C3A21" strokeWidth="2.4" />
            <path
              d="M 10 21 C 10 11, 38 11, 38 21 Z"
              fill="#F59E0B"
              stroke="#5C3A21"
              strokeWidth="2.4"
            />
            <rect x="7" y="19" width="34" height="4.5" rx="2.2" fill="#FBBF24" stroke="#5C3A21" strokeWidth="2.2" />
            <rect x="21" y="12" width="6" height="7" rx="1.5" fill="#FEF3C7" stroke="#5C3A21" strokeWidth="1.6" />
            <circle cx="19" cy="27.5" r="2" fill="#3B2314" />
            <circle cx="29" cy="27.5" r="2" fill="#3B2314" />
            <path
              d={
                engineerMood === 'warn'
                  ? 'M 19 34 Q 24 31.5 29 34'
                  : 'M 18.5 32.5 Q 24 37.5 29.5 32.5'
              }
              fill="none"
              stroke="#3B2314"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>

          <p className="text-xs sm:text-sm font-bold leading-snug line-clamp-2 flex-1">
            {engineerMessage}
          </p>

          <button
            type="button"
            onClick={onSpeakToggle}
            aria-label={isSpeaking ? 'Dừng đọc hướng dẫn tiếng Việt' : 'Nghe Kỹ sư đọc hướng dẫn tiếng Việt'}
            data-testid="engineer-speak-btn"
            className={`tactile-btn min-w-[44px] min-h-[44px] rounded-xl border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              isSpeaking
                ? 'bg-sky-500 border-sky-800 text-white shadow-[0_2px_0_#075985]'
                : 'bg-amber-100 hover:bg-amber-200 border-[#8D5524] text-[#5C3A21] shadow-[0_2px_0_#5C3A21]'
            }`}
            title={isSpeaking ? 'Dừng đọc' : 'Nghe đọc tiếng Việt'}
          >
            {isSpeaking ? <Square className="w-4 h-4 fill-current" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>

        {/* Clean Target Goal Signpost */}
        <div
          className="pointer-events-auto shrink-0 rounded-2xl bg-[#4A2C1A] border-2 border-[#2B1A12] px-3.5 py-1.5 text-amber-50 shadow-[0_3px_0_#2B1A12] flex items-center gap-2"
          data-testid="bridge-goal-sign"
        >
          <span className="text-[11px] sm:text-xs font-bold text-amber-200 whitespace-nowrap">
            Khe cầu cần:
          </span>
          {isAreaLevel && level.areaTarget ? (
            <span className="font-display font-extrabold text-sm sm:text-base text-amber-300 tabular-nums whitespace-nowrap">
              {level.areaTarget.lengthNum}/{level.areaTarget.lengthDen} m ×{' '}
              {level.areaTarget.widthNum}/{level.areaTarget.widthDen} m
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-display font-extrabold text-sm sm:text-base text-amber-300 whitespace-nowrap">
              <FractionDisplay
                fraction={{ num: level.gapTargetNum, den: level.gapDen }}
                size="sm"
                className="text-amber-300"
              />
              <span>m</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Full-Bleed Canyon & Waterfall SVG Diorama */}
      <div className="relative flex-1 w-full min-h-0 flex items-end justify-center overflow-hidden">
        <svg
          viewBox="0 0 1200 260"
          preserveAspectRatio="xMidYMax slice"
          className="w-full h-full"
          role="img"
          aria-label="Hẻm núi thác nước, khe cầu và xe địa hình chở hàng"
        >
          <defs>
            <linearGradient id="canyonWaterfall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#67E8F9" />
              <stop offset="55%" stopColor="#22D3EE" />
              <stop offset="100%" stopColor="#0EA5E9" />
            </linearGradient>
            <linearGradient id="cliffStoneLeft" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#C26A2D" />
              <stop offset="55%" stopColor="#9A4816" />
              <stop offset="100%" stopColor="#7C340D" />
            </linearGradient>
            <linearGradient id="cliffStoneRight" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C26A2D" />
              <stop offset="55%" stopColor="#9A4816" />
              <stop offset="100%" stopColor="#7C340D" />
            </linearGradient>
            <linearGradient id="woodDeckFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="50%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id="woodDeckLocked" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="50%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
          </defs>

          {/* Sun & Soft Clouds */}
          <circle cx="1040" cy="46" r="28" fill="#FEF08A" opacity="0.94" />
          <circle cx="1040" cy="46" r="38" fill="#FEF9C3" opacity="0.34" />
          <g fill="#FFFFFF" opacity="0.84">
            <ellipse cx="220" cy="48" rx="52" ry="15" />
            <ellipse cx="246" cy="41" rx="32" ry="13" />
            <ellipse cx="780" cy="38" rx="54" ry="14" />
            <ellipse cx="808" cy="33" rx="28" ry="11" />
          </g>

          {/* Distant Layered Mountain Ridge */}
          <path
            d="M 0 175 L 160 88 L 310 138 L 480 68 L 650 132 L 820 74 L 1010 128 L 1200 84 L 1200 260 L 0 260 Z"
            fill="#6EE7B7"
            opacity="0.45"
          />
          <path
            d="M 0 194 L 210 116 L 385 160 L 560 98 L 745 152 L 945 106 L 1200 148 L 1200 260 L 0 260 Z"
            fill="#34D399"
            opacity="0.42"
          />

          {/* Canyon River Abyss & Centered Animated Waterfall */}
          <rect x={gapStartX - 24} y="114" width={gapWidthPx + 48} height="146" fill="#0284C7" opacity="0.24" />
          <clipPath id="canyonWaterfallClip">
            <rect x={waterfallX} y="106" width={waterfallWidth} height="154" rx="10" />
          </clipPath>
          <rect
            x={waterfallX}
            y="106"
            width={waterfallWidth}
            height="154"
            rx="10"
            fill="url(#canyonWaterfall)"
            opacity="0.88"
          />
          <g clipPath="url(#canyonWaterfallClip)">
            <g className="animate-waterfall-stream">
              <line
                x1={waterfallMidX - waterfallWidth * 0.28}
                y1="62"
                x2={waterfallMidX - waterfallWidth * 0.28}
                y2="260"
                stroke="#ECFEFF"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="16 14"
              />
              <line
                x1={waterfallMidX + waterfallWidth * 0.28}
                y1="72"
                x2={waterfallMidX + waterfallWidth * 0.28}
                y2="260"
                stroke="#CFFAFE"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="14 16"
              />
            </g>
            <g className="animate-waterfall-stream-slow">
              <line
                x1={waterfallMidX}
                y1="52"
                x2={waterfallMidX}
                y2="260"
                stroke="#FFFFFF"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray="20 16"
              />
            </g>
          </g>

          {/* Waterfall Pool & Rising Mist Clouds */}
          <ellipse cx={waterfallMidX} cy="250" rx={Math.max(115, gapWidthPx * 0.62)} ry="22" fill="#0EA5E9" opacity="0.76" />
          <g fill="#FFFFFF" opacity="0.84">
            <circle cx={waterfallMidX - 34} cy="245" r="14" className="animate-mist-puff" />
            <circle cx={waterfallMidX - 8} cy="249" r="18" className="animate-mist-puff" />
            <circle cx={waterfallMidX + 20} cy="246" r="16" className="animate-mist-puff" />
            <circle cx={waterfallMidX + 44} cy="250" r="13" className="animate-mist-puff" />
          </g>

          {/* Left Canyon Cliff & Road (Full-bleed to x = 0) */}
          <path
            d={`M -10 152 L ${gapStartX} 152 L ${gapStartX - 20} 264 L -10 264 Z`}
            fill="url(#cliffStoneLeft)"
            stroke="#5C3A21"
            strokeWidth="3"
          />
          {/* Subtle rock strata lines for visual depth */}
          <path d={`M 20 190 L ${gapStartX - 45} 190 M 70 225 L ${gapStartX - 28} 225`} stroke="#78350F" strokeWidth="2.5" opacity="0.45" strokeLinecap="round" />
          <rect x="-10" y="144" width={gapStartX + 14} height="13" rx="4" fill="#22C55E" stroke="#166534" strokeWidth="2.5" />
          <rect x="-10" y="149" width={gapStartX + 6} height="7" fill="#D6D3D1" />
          {/* Left Pine Trees */}
          <g aria-hidden="true">
            <polygon points="82,144 102,94 122,144" fill="#15803D" stroke="#14532D" strokeWidth="2" />
            <polygon points="122,144 138,108 154,144" fill="#16A34A" stroke="#14532D" strokeWidth="2" />
            <polygon points="158,144 174,102 190,144" fill="#15803D" stroke="#14532D" strokeWidth="2" />
          </g>

          {/* Right Canyon Cliff & Goal Flag (Full-bleed to x = 1210) */}
          <path
            d={`M ${gapEndX} 152 L 1210 152 L 1210 264 L ${gapEndX + 20} 264 Z`}
            fill="url(#cliffStoneRight)"
            stroke="#5C3A21"
            strokeWidth="3"
          />
          <path d={`M ${gapEndX + 40} 195 L 1160 195 M ${gapEndX + 25} 230 L 1110 230`} stroke="#78350F" strokeWidth="2.5" opacity="0.45" strokeLinecap="round" />
          <rect
            x={gapEndX - 4}
            y="144"
            width={1214 - gapEndX}
            height="13"
            rx="4"
            fill="#22C55E"
            stroke="#166534"
            strokeWidth="2.5"
          />
          <rect x={gapEndX + 4} y="149" width={1206 - gapEndX} height="7" fill="#D6D3D1" />
          {/* Right Pine Trees */}
          <g aria-hidden="true">
            <polygon points="1030,144 1048,100 1066,144" fill="#15803D" stroke="#14532D" strokeWidth="2" />
            <polygon points="1068,144 1084,112 1100,144" fill="#16A34A" stroke="#14532D" strokeWidth="2" />
          </g>
          {/* Destination Finish Flag on Right Cliff */}
          <g transform={`translate(${Math.min(gapEndX + 100, 965)}, 90)`} aria-hidden="true">
            <rect x="0" y="0" width="4.5" height="55" rx="2" fill="#475569" stroke="#1E293B" strokeWidth="1.5" />
            <path d="M 4 4 L 46 14 L 4 26 Z" fill="#10B981" stroke="#064E3B" strokeWidth="2" />
            <circle cx="18" cy="15" r="4" fill="#FEF08A" />
          </g>

          {/* Timber Bridge Support Piers (Left & Right Abutments) */}
          <rect x={gapStartX - 14} y="150" width="16" height="54" rx="3" fill="#78350F" stroke="#3B2314" strokeWidth="2.5" />
          <rect x={gapEndX - 2} y="150" width="16" height="54" rx="3" fill="#78350F" stroke="#3B2314" strokeWidth="2.5" />

          {/* Bridge Gap Socket Guide */}
          <rect
            x={gapStartX}
            y={bridgeY - 3}
            width={gapWidthPx}
            height={isAreaLevel ? 28 : 22}
            rx="6"
            fill={isExactLengthMatch || areaPlaced ? 'rgba(16,185,129,0.16)' : 'rgba(254,243,199,0.52)'}
            stroke={isExactLengthMatch || areaPlaced ? '#059669' : '#B45309'}
            strokeWidth="2.5"
            strokeDasharray="8 6"
          />

          {/* Precision Ruler Below the Bridge Gap (Generous horizontal padding so 0 and N/N never clip) */}
          {!isAreaLevel ? (
            <g aria-label="Thước đo vạch chia khe cầu">
              {(() => {
                const totalTicks = Math.max(level.gapDen, level.rulerMaxNum);
                const rulerSpan = totalTicks * unitPx;
                const rulerEndX = gapStartX + rulerSpan;
                return (
                  <>
                    <rect
                      x={gapStartX - 20}
                      y={bridgeY + 32}
                      width={rulerSpan + 66}
                      height="32"
                      rx="9"
                      fill="#FFFDF7"
                      stroke="#5C3A21"
                      strokeWidth="2.4"
                      opacity="0.97"
                    />
                    {/* Highlight target gap zone on ruler */}
                    <rect
                      x={gapStartX}
                      y={bridgeY + 35}
                      width={gapWidthPx}
                      height="26"
                      rx="5"
                      fill="#FEF3C7"
                    />
                    {/* Tick marks & fraction labels */}
                    {Array.from({ length: totalTicks + 1 }).map((_, idx) => {
                      const tx = gapStartX + idx * unitPx;
                      const isTargetTick = idx === level.gapTargetNum;
                      const isZero = idx === 0;
                      const isWholeOne = idx === level.gapDen;
                      return (
                        <g key={idx}>
                          <line
                            x1={tx}
                            y1={bridgeY + 22}
                            x2={tx}
                            y2={bridgeY + (isTargetTick || isWholeOne || isZero ? 45 : 41)}
                            stroke={isTargetTick ? '#059669' : '#5C3A21'}
                            strokeWidth={isTargetTick ? 3 : 2}
                          />
                          <text
                            x={tx}
                            y={bridgeY + 58}
                            textAnchor="middle"
                            fontSize={isTargetTick ? '12.5' : '11.5'}
                            fontWeight="800"
                            fill={isTargetTick ? '#047857' : '#5C3A21'}
                            className="font-mono"
                          >
                            {isZero ? '0' : `${idx}/${level.gapDen}`}
                          </text>
                        </g>
                      );
                    })}
                    {/* Unit indicator neatly inside right padding of plaque */}
                    <text
                      x={rulerEndX + 28}
                      y={bridgeY + 53}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="800"
                      fill="#5C3A21"
                    >
                      (m)
                    </text>
                  </>
                );
              })()}
            </g>
          ) : (
            <g>
              <rect
                x={gapStartX + 20}
                y={bridgeY + 35}
                width={gapWidthPx - 40}
                height="30"
                rx="9"
                fill="#FFFDF7"
                stroke="#5C3A21"
                strokeWidth="2.4"
              />
              <text
                x={gapStartX + gapWidthPx / 2}
                y={bridgeY + 55}
                textAnchor="middle"
                fontSize="13"
                fontWeight="800"
                fill="#3B2314"
              >
                {areaPlaced
                  ? level.kind === 'area_then_reduce' && state.selectedReducedCard
                    ? `Tấm ván đã lắp: ${areaNum}/${areaDen} m² = ${state.selectedReducedCard.num}/${state.selectedReducedCard.den} m²`
                    : `Tấm ván đã lắp: ${state.areaGrid.lengthNum}/${state.areaGrid.lengthDen} m × ${state.areaGrid.widthNum}/${state.areaGrid.widthDen} m = ${areaNum}/${areaDen} m²`
                  : `Khung cầu trống: dài ${level.areaTarget?.lengthNum}/${level.areaTarget?.lengthDen} m · rộng ${level.areaTarget?.widthNum}/${level.areaTarget?.widthDen} m`}
              </text>
            </g>
          )}

          {/* Fixed Pre-Installed Plank for Nhịp 3 (2/3 m aligned over /6 ruler) */}
          {level.kind === 'blueprint_equiv' && level.fixedBridgePlank && (
            <g>
              <rect
                x={gapStartX}
                y={bridgeY - 2}
                width={(level.fixedBridgePlank.num / level.fixedBridgePlank.den) * oneMeterPx}
                height="22"
                rx="5"
                fill="url(#woodDeckFill)"
                stroke="#5C3A21"
                strokeWidth="2.6"
              />
              {Array.from({ length: level.fixedBridgePlank.num }).map((_, i) => {
                const segW = oneMeterPx / level.fixedBridgePlank!.den;
                const sx = gapStartX + i * segW;
                return (
                  <g key={i}>
                    {i > 0 && (
                      <line
                        x1={sx}
                        y1={bridgeY - 2}
                        x2={sx}
                        y2={bridgeY + 20}
                        stroke="#78350F"
                        strokeWidth="2.4"
                      />
                    )}
                    <text
                      x={sx + segW / 2}
                      y={bridgeY + 13}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="900"
                      fill="#3B2314"
                    >
                      1/3 m
                    </text>
                  </g>
                );
              })}
              <rect
                x={gapStartX + gapWidthPx / 2 - 48}
                y={bridgeY - 30}
                width="96"
                height="22"
                rx="7"
                fill="#FEF3C7"
                stroke="#92400E"
                strokeWidth="2"
              />
              <text
                x={gapStartX + gapWidthPx / 2}
                y={bridgeY - 15}
                textAnchor="middle"
                fontSize="12"
                fontWeight="900"
                fill="#78350F"
              >
                Thanh gỗ 2/3 m
              </text>
            </g>
          )}

          {/* Placed Planks for Nhịp 1, 2, 4, 5, 6 */}
          {renderedBridgePlanks.map(({ plank, x, width }) => (
            <g key={plank.id} className="animate-plank-snap">
              <rect
                x={x}
                y={bridgeY - 2}
                width={width}
                height="22"
                rx="5"
                fill={isExactLengthMatch ? 'url(#woodDeckLocked)' : 'url(#woodDeckFill)'}
                stroke="#3B2314"
                strokeWidth="2.5"
              />
              {Array.from({ length: plank.num }).map((_, i) => {
                const sw = width / plank.num;
                const isTermite =
                  plank.termiteSegmentsInGapDen > 0 && i >= plank.num - plank.termiteSegmentsInGapDen;
                return (
                  <g key={i}>
                    {isTermite && (
                      <rect
                        x={x + i * sw + 1}
                        y={bridgeY - 1}
                        width={sw - 2}
                        height="20"
                        rx="3"
                        fill="#7F1D1D"
                        opacity="0.72"
                      />
                    )}
                    {i > 0 && (
                      <line
                        x1={x + i * sw}
                        y1={bridgeY - 2}
                        x2={x + i * sw}
                        y2={bridgeY + 20}
                        stroke="#3B2314"
                        strokeWidth="1.8"
                        strokeDasharray="3 2"
                      />
                    )}
                  </g>
                );
              })}
              <text
                x={x + width / 2}
                y={bridgeY + 13}
                textAnchor="middle"
                fontSize="12"
                fontWeight="900"
                fill={isExactLengthMatch ? '#FFFFFF' : '#3B2314'}
              >
                {plank.num}/{plank.den} m
              </text>
            </g>
          ))}

          {/* Placed Supply Planks for Nhịp 8 (2/5 × count) */}
          {level.kind === 'multiply_natural' &&
            Array.from({ length: state.supplyPlacedCount }).map((_, idx) => {
              const px = gapStartX + idx * supplyUnitWidth;
              const isOver = px + supplyUnitWidth > gapEndX + 2;
              return (
                <g key={idx} className="animate-plank-snap">
                  <rect
                    x={px}
                    y={bridgeY - 2}
                    width={supplyUnitWidth - 2}
                    height="22"
                    rx="5"
                    fill={
                      isOver
                        ? '#FB7185'
                        : isExactLengthMatch
                          ? 'url(#woodDeckLocked)'
                          : 'url(#woodDeckFill)'
                    }
                    stroke="#3B2314"
                    strokeWidth="2.4"
                  />
                  <line
                    x1={px + (supplyUnitWidth - 2) / 2}
                    y1={bridgeY - 2}
                    x2={px + (supplyUnitWidth - 2) / 2}
                    y2={bridgeY + 20}
                    stroke="#3B2314"
                    strokeWidth="1.6"
                    strokeDasharray="3 2"
                  />
                  <text
                    x={px + (supplyUnitWidth - 2) / 2}
                    y={bridgeY + 13}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="900"
                    fill={isExactLengthMatch || isOver ? '#FFFFFF' : '#3B2314'}
                  >
                    2/5 m
                  </text>
                </g>
              );
            })}

          {/* Placed Area Deck for Nhịp 7 & Nhịp 9 */}
          {areaPlaced && (
            <g className="animate-plank-snap">
              <rect
                x={gapStartX}
                y={bridgeY - 3}
                width={gapWidthPx}
                height="28"
                rx="6"
                fill="url(#woodDeckLocked)"
                stroke="#064E3B"
                strokeWidth="2.8"
              />
              <line x1={gapStartX + 10} y1={bridgeY + 6} x2={gapEndX - 10} y2={bridgeY + 6} stroke="#A7F3D0" strokeWidth="1.5" opacity="0.7" />
              <line x1={gapStartX + 10} y1={bridgeY + 16} x2={gapEndX - 10} y2={bridgeY + 16} stroke="#A7F3D0" strokeWidth="1.5" opacity="0.7" />
              <text
                x={gapStartX + gapWidthPx / 2}
                y={bridgeY + 16}
                textAnchor="middle"
                fontSize="13.5"
                fontWeight="900"
                fill="#FFFFFF"
              >
                Tấm ván {areaNum}/{areaDen} m²
              </text>
            </g>
          )}

          {/* Off-Road Cargo Truck standing on left cliff */}
          <g className={truckTranslateClass} data-testid="bridge-cargo-truck">
            <g transform="translate(222, 90)">
              {truckState === 'braking' && (
                <g opacity="0.88">
                  <circle cx="122" cy="54" r="9" fill="#FEF3C7" />
                  <circle cx="132" cy="48" r="6" fill="#FDE68A" />
                  <text x="115" y="28" fontSize="14" fontWeight="900" fill="#DC2626">
                    Két!
                  </text>
                </g>
              )}
              <rect x="8" y="14" width="44" height="26" rx="4" fill="#D97706" stroke="#5C3A21" strokeWidth="2.5" />
              <line x1="8" y1="27" x2="52" y2="27" stroke="#5C3A21" strokeWidth="2" />
              <line x1="30" y1="14" x2="30" y2="40" stroke="#5C3A21" strokeWidth="2" />
              <rect x="4" y="36" width="112" height="16" rx="4" fill="#F97316" stroke="#7C2D12" strokeWidth="2.6" />
              <path
                d="M 56 36 L 56 10 Q 56 5 62 5 L 92 5 Q 98 5 102 12 L 112 24 L 114 36 Z"
                fill="#FB923C"
                stroke="#7C2D12"
                strokeWidth="2.6"
              />
              <path
                d="M 64 11 L 90 11 L 103 24 L 64 24 Z"
                fill="#E0F2FE"
                stroke="#0369A1"
                strokeWidth="2"
              />
              <rect x="64" y="1" width="22" height="4.5" rx="2" fill="#FACC15" stroke="#854D0E" strokeWidth="1.5" />
              <rect x="111" y="38" width="6" height="7" rx="2" fill="#FEF08A" stroke="#854D0E" strokeWidth="1.5" />
              <g>
                <circle cx="28" cy="54" r="12" fill="#1E293B" stroke="#0F172A" strokeWidth="2.5" />
                <circle cx="28" cy="54" r="5" fill="#CBD5E1" />
                <circle cx="92" cy="54" r="12" fill="#1E293B" stroke="#0F172A" strokeWidth="2.5" />
                <circle cx="92" cy="54" r="5" fill="#CBD5E1" />
              </g>
            </g>
          </g>
        </svg>

        {/* Accessible Tap-to-Return Action Strip pinned cleanly at bottom-center of canyon when items are on bridge */}
        {(placedPlanks.length > 0 ||
          (level.kind === 'multiply_natural' && state.supplyPlacedCount > 0) ||
          (level.kind === 'area_grid' && state.areaGrid.placedOnBridge)) && (
          <div
            className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 px-2"
            data-testid="bridge-return-controls"
          >
            {placedPlanks.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onReturnPlank(p.id)}
                data-testid={`bridge-placed-plank-${p.id}`}
                aria-label={`Trả thanh gỗ ${p.num}/${p.den} m trên cầu về bàn gỗ`}
                className="tactile-btn min-h-[44px] px-3.5 rounded-xl bg-[#FFFDF7]/95 hover:bg-amber-100 border-2 border-[#5C3A21] shadow-[0_2px_0_#5C3A21] text-[#3B2314] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Trả thanh {p.num}/{p.den} m về bàn</span>
              </button>
            ))}

            {level.kind === 'multiply_natural' && state.supplyPlacedCount > 0 && (
              <button
                type="button"
                onClick={onReturnSupplyPlank}
                data-testid="bridge-return-supply-btn"
                aria-label="Trả 1 tấm ván 2/5 m trên cầu về kho"
                className="tactile-btn min-h-[44px] px-3.5 rounded-xl bg-[#FFFDF7]/95 hover:bg-amber-100 border-2 border-[#5C3A21] shadow-[0_2px_0_#5C3A21] text-[#3B2314] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Trên cầu: {state.supplyPlacedCount} tấm ({state.supplyPlacedCount * 2}/5 m) · Chạm trả 1 tấm
                </span>
              </button>
            )}

            {level.kind === 'area_grid' && state.areaGrid.placedOnBridge && (
              <button
                type="button"
                onClick={onReturnAreaBoard}
                data-testid="bridge-return-area-btn"
                aria-label="Trả tấm ván diện tích trên cầu về lưới vuông"
                className="tactile-btn min-h-[44px] px-3.5 rounded-xl bg-[#FFFDF7]/95 hover:bg-amber-100 border-2 border-[#5C3A21] shadow-[0_2px_0_#5C3A21] text-[#3B2314] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Trả tấm ván {areaNum}/{areaDen} m² về lưới</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
