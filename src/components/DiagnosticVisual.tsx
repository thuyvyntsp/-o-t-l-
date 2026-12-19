import type { DiagnosticVisualType } from '../data/diagnosticQuestions';

interface DiagnosticVisualProps {
  visualType: DiagnosticVisualType;
}

/**
 * Renders inline fractions (e.g. "3/5") as crisp stacked fraction bars
 * while preserving exact readable Vietnamese text for screen readers.
 */
export function DiagnosticMathText({
  text,
  fractionSize = 'md',
}: {
  text: string;
  fractionSize?: 'sm' | 'md' | 'lg';
}) {
  const parts = text.split(/(\b\d+\/\d+\b)/g);

  const sizeMap = {
    sm: { num: 'text-sm leading-none', bar: 'min-w-[20px] h-[2px] my-[2px]' },
    md: { num: 'text-lg sm:text-xl leading-none', bar: 'min-w-[26px] h-[2.5px] my-[3px]' },
    lg: { num: 'text-xl sm:text-2xl leading-none', bar: 'min-w-[30px] h-[3px] my-[3px]' },
  };
  const cfg = sizeMap[fractionSize];

  return (
    <span className="inline">
      {parts.map((part, idx) => {
        const match = /^(\d+)\/(\d+)$/.exec(part);
        if (!match) {
          return <span key={idx}>{part}</span>;
        }
        const [, num, den] = match;
        return (
          <span
            key={idx}
            className="inline-flex flex-col items-center justify-center align-middle mx-1 font-display font-extrabold tabular-nums"
            aria-label={`${num} phần ${den}`}
          >
            <span className={cfg.num}>{num}</span>
            <span className={`block w-full rounded-full bg-current ${cfg.bar}`} aria-hidden="true" />
            <span className={cfg.num}>{den}</span>
          </span>
        );
      })}
    </span>
  );
}

function FractionStripSvg({
  total,
  shaded,
  fillColor,
  strokeColor,
  ariaLabel,
}: {
  total: number;
  shaded: number;
  fillColor: string;
  strokeColor: string;
  ariaLabel: string;
}) {
  const width = 420;
  const height = 96;
  const padX = 16;
  const padY = 16;
  const barW = width - padX * 2;
  const barH = height - padY * 2;
  const cellW = barW / total;
  const clipId = `strip-clip-${total}-${shaded}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[420px] h-auto"
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={padX} y={padY} width={barW} height={barH} rx={12} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x={padX} y={padY} width={barW} height={barH} fill="#FFFDF7" />
        {Array.from({ length: total }).map((_, i) => {
          const x = padX + i * cellW;
          const isShaded = i < shaded;
          return (
            <g key={i}>
              <rect
                x={x}
                y={padY}
                width={cellW}
                height={barH}
                fill={isShaded ? fillColor : '#FFFBF2'}
              />
              {isShaded && (
                <rect
                  x={x + 6}
                  y={padY + 6}
                  width={cellW - 12}
                  height={10}
                  rx={5}
                  fill="#FFFFFF"
                  opacity={0.28}
                />
              )}
              {i > 0 && (
                <line
                  x1={x}
                  y1={padY}
                  x2={x}
                  y2={padY + barH}
                  stroke={strokeColor}
                  strokeWidth={2.5}
                />
              )}
            </g>
          );
        })}
      </g>
      <rect
        x={padX}
        y={padY}
        width={barW}
        height={barH}
        rx={12}
        fill="none"
        stroke={strokeColor}
        strokeWidth={3.5}
      />
    </svg>
  );
}

function EquivStripSvg({
  topTotal,
  topShaded,
  bottomTotal,
  ariaLabel,
}: {
  topTotal: number;
  topShaded: number;
  bottomTotal: number;
  ariaLabel: string;
}) {
  const width = 420;
  const barW = 340;
  const startX = 24;
  const barH = 38;
  const topY = 12;
  const botY = 74;

  return (
    <svg
      viewBox={`0 0 ${width} 126`}
      className="w-full max-w-[420px] h-auto"
      role="img"
      aria-label={ariaLabel}
    >
      {/* Top strip */}
      {Array.from({ length: topTotal }).map((_, i) => (
        <rect
          key={`t-${i}`}
          x={startX + (i * barW) / topTotal}
          y={topY}
          width={barW / topTotal}
          height={barH}
          fill={i < topShaded ? '#10B981' : '#FFFDF7'}
          stroke="#1E293B"
          strokeWidth={2.4}
        />
      ))}
      <text
        x={startX + barW + 14}
        y={topY + 25}
        fill="#3B2314"
        fontSize="18"
        fontWeight="800"
        fontFamily="Baloo 2, sans-serif"
      >
        {topShaded}/{topTotal}
      </text>

      {/* Subtle equal guide arrows */}
      <line
        x1={startX + (topShaded * barW) / topTotal}
        y1={topY + barH + 2}
        x2={startX + (topShaded * barW) / topTotal}
        y2={botY - 2}
        stroke="#0F766E"
        strokeWidth={2.5}
        strokeDasharray="4 4"
      />

      {/* Bottom strip with ? parts */}
      {Array.from({ length: bottomTotal }).map((_, i) => (
        <rect
          key={`b-${i}`}
          x={startX + (i * barW) / bottomTotal}
          y={botY}
          width={barW / bottomTotal}
          height={barH}
          fill="#F8FAFC"
          stroke="#475569"
          strokeWidth={2}
        />
      ))}
      <text
        x={startX + barW + 14}
        y={botY + 25}
        fill="#0F766E"
        fontSize="18"
        fontWeight="800"
        fontFamily="Baloo 2, sans-serif"
      >
        ?/{bottomTotal}
      </text>
    </svg>
  );
}

function PlankRectSvg({
  lengthLabel,
  widthLabel,
}: {
  lengthLabel: string;
  widthLabel: string;
}) {
  return (
    <svg
      viewBox="0 0 432 132"
      className="w-full max-w-[420px] h-auto"
      role="img"
      aria-label={`Tấm ván hình chữ nhật dài ${lengthLabel}, rộng ${widthLabel}`}
    >
      {/* Plank wood body */}
      <rect
        x={52}
        y={38}
        width={260}
        height={72}
        rx={8}
        fill="#D97706"
        stroke="#5C3A21"
        strokeWidth={3.5}
      />
      {/* Wood grain lines */}
      <line x1={64} y1={56} x2={300} y2={56} stroke="#92400E" strokeWidth={1.6} opacity={0.45} />
      <line x1={64} y1={76} x2={300} y2={76} stroke="#92400E" strokeWidth={1.6} opacity={0.35} />
      <line x1={64} y1={94} x2={300} y2={94} stroke="#92400E" strokeWidth={1.6} opacity={0.4} />
      {/* Center question mark */}
      <text
        x={182}
        y={82}
        textAnchor="middle"
        fill="#FFFBEB"
        fontSize="24"
        fontWeight="800"
        fontFamily="Baloo 2, sans-serif"
      >
        ? m²
      </text>

      {/* Top length dimension line */}
      <line x1={52} y1={20} x2={312} y2={20} stroke="#3B2314" strokeWidth={2} />
      <line x1={52} y1={14} x2={52} y2={26} stroke="#3B2314" strokeWidth={2} />
      <line x1={312} y1={14} x2={312} y2={26} stroke="#3B2314" strokeWidth={2} />
      <rect x={136} y={5} width={92} height={26} rx={6} fill="#FFF8EB" />
      <text
        x={182}
        y={24}
        textAnchor="middle"
        fill="#3B2314"
        fontSize="16"
        fontWeight="800"
        fontFamily="Baloo 2, sans-serif"
      >
        Dài {lengthLabel}
      </text>

      {/* Right width dimension line */}
      <line x1={330} y1={38} x2={330} y2={110} stroke="#3B2314" strokeWidth={2} />
      <line x1={324} y1={38} x2={336} y2={38} stroke="#3B2314" strokeWidth={2} />
      <line x1={324} y1={110} x2={336} y2={110} stroke="#3B2314" strokeWidth={2} />
      <text
        x={344}
        y={68}
        fill="#3B2314"
        fontSize="13.5"
        fontWeight="700"
        fontFamily="Nunito, sans-serif"
      >
        Rộng
      </text>
      <text
        x={344}
        y={88}
        fill="#3B2314"
        fontSize="16"
        fontWeight="800"
        fontFamily="Baloo 2, sans-serif"
      >
        {widthLabel}
      </text>
    </svg>
  );
}

function PizzaStorySvg() {
  const cx = 105;
  const cy = 62;
  const r = 48;
  const total = 5;
  const slices = Array.from({ length: total }).map((_, i) => {
    const startAngle = (-90 + (360 / total) * i) * (Math.PI / 180);
    const endAngle = (-90 + (360 / total) * (i + 1)) * (Math.PI / 180);
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
    return path;
  });

  return (
    <svg
      viewBox="0 0 380 124"
      className="w-full max-w-[360px] h-auto"
      role="img"
      aria-label="Chiếc bánh pizza chia thành 5 phần bằng nhau: sáng bán 2 phần, chiều bán 1 phần"
    >
      <circle cx={cx} cy={cy} r={r + 5} fill="#B45309" stroke="#5C3A21" strokeWidth={2.5} />
      {slices.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="#FDE68A"
          stroke="#5C3A21"
          strokeWidth={2.2}
        />
      ))}
      <text
        x={190}
        y={42}
        fill="#3B2314"
        fontSize="14"
        fontWeight="800"
        fontFamily="Nunito, sans-serif"
      >
        1 chiếc bánh pizza nguyên
      </text>
      <text
        x={190}
        y={68}
        fill="#B45309"
        fontSize="14"
        fontWeight="700"
        fontFamily="Nunito, sans-serif"
      >
        • Sáng bán: 2/5 cái bánh
      </text>
      <text
        x={190}
        y={92}
        fill="#B45309"
        fontSize="14"
        fontWeight="700"
        fontFamily="Nunito, sans-serif"
      >
        • Chiều bán: 1/5 cái bánh
      </text>
    </svg>
  );
}

function CakeStorySvg() {
  return (
    <svg
      viewBox="0 0 380 100"
      className="w-full max-w-[380px] h-auto"
      role="img"
      aria-label="Ổ bánh ngọt chia 7 phần bằng nhau: sáng ăn 2 phần, chiều ăn 1 phần"
    >
      <rect x={24} y={24} width={332} height={44} rx={10} fill="#FDE68A" stroke="#5C3A21" strokeWidth={3} />
      {Array.from({ length: 6 }).map((_, i) => (
        <line
          key={i}
          x1={24 + ((i + 1) * 332) / 7}
          y1={24}
          x2={24 + ((i + 1) * 332) / 7}
          y2={68}
          stroke="#5C3A21"
          strokeWidth={2}
        />
      ))}
      <text
        x={190}
        y={90}
        textAnchor="middle"
        fill="#5C3A21"
        fontSize="13.5"
        fontWeight="700"
        fontFamily="Nunito, sans-serif"
      >
        1 ổ bánh nguyên · Sáng ăn 2/7 · Chiều ăn 1/7
      </text>
    </svg>
  );
}

function FruitCrateSvg({
  total,
  fractionLabel,
  fruitName,
  color,
}: {
  total: number;
  fractionLabel: string;
  fruitName: string;
  color: string;
}) {
  return (
    <svg
      viewBox="0 0 380 96"
      className="w-full max-w-[380px] h-auto"
      role="img"
      aria-label={`Kho có ${total} ${fruitName}, lấy ${fractionLabel} số quả`}
    >
      <rect
        x={20}
        y={14}
        width={340}
        height={68}
        rx={16}
        fill="#FFFBF2"
        stroke="#8D5524"
        strokeWidth={2.5}
      />
      <circle cx={62} cy={48} r={20} fill={color} stroke="#5C3A21" strokeWidth={2.2} />
      <path d="M 62 28 Q 68 18 76 22 Q 70 30 62 28 Z" fill="#16A34A" stroke="#14532D" strokeWidth={1.5} />
      <text
        x={98}
        y={42}
        fill="#3B2314"
        fontSize="16"
        fontWeight="800"
        fontFamily="Baloo 2, sans-serif"
      >
        Tổng cộng: {total} {fruitName}
      </text>
      <text
        x={98}
        y={64}
        fill="#92400E"
        fontSize="14.5"
        fontWeight="700"
        fontFamily="Nunito, sans-serif"
      >
        Cần lấy: {fractionLabel} số {fruitName} = ? quả
      </text>
    </svg>
  );
}

export function DiagnosticVisual({ visualType }: DiagnosticVisualProps) {
  return (
    <div className="w-full flex items-center justify-center rounded-2xl bg-[#FFF8EB] border border-[#E7D2B6] px-3 py-2.5 sm:py-3">
      {visualType === 'bar_3_5' && (
        <FractionStripSvg
          total={5}
          shaded={3}
          fillColor="#F59E0B"
          strokeColor="#5C3A21"
          ariaLabel="Thanh hình chữ nhật chia làm 5 phần bằng nhau, đã tô màu 3 phần"
        />
      )}
      {visualType === 'bar_2_7' && (
        <FractionStripSvg
          total={7}
          shaded={2}
          fillColor="#0D9488"
          strokeColor="#1E293B"
          ariaLabel="Thanh hình chữ nhật chia làm 7 phần bằng nhau, đã tô màu 2 phần"
        />
      )}
      {visualType === 'pizza_story_2_5_1_5' && <PizzaStorySvg />}
      {visualType === 'cake_story_2_7_1_7' && <CakeStorySvg />}
      {visualType === 'equiv_2_3_to_9' && (
        <EquivStripSvg
          topTotal={3}
          topShaded={2}
          bottomTotal={9}
          ariaLabel="Hai băng giấy bằng nhau: băng trên tô 2 phần 3, băng dưới chia 9 phần bằng nhau"
        />
      )}
      {visualType === 'equiv_3_4_to_8' && (
        <EquivStripSvg
          topTotal={4}
          topShaded={3}
          bottomTotal={8}
          ariaLabel="Hai băng giấy bằng nhau: băng trên tô 3 phần 4, băng dưới chia 8 phần bằng nhau"
        />
      )}
      {visualType === 'plank_3_4_1_2' && (
        <PlankRectSvg lengthLabel="3/4 m" widthLabel="1/2 m" />
      )}
      {visualType === 'plank_2_5_1_3' && (
        <PlankRectSvg lengthLabel="2/5 m" widthLabel="1/3 m" />
      )}
      {visualType === 'oranges_24_take_3_4' && (
        <FruitCrateSvg
          total={24}
          fractionLabel="3/4"
          fruitName="quả cam"
          color="#F97316"
        />
      )}
      {visualType === 'strawberries_20_take_2_5' && (
        <FruitCrateSvg
          total={20}
          fractionLabel="2/5"
          fruitName="quả dâu"
          color="#F43F5E"
        />
      )}
    </div>
  );
}
