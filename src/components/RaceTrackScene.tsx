import { Volume2, VolumeX, Flag, Wrench } from 'lucide-react';
import { getRaceLevel, type SortCarSpec } from '../game/raceLevels';
import type { CompareGate, RaceState } from '../game/raceLogic';

export type RaceCarPhase = 'idle' | 'racing' | 'rev_fail';

interface RaceTrackSceneProps {
  state: RaceState;
  carPhase: RaceCarPhase;
  message: string;
  isErrorTone: boolean;
  isSpeaking: boolean;
  onToggleSpeak: () => void;
}

function MiniRaceCarSvg({
  x,
  y,
  bodyColor = '#EF4444',
  stripeColor = '#FDE047',
  badgeText,
  badgePlacement = 'top',
  scale = 1,
}: {
  x: number;
  y: number;
  bodyColor?: string;
  stripeColor?: string;
  badgeText?: string;
  badgePlacement?: 'top' | 'right';
  scale?: number;
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Ground shadow */}
      <ellipse cx="44" cy="36" rx="40" ry="6" fill="rgba(15,23,42,0.28)" />
      {/* Rear spoiler */}
      <path d="M2 12 L14 10 L18 20 L6 20 Z" fill="#1E293B" />
      <rect x="0" y="8" width="16" height="4.5" rx="2" fill={stripeColor} />
      {/* Car body */}
      <path
        d="M10 20 C14 11 26 9 42 9 L62 12 C74 14 84 18 88 24 C90 27 88 32 82 32 L10 32 C6 32 6 24 10 20 Z"
        fill={bodyColor}
        stroke="#0F172A"
        strokeWidth="2"
      />
      {/* Racing stripe */}
      <path d="M12 22 L84 22 L86 26 L10 26 Z" fill={stripeColor} opacity="0.95" />
      {/* Cockpit canopy & helmet */}
      <path d="M30 12 C34 5 52 5 59 13 Z" fill="#E0F2FE" stroke="#0F172A" strokeWidth="1.8" />
      <circle cx="43" cy="11" r="4.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.4" />
      <path d="M44 9.5 L47.5 10.5 L44 12 Z" fill="#0284C7" />
      {/* Headlight */}
      <ellipse cx="83" cy="24" rx="3.5" ry="2.2" fill="#FEF08A" />
      {/* Wheels */}
      <circle cx="23" cy="32" r="8.5" fill="#0F172A" />
      <circle cx="23" cy="32" r="4" fill="#CBD5E1" />
      <circle cx="70" cy="32" r="8.5" fill="#0F172A" />
      <circle cx="70" cy="32" r="4" fill="#CBD5E1" />
      {/* Optional fraction number plate */}
      {badgeText && badgePlacement === 'top' && (
        <g transform="translate(20, -23)">
          <rect
            x="0"
            y="0"
            width="48"
            height="21"
            rx="7"
            fill="#FFFBEB"
            stroke="#0F172A"
            strokeWidth="1.8"
          />
          <text
            x="24"
            y="14.5"
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="800"
            fill="#0F172A"
            fontFamily="Baloo 2, Nunito, sans-serif"
          >
            {badgeText}
          </text>
        </g>
      )}
      {badgeText && badgePlacement === 'right' && (
        <g transform="translate(96, 8)">
          <rect
            x="0"
            y="0"
            width="56"
            height="24"
            rx="7"
            fill="#FFFBEB"
            stroke="#0F172A"
            strokeWidth="1.8"
          />
          <text
            x="28"
            y="16.5"
            textAnchor="middle"
            fontSize="13.5"
            fontWeight="800"
            fill="#0F172A"
            fontFamily="Baloo 2, Nunito, sans-serif"
          >
            {badgeText}
          </text>
        </g>
      )}
    </g>
  );
}

function EnergyGateSvg({
  x,
  y,
  height = 96,
  label,
  unlocked,
  highlight,
  testId,
}: {
  x: number;
  y: number;
  height?: number;
  label: string;
  unlocked: boolean;
  highlight?: boolean;
  testId?: string;
}) {
  const pillarFill = unlocked ? '#10B981' : highlight ? '#F59E0B' : '#0284C7';
  const beamFill = unlocked ? 'rgba(16,185,129,0.24)' : 'rgba(56,189,248,0.22)';
  const beamHeight = Math.max(48, height - 16);
  const pillarHeight = Math.max(56, height - 8);
  return (
    <g transform={`translate(${x}, ${y})`} data-testid={testId}>
      <rect
        x="8"
        y="12"
        width="76"
        height={beamHeight}
        rx="8"
        fill={beamFill}
        stroke={pillarFill}
        strokeWidth="2.2"
        strokeDasharray={unlocked ? undefined : '5 4'}
      />
      <rect
        x="2"
        y="8"
        width="9"
        height={pillarHeight}
        rx="4"
        fill={pillarFill}
        stroke="#0F172A"
        strokeWidth="1.6"
      />
      <rect
        x="81"
        y="8"
        width="9"
        height={pillarHeight}
        rx="4"
        fill={pillarFill}
        stroke="#0F172A"
        strokeWidth="1.6"
      />
      <rect
        x="-6"
        y="-10"
        width="104"
        height="25"
        rx="8"
        fill="#0F172A"
        stroke={pillarFill}
        strokeWidth="2"
      />
      <text
        x="46"
        y="7"
        textAnchor="middle"
        fontSize="12.5"
        fontWeight="800"
        fill={unlocked ? '#6EE7B7' : '#F8FAFC'}
        fontFamily="Baloo 2, Nunito, sans-serif"
      >
        {unlocked ? `✓ ${label}` : label}
      </text>
    </g>
  );
}

interface TrackGeometry {
  laneCount: 1 | 2 | 3;
  vbWidth: number;
  vbHeight: number;
  skyHeight: number;
  roadTop: number;
  roadBottom: number;
}

function getTrackGeometry(isDualLane: boolean, isSortCars: boolean): TrackGeometry {
  if (isSortCars) {
    // 3-lane track (Lap 8): Sky+Hills = 42px (15.9% of 264), Road = 198px (66px/lane)
    return {
      laneCount: 3,
      vbWidth: 1120,
      vbHeight: 264,
      skyHeight: 42,
      roadTop: 52,
      roadBottom: 250,
    };
  }
  if (isDualLane) {
    // 2-lane track (Laps 4, 6): Sky+Hills = 38px (16.1% of 236), Road = 174px (87px/lane)
    return {
      laneCount: 2,
      vbWidth: 1120,
      vbHeight: 236,
      skyHeight: 38,
      roadTop: 48,
      roadBottom: 222,
    };
  }
  // 1-lane track (Laps 1, 2, 3, 5, 7, 9): Sky+Hills = 34px (17% of 200), Road = 142px
  return {
    laneCount: 1,
    vbWidth: 1120,
    vbHeight: 200,
    skyHeight: 34,
    roadTop: 44,
    roadBottom: 186,
  };
}

export function RaceTrackScene({
  state,
  carPhase,
  message,
  isErrorTone,
  isSpeaking,
  onToggleSpeak,
}: RaceTrackSceneProps) {
  const spec = getRaceLevel(state.levelId);
  const isDualLane = spec.kind === 'compare_same_den' || spec.kind === 'compare_diff_den';
  const isThreeGates = spec.kind === 'compare_one_seq';
  const isReciprocalGate =
    spec.kind === 'reciprocal_gate' || (spec.kind === 'finale_two_step' && state.finaleStep === 2);
  const isSortCars = spec.kind === 'sort_three_cars';

  const geo = getTrackGeometry(isDualLane, isSortCars);
  const roadHeight = geo.roadBottom - geo.roadTop;
  const roadMidY = geo.roadTop + roadHeight / 2;

  const carAnimClass =
    carPhase === 'racing'
      ? 'race-car-rocket'
      : carPhase === 'rev_fail'
        ? 'race-car-rev-fail'
        : 'race-car-idle';

  // 2-lane coordinates (each lane 87px tall: Lane A = 48..135, Lane B = 135..222)
  const laneAHeight = roadHeight / 2;
  const laneBTop = geo.roadTop + laneAHeight;
  const dualLaneCarY = state.selectedLane === 'B' ? laneBTop + 31 : geo.roadTop + 31;

  // 3-lane coordinates (each lane 66px tall: 52..118, 118..184, 184..250)
  const sortLaneHeight = roadHeight / 3;

  const reciprocalReady =
    spec.expectedReciprocal &&
    state.reciprocalNum === spec.expectedReciprocal.num &&
    state.reciprocalDen === spec.expectedReciprocal.den;

  const carMap = new Map<string, SortCarSpec>();
  (spec.sortCars ?? []).forEach((c) => carMap.set(c.id, c));

  const compareGates: Array<{ key: CompareGate; label: string; x: number; testId: string }> = [
    { key: '<1', label: 'Bé hơn 1', x: 330, testId: 'track-gate-lt1' },
    { key: '=1', label: 'Bằng 1', x: 545, testId: 'track-gate-eq1' },
    { key: '>1', label: 'Lớn hơn 1', x: 760, testId: 'track-gate-gt1' },
  ];

  let singleCarBadge = '';
  if (spec.kind === 'simplify_bar' || (spec.kind === 'finale_two_step' && state.finaleStep === 1)) {
    singleCarBadge = `${state.currentFraction.num}/${state.currentFraction.den}`;
  } else if (spec.kind === 'inspection_board') {
    singleCarBadge =
      state.inspectionNum !== null && state.inspectionDen !== null
        ? `${state.inspectionNum}/${state.inspectionDen}`
        : '?/?';
  } else if (isReciprocalGate) {
    singleCarBadge =
      state.reciprocalNum !== null && state.reciprocalDen !== null
        ? `${state.reciprocalNum}/${state.reciprocalDen}`
        : '?/?';
  } else if (isThreeGates) {
    const activeCard = spec.compareOneCards?.[state.compareOneIndex];
    singleCarBadge = activeCard ? `${activeCard.fraction.num}/${activeCard.fraction.den}` : '3/3 ✓';
  }

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-sky-300/90 shadow-md bg-[#334155] flex flex-col">
      {/* Technician Speech Banner (with Lap Badge moved cleanly beside "Nghe" button) */}
      <div className="relative z-10 flex items-center gap-2.5 px-3 py-1.5 bg-white/95 border-b border-sky-200/90 shrink-0">
        <div
          className={`flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl shrink-0 border-2 ${
            isErrorTone
              ? 'bg-amber-100 border-amber-400 text-amber-800'
              : 'bg-sky-100 border-sky-400 text-sky-800'
          }`}
          aria-hidden="true"
        >
          <Wrench className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-sky-700">
              Kỹ thuật viên Đường Đua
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
            data-testid="race-technician-speech"
          >
            {message}
          </p>
        </div>

        {/* Lap progress badge moved out of SVG corner so ĐÍCH sign is never overlapped */}
        <div
          data-testid="race-lap-badge"
          className="hidden sm:flex items-center gap-1.5 bg-slate-900 text-amber-300 border border-slate-700 px-2.5 h-9 rounded-xl text-xs font-display font-extrabold shrink-0 tabular-nums"
        >
          <Flag className="w-3.5 h-3.5 text-amber-300" />
          <span>Vòng {spec.id}/9</span>
        </div>

        <button
          type="button"
          onClick={onToggleSpeak}
          aria-label={isSpeaking ? 'Dừng đọc hướng dẫn' : 'Nghe đọc hướng dẫn tiếng Việt'}
          title={isSpeaking ? 'Dừng đọc' : 'Đọc tiếng Việt'}
          data-testid="race-speak-btn"
          className={`tactile-btn min-w-[44px] min-h-[40px] px-2.5 rounded-xl border-2 flex items-center justify-center gap-1.5 font-extrabold text-xs shrink-0 cursor-pointer ${
            isSpeaking
              ? 'bg-sky-600 text-white border-sky-800 shadow-sm'
              : 'bg-sky-50 text-sky-900 border-sky-300 hover:bg-sky-100'
          }`}
        >
          {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span className="hidden sm:inline">{isSpeaking ? 'Dừng' : 'Nghe'}</span>
        </button>
      </div>

      {/* Adaptive Coastal Ratio Racetrack SVG — uses meet so 100% of lanes, curbs & cars are always visible */}
      <div
        className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden bg-[linear-gradient(180deg,#38BDF8_0%,#38BDF8_24%,#334155_24%,#334155_80%,#FCD34D_80%,#FCD34D_100%)]"
        data-testid="race-track-container"
      >
        <svg
          viewBox={`0 0 ${geo.vbWidth} ${geo.vbHeight}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block"
          role="img"
          aria-label="Trường Đua Tỉ Lệ Vịnh Biển Nắng Vàng"
          data-testid="race-track-svg"
          data-lanes={geo.laneCount}
        >
          <defs>
            <linearGradient id="raceSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="65%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
            <linearGradient id="raceSeaGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="50%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
            <linearGradient id="raceAsphaltGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
            <pattern id="checkerFinish" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="6" height="6" fill="#FFFFFF" />
              <rect x="6" width="6" height="6" fill="#0F172A" />
              <rect y="6" width="6" height="6" fill="#0F172A" />
              <rect x="6" y="6" width="6" height="6" fill="#FFFFFF" />
            </pattern>
            <pattern id="curbStripe" width="28" height="7" patternUnits="userSpaceOnUse">
              <rect width="14" height="7" fill="#EF4444" />
              <rect x="14" width="14" height="7" fill="#FFFFFF" />
            </pattern>
          </defs>

          {/* Compact Sky + Coastal Hills Strip (16-17% of viewBox height) */}
          <rect x="0" y="0" width={geo.vbWidth} height={geo.skyHeight} fill="url(#raceSkyGrad)" />

          {/* Sun & fluffy clouds */}
          <circle cx="825" cy={geo.skyHeight * 0.44} r="10" fill="#FDE047" opacity="0.96" />
          <circle cx="825" cy={geo.skyHeight * 0.44} r="15" fill="#FEF08A" opacity="0.34" />
          <g fill="#FFFFFF" opacity="0.9">
            <ellipse cx="180" cy={geo.skyHeight * 0.38} rx="26" ry="6" />
            <ellipse cx="202" cy={geo.skyHeight * 0.34} rx="18" ry="5" />
            <ellipse cx="545" cy={geo.skyHeight * 0.36} rx="30" ry="6" />
            <ellipse cx="570" cy={geo.skyHeight * 0.32} rx="18" ry="5" />
          </g>

          {/* Slim Sunny Hills & Coastal Bay */}
          <path
            d={`M0 ${geo.skyHeight - 6} Q170 ${geo.skyHeight - 24} 340 ${geo.skyHeight - 9} T700 ${geo.skyHeight - 13} T1120 ${geo.skyHeight - 8} L1120 ${geo.skyHeight + 2} L0 ${geo.skyHeight + 2} Z`}
            fill="#34D399"
          />
          <path
            d={`M0 ${geo.skyHeight - 3} Q250 ${geo.skyHeight - 16} 490 ${geo.skyHeight - 5} T930 ${geo.skyHeight - 9} L1120 ${geo.skyHeight - 4} L1120 ${geo.skyHeight + 2} L0 ${geo.skyHeight + 2} Z`}
            fill="#10B981"
          />
          <rect
            x="0"
            y={geo.skyHeight - 7}
            width={geo.vbWidth}
            height="7"
            fill="url(#raceSeaGrad)"
            opacity="0.82"
          />
          <polygon
            points={`804,${geo.skyHeight - 7} 804,${geo.skyHeight - 16} 813,${geo.skyHeight - 8}`}
            fill="#FFFFFF"
          />
          <polygon
            points={`395,${geo.skyHeight - 6} 395,${geo.skyHeight - 14} 403,${geo.skyHeight - 7}`}
            fill="#FEF9C3"
          />

          {/* Top coastal strip & red-white racing curb */}
          <rect x="0" y={geo.skyHeight} width={geo.vbWidth} height="4" fill="#FDE68A" />
          <rect x="0" y={geo.skyHeight + 4} width={geo.vbWidth} height="6" fill="url(#curbStripe)" />

          {/* Main Asphalt Racetrack Surface */}
          <rect
            x="0"
            y={geo.roadTop}
            width={geo.vbWidth}
            height={roadHeight}
            fill="url(#raceAsphaltGrad)"
          />

          {/* Bottom red-white racing curb & sandy shoulder */}
          <rect x="0" y={geo.roadBottom} width={geo.vbWidth} height="7" fill="url(#curbStripe)" />
          <rect
            x="0"
            y={geo.roadBottom + 7}
            width={geo.vbWidth}
            height={geo.vbHeight - geo.roadBottom - 7}
            fill="#FCD34D"
          />

          {/* ================================================================= */}
          {/* 2-LANE LAYOUT (Laps 4 & 6)                                        */}
          {/* ================================================================= */}
          {isDualLane && (
            <>
              {/* Center lane divider */}
              <line
                x1="28"
                y1={laneBTop}
                x2="1010"
                y2={laneBTop}
                stroke="#F8FAFC"
                strokeWidth="3"
                strokeDasharray="20 14"
                opacity="0.88"
              />
              {/* Lane A highlight */}
              <rect
                x="18"
                y={geo.roadTop + 2}
                width="992"
                height={laneAHeight - 4}
                fill={state.selectedLane === 'A' ? 'rgba(56,189,248,0.24)' : 'rgba(56,189,248,0.05)'}
                data-testid="track-lane-A"
              />
              {/* Lane B highlight */}
              <rect
                x="18"
                y={laneBTop + 2}
                width="992"
                height={laneAHeight - 4}
                fill={state.selectedLane === 'B' ? 'rgba(251,146,60,0.24)' : 'rgba(251,146,60,0.05)'}
                data-testid="track-lane-B"
              />
              {/* Lane A Label Card */}
              <g
                transform={`translate(268, ${geo.roadTop + (laneAHeight - 30) / 2})`}
                data-testid="track-badge-lane-A"
              >
                <rect
                  width="176"
                  height="30"
                  rx="9"
                  fill="rgba(15,23,42,0.84)"
                  stroke="#38BDF8"
                  strokeWidth="2"
                />
                <text
                  x="88"
                  y="20"
                  textAnchor="middle"
                  fontSize="14.5"
                  fontWeight="800"
                  fill="#E0F2FE"
                  fontFamily="Baloo 2, Nunito, sans-serif"
                >
                  {spec.laneA?.label}:{' '}
                  {state.laneASynced && spec.syncMultiplier
                    ? `${spec.laneA!.fraction.num * spec.syncMultiplier}/${spec.laneA!.fraction.den * spec.syncMultiplier}`
                    : `${spec.laneA?.fraction.num}/${spec.laneA?.fraction.den}`}
                </text>
              </g>
              {/* Lane B Label Card */}
              <g
                transform={`translate(268, ${laneBTop + (laneAHeight - 30) / 2})`}
                data-testid="track-badge-lane-B"
              >
                <rect
                  width="176"
                  height="30"
                  rx="9"
                  fill="rgba(15,23,42,0.84)"
                  stroke="#FB923C"
                  strokeWidth="2"
                />
                <text
                  x="88"
                  y="20"
                  textAnchor="middle"
                  fontSize="14.5"
                  fontWeight="800"
                  fill="#FFEDD5"
                  fontFamily="Baloo 2, Nunito, sans-serif"
                >
                  {spec.laneB?.label}: {spec.laneB?.fraction.num}/{spec.laneB?.fraction.den}
                </text>
              </g>
            </>
          )}

          {/* ================================================================= */}
          {/* 3-LANE STARTING GRID (Lap 8)                                      */}
          {/* ================================================================= */}
          {isSortCars && (
            <>
              <line
                x1="28"
                y1={geo.roadTop + sortLaneHeight}
                x2="1010"
                y2={geo.roadTop + sortLaneHeight}
                stroke="#F8FAFC"
                strokeWidth="2.4"
                strokeDasharray="18 14"
                opacity="0.78"
              />
              <line
                x1="28"
                y1={geo.roadTop + sortLaneHeight * 2}
                x2="1010"
                y2={geo.roadTop + sortLaneHeight * 2}
                stroke="#F8FAFC"
                strokeWidth="2.4"
                strokeDasharray="18 14"
                opacity="0.78"
              />
              {[
                { idx: 0, label: 'Ô 1 · Bé nhất', laneLabel: 'Làn 1 · Bé nhất', accent: '#38BDF8' },
                { idx: 1, label: 'Ô 2 · Ở giữa', laneLabel: 'Làn 2 · Ở giữa', accent: '#FB923C' },
                { idx: 2, label: 'Ô 3 · Lớn nhất', laneLabel: 'Làn 3 · Lớn nhất', accent: '#FACC15' },
              ].map((slot) => {
                const laneTop = geo.roadTop + slot.idx * sortLaneHeight;
                const boxY = laneTop + (sortLaneHeight - 40) / 2;
                return (
                  <g key={slot.idx} data-testid={`track-sort-lane-${slot.idx + 1}`}>
                    {/* Starting grid box */}
                    <rect
                      x="22"
                      y={boxY}
                      width="178"
                      height="40"
                      rx="9"
                      fill="rgba(255,255,255,0.09)"
                      stroke="#94A3B8"
                      strokeWidth="1.6"
                      strokeDasharray="6 4"
                    />
                    {!state.podiumSlots[slot.idx] && (
                      <text
                        x="111"
                        y={boxY + 25}
                        textAnchor="middle"
                        fontSize="13.5"
                        fontWeight="800"
                        fill="#E2E8F0"
                        fontFamily="Baloo 2, Nunito, sans-serif"
                      >
                        {slot.label}
                      </text>
                    )}
                    {/* Right-of-start lane badge */}
                    <g transform={`translate(244, ${laneTop + (sortLaneHeight - 28) / 2})`}>
                      <rect
                        width="148"
                        height="28"
                        rx="8"
                        fill="rgba(15,23,42,0.75)"
                        stroke={slot.accent}
                        strokeWidth="1.6"
                      />
                      <text
                        x="74"
                        y="18.5"
                        textAnchor="middle"
                        fontSize="12.5"
                        fontWeight="800"
                        fill="#F8FAFC"
                        fontFamily="Baloo 2, Nunito, sans-serif"
                      >
                        {slot.laneLabel}
                      </text>
                    </g>
                  </g>
                );
              })}
            </>
          )}

          {/* 1-Lane center dashed road line */}
          {!isDualLane && !isSortCars && (
            <line
              x1="40"
              y1={roadMidY}
              x2="1005"
              y2={roadMidY}
              stroke="#F8FAFC"
              strokeWidth="2.8"
              strokeDasharray="24 18"
              opacity="0.65"
            />
          )}

          {/* Start Line */}
          <rect x="210" y={geo.roadTop} width="6" height={roadHeight} fill="#F8FAFC" opacity="0.92" />

          {/* Checkered Finish Line & Unobstructed ĐÍCH Sign */}
          <rect x="1014" y={geo.roadTop} width="28" height={roadHeight} fill="url(#checkerFinish)" />
          <g data-testid="track-finish-sign">
            <line
              x1="1018"
              y1="28"
              x2="1018"
              y2={geo.roadTop}
              stroke="#0F172A"
              strokeWidth="3"
            />
            <line
              x1="1038"
              y1="28"
              x2="1038"
              y2={geo.roadTop}
              stroke="#0F172A"
              strokeWidth="3"
            />
            <rect
              x="1000"
              y="6"
              width="56"
              height="24"
              rx="7"
              fill="#0F172A"
              stroke="#FACC15"
              strokeWidth="2.2"
            />
            <text
              x="1028"
              y="22.5"
              textAnchor="middle"
              fontSize="13"
              fontWeight="900"
              fill="#FDE047"
              fontFamily="Baloo 2, Nunito, sans-serif"
            >
              ĐÍCH
            </text>
          </g>

          {/* Lap 5: 3 Energy Gates cleanly centered inside the 142px road */}
          {isThreeGates &&
            compareGates.map((g) => (
              <EnergyGateSvg
                key={g.key}
                x={g.x}
                y={geo.roadTop + 23}
                height={102}
                label={g.label}
                unlocked={state.openedGates.includes(g.key)}
                highlight={false}
                testId={g.testId}
              />
            ))}

          {/* Lap 7 & Lap 9 Step 2: Reciprocal Gate */}
          {isReciprocalGate && spec.lockFraction && (
            <EnergyGateSvg
              x={668}
              y={geo.roadTop + 23}
              height={102}
              label={
                reciprocalReady
                  ? `MỞ ${spec.expectedReciprocal!.num}/${spec.expectedReciprocal!.den}`
                  : `KHÓA ${spec.lockFraction.num}/${spec.lockFraction.den}`
              }
              unlocked={Boolean(reciprocalReady)}
              highlight={!reciprocalReady}
              testId="track-reciprocal-gate"
            />
          )}

          {/* Mini Race Car(s) */}
          {isSortCars ? (
            <g className={carAnimClass}>
              {state.podiumSlots.map((carId, idx) => {
                if (!carId) return null;
                const car = carMap.get(carId);
                if (!car) return null;
                const laneTop = geo.roadTop + idx * sortLaneHeight;
                const yPos = laneTop + (sortLaneHeight - 33) / 2;
                return (
                  <MiniRaceCarSvg
                    key={car.id}
                    x={32}
                    y={yPos}
                    bodyColor={car.color}
                    stripeColor={car.accent}
                    badgeText={`${car.fraction.num}/${car.fraction.den}`}
                    badgePlacement="right"
                    scale={0.84}
                  />
                );
              })}
            </g>
          ) : (
            <g className={carAnimClass}>
              <MiniRaceCarSvg
                x={82}
                y={isDualLane ? dualLaneCarY : roadMidY - 12}
                bodyColor={spec.id === 9 ? '#F59E0B' : '#EF4444'}
                stripeColor={spec.id === 9 ? '#FEF08A' : '#38BDF8'}
                badgeText={singleCarBadge || undefined}
                badgePlacement="top"
                scale={isDualLane ? 0.96 : 1.05}
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
