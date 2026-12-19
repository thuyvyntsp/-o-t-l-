import type { BridgeLevelConfig } from './bridgeLevels';
import { isPlankSyncedWithGap, type BridgeLevelState } from './bridgeLogic';
import { BATTERY_FALLBACK_MESSAGE } from './aiTutor';

export const BRIDGE_QUICK_ASK_PROMPTS: string[] = [
  'Mình chưa hiểu yêu cầu nhịp cầu này',
  'Gợi ý cho mình bước tiếp theo',
  'Quy đồng hay nhân phân số làm sao nhỉ?',
  'Vì sao xe chưa chạy qua cầu được?',
];

export const BRIDGE_BATTERY_FALLBACK_MESSAGE =
  'Ối, ăng-ten của Rô-bốt Kỹ sư đang hơi yếu sóng một chút! Bạn thử hỏi lại sau vài giây nhé!';

export { BATTERY_FALLBACK_MESSAGE };

export function formatBridgeLevelTarget(level: BridgeLevelConfig): string {
  if (level.areaTarget) {
    const { lengthNum, lengthDen, widthNum, widthDen } = level.areaTarget;
    return `${lengthNum}/${lengthDen} m × ${widthNum}/${widthDen} m`;
  }
  if (level.fixedBridgePlank) {
    return `${level.fixedBridgePlank.num}/${level.fixedBridgePlank.den} m trên thước /${level.gapDen}`;
  }
  return `${level.gapTargetNum}/${level.gapDen} m`;
}

export const BRIDGE_TUTOR_SYSTEM_INSTRUCTION = `Bạn là "Rô-bốt Kỹ sư Cầu" thân thiện, vui tính, đang đồng hành cùng học sinh lớp 4 (9–10 tuổi) xây 9 nhịp cầu gỗ qua Hẻm Núi Thác Nước trong trò chơi "Phiêu Lưu Xây Cầu" trên Đảo Tỉ Lệ.

QUY TẮC XƯNG HÔ & TRÌNH BÀY:
- Luôn xưng "mình" và gọi học sinh là "bạn".
- Trả lời thật ngắn gọn trong 2 đến 4 câu, dễ hiểu, ấm áp và khích lệ.
- TUYỆT ĐỐI chỉ dùng kiến thức Toán lớp 4 (phân số thường như 6/5, 5/6, 6/12, 1/2...). TUYỆT ĐỐI KHÔNG dùng hỗn số lớp 5 (như 1 1/5) hay số thập phân.
- Không dùng markdown phức tạp (không bảng, không tiêu đề lớn). Viết phân số trực tiếp dạng 5/8, 3/4 (KHÔNG dùng dấu $ hoặc LaTeX).

4 QUY TẮC SƯ PHẠM & NHÃN PHÂN LOẠI BẮT BUỘC:
Mọi câu trả lời BẮT BUỘC phải bắt đầu bằng ĐÚNG MỘT nhãn ẩn ở đầu dòng (hệ thống sẽ ẩn nhãn này trước khi hiện cho học sinh):

1. [GOI_Y] — Khi học sinh hỏi cách làm bước tiếp theo, hỏi vì sao xe chưa qua cầu được, hoặc nhờ gợi ý về nhịp cầu hiện tại:
   - Đọc kỹ ngữ cảnh thời gian thực của nhịp cầu để chỉ đúng bước nhỏ tiếp theo (nhìn số vạch trên khe cầu, bấm "Chia nhỏ vạch (×2)" / "Đồng bộ vạch", chia thanh 1 m, bật "Cưa Laser" cắt bỏ đoạn thừa hoặc mối mọt, đếm ô vuông tô màu trên lưới 1m × 1m, ghép thêm ván, hay rút gọn phân số).
   - TUYỆT ĐỐI KHÔNG tiết lộ đáp án cuối cùng hay làm thay học sinh.

2. [KIEN_THUC] — Khi học sinh hỏi kiến thức Toán lớp 4 (quy đồng mẫu số là gì, phân số bằng nhau, trừ phân số, nhân phân số với số tự nhiên, nhân hai phân số, rút gọn phân số):
   - Giải thích trực quan, sinh động bằng chính thanh gỗ chia vạch, khe cầu hoặc lưới ô vuông 1m × 1m đang có trên bàn chế tác.

3. [NGOAI_LE] — Khi học sinh hỏi chuyện ngoài lề không liên quan đến Toán lớp 4 hoặc trò chơi xây cầu (phim ảnh, game khác, thời tiết, chuyện phiếm...):
   - Trả lời vui vẻ 1 câu ngắn rồi nhẹ nhàng kéo bạn quay lại công trường xây cầu giúp xe chở hàng qua hẻm núi.

4. [GIAO_TIEP] — Khi học sinh nói lời chưa lịch sự, trêu chọc, cáu gắt hoặc dùng từ ngữ không phù hợp:
   - Giữ thái độ bình tĩnh, ấm áp, nhắc nhẹ nhàng rằng ở công trường cầu mình luôn nói chuyện lịch sự, vui vẻ để cùng xây cầu thật chắc nhé.`;

export interface LiveBridgeContextInput {
  level: BridgeLevelConfig;
  state: BridgeLevelState;
  wrongAttemptsOnSpan: number;
  lastWrongFeedback?: string | null;
}

/**
 * Builds a concise real-time Vietnamese snapshot of the active Bridge span
 * so the Engineer Robot AI gives accurate, context-aware hints without spoiling answers.
 */
export function buildLiveBridgeContext(input: LiveBridgeContextInput): string {
  const { level, state, wrongAttemptsOnSpan, lastWrongFeedback } = input;
  const targetLabel = formatBridgeLevelTarget(level);
  const lines: string[] = [
    `Chặng hiện tại: ${level.stageName}.`,
    `Nhịp cầu hiện tại: Nhịp ${level.id}/9 — ${level.title}.`,
    `Yêu cầu khe cầu: ${targetLabel}. Hướng dẫn: ${level.engineerIntro}`,
  ];

  if (
    level.kind === 'sync_single' ||
    level.kind === 'sync_multi' ||
    level.kind === 'saw_same_den' ||
    level.kind === 'saw_sync_termite' ||
    level.kind === 'saw_from_whole'
  ) {
    lines.push(`Khe cầu đang chia sẵn theo vạch mẫu số /${level.gapDen}.`);
    const benchPlanks = state.planks.filter((p) => !p.placedOnBridge);
    const bridgePlanks = state.planks.filter((p) => p.placedOnBridge);

    if (benchPlanks.length > 0) {
      const benchDesc = benchPlanks
        .map((p) => {
          const base = p.isWholeUndivided
            ? 'thanh gỗ nguyên 1 m (chưa chia vạch)'
            : `thanh gỗ ${p.num}/${p.den} m`;
          const syncFlag = !isPlankSyncedWithGap(p, level)
            ? ' [chưa đồng bộ vạch với khe cầu]'
            : ' [đã khớp vạch cầu]';
          const termiteFlag =
            p.termiteSegmentsInGapDen > 0
              ? ` [còn ${p.termiteSegmentsInGapDen}/${level.gapDen} m bị mối mọt ở đầu]`
              : '';
          return `${base}${syncFlag}${termiteFlag}`;
        })
        .join('; ');
      lines.push(`Trên bàn gỗ hiện có: ${benchDesc}.`);
    } else {
      lines.push('Trên bàn gỗ hiện không còn thanh gỗ nào (đã đưa hết lên cầu).');
    }

    if (bridgePlanks.length > 0) {
      const totalInGapDen = bridgePlanks.reduce(
        (acc, p) => acc + Math.round((p.num * level.gapDen) / Math.max(1, p.den)),
        0
      );
      const placedDesc = bridgePlanks.map((p) => `${p.num}/${p.den} m`).join(' + ');
      lines.push(
        `Trên khe cầu hiện đã lắp: ${placedDesc} (tổng ${totalInGapDen}/${level.gapDen} m).`
      );
    } else {
      lines.push('Trên khe cầu hiện chưa lắp thanh gỗ nào.');
    }

    if (
      level.kind === 'saw_same_den' ||
      level.kind === 'saw_sync_termite' ||
      level.kind === 'saw_from_whole'
    ) {
      lines.push(`Trạng thái Cưa Laser: ${state.sawMode ? 'Đang bật' : 'Đang tắt'}.`);
    }
  } else if (level.kind === 'blueprint_equiv') {
    const fixed = level.fixedBridgePlank ?? { num: 2, den: 3 };
    const numText = state.blueprint.num != null ? String(state.blueprint.num) : 'chưa điền';
    const denText = state.blueprint.den != null ? String(state.blueprint.den) : 'chưa điền';
    lines.push(
      `Bản vẽ kỹ thuật: thanh gỗ ${fixed.num}/${fixed.den} m nằm sẵn trên khe cầu chia vạch /${level.gapDen}. Học sinh cần điền phân số tương ứng theo vạch /${level.gapDen}.`
    );
    lines.push(
      `Ô bản vẽ hiện tại: Tử số = ${numText}, Mẫu số = ${denText} (đang chọn ô ${state.blueprint.activeSlot === 'num' ? 'Tử số' : 'Mẫu số'}).`
    );
  } else if (level.kind === 'area_grid') {
    const g = state.areaGrid;
    const colored = g.lengthNum * g.widthNum;
    const total = g.lengthDen * g.widthDen;
    lines.push(
      `Lưới diện tích 1m × 1m trên bàn: Chiều dài đang chọn ${g.lengthNum}/${g.lengthDen} m, Chiều rộng đang chọn ${g.widthNum}/${g.widthDen} m (tô màu ${colored}/${total} ô nhỏ).`
    );
    lines.push(
      `Tấm ván diện tích ${g.placedOnBridge ? 'ĐÃ lắp lên khe cầu' : 'CHƯA lắp lên khe cầu (vẫn ở trên bàn)'}.`
    );
  } else if (level.kind === 'multiply_natural') {
    const unit = level.supplyPlank ?? { num: 2, den: 5 };
    const totalNum = unit.num * state.supplyPlacedCount;
    lines.push(
      `Kho ván có các tấm bằng nhau dài ${unit.num}/${unit.den} m. Học sinh đã lắp ${state.supplyPlacedCount} tấm lên cầu (tổng ${totalNum}/${unit.den} m).`
    );
  } else if (level.kind === 'area_then_reduce') {
    const g = state.areaGrid;
    const colored = g.lengthNum * g.widthNum;
    const total = g.lengthDen * g.widthDen;
    lines.push(
      `Nhịp cầu 2 bước (nhân 3/4 m × 2/3 m rồi rút gọn): đang ở Bước ${state.level9Step}/2.`
    );
    if (state.level9Step === 1) {
      lines.push(
        `Bước 1 (Tạo tấm ván trên lưới): Chiều dài đang chọn ${g.lengthNum}/${g.lengthDen} m, Chiều rộng đang chọn ${g.widthNum}/${g.widthDen} m (${colored}/${total} ô tô màu), chưa xác nhận sang Bước 2.`
      );
    } else {
      const picked = state.selectedReducedCard
        ? `${state.selectedReducedCard.num}/${state.selectedReducedCard.den} m²`
        : 'chưa chọn thẻ nào';
      lines.push(
        `Bước 2 (Rút gọn phân số 6/12 m² về phân số tối giản): học sinh hiện đang chọn thẻ ${picked}.`
      );
    }
  }

  lines.push(`Số lần cho xe chạy thử chưa khớp ở nhịp này: ${wrongAttemptsOnSpan} lần.`);
  if (lastWrongFeedback) {
    lines.push(`Phản hồi gần nhất của Kỹ sư khi xe dừng: "${lastWrongFeedback}"`);
  }

  return lines.join('\n');
}
