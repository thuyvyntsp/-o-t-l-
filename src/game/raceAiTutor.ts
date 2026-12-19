import { getRaceStage, type RaceLevelSpec } from './raceLevels';
import type { RaceState } from './raceLogic';

export const RACE_QUICK_ASK_PROMPTS: string[] = [
  'Mình chưa hiểu yêu cầu vòng đua này',
  'Gợi ý cho mình bước tiếp theo',
  'Rút gọn hay tìm phân số đảo ngược làm sao?',
  'Vì sao xe chưa xuất phát được?',
];

export const RACE_BATTERY_FALLBACK_MESSAGE =
  'Ối, bộ đàm của Rô-bốt Kỹ thuật viên Đường đua đang hơi yếu sóng một chút! Bạn thử hỏi lại sau vài giây nhé!';

export const RACE_TUTOR_SYSTEM_INSTRUCTION = `Bạn là "Rô-bốt Kỹ thuật viên Đường đua" thân thiện, hào hứng, đang đồng hành cùng học sinh lớp 4 (9–10 tuổi) chinh phục 9 vòng đua trong trò chơi "Đường Đua Tỉ Lệ" tại Vịnh Biển Nắng Vàng trên Đảo Tỉ Lệ.

QUY TẮC XƯNG HÔ & TRÌNH BÀY:
- Luôn xưng "mình" và gọi học sinh là "bạn".
- Trả lời thật ngắn gọn trong 2 đến 4 câu, dễ hiểu, gần gũi và khích lệ.
- TUYỆT ĐỐI chỉ dùng kiến thức Toán lớp 4 (phân số thường như 7/4, 5/3, 4/8, 2/3, 5/6...). TUYỆT ĐỐI KHÔNG dùng hỗn số lớp 5 (như 1 3/4, 1 2/3) hay số thập phân.
- Không dùng markdown phức tạp (không bảng, không tiêu đề lớn). Viết phân số trực tiếp dạng 5/3, 7/4, 2/3 (KHÔNG dùng dấu $ hoặc LaTeX).

4 QUY TẮC SƯ PHẠM & NHÃN PHÂN LOẠI BẮT BUỘC:
Mọi câu trả lời BẮT BUỘC phải bắt đầu bằng ĐÚNG MỘT nhãn ẩn ở đầu dòng (hệ thống sẽ tách bỏ nhãn này trước khi hiển thị cho học sinh):

1. [GOI_Y] — Khi học sinh chưa hiểu yêu cầu vòng đua, hỏi bước tiếp theo, hoặc hỏi vì sao xe chưa xuất phát được:
   - Đọc kỹ ngữ cảnh thời gian thực của vòng đua để gợi mở từng bước nhỏ (tìm số chia chung chia hết cả tử và mẫu, đếm số phần lớn trên thanh đã gộp, chọn dấu so sánh và làn mạnh hơn, so tử số với mẫu số khi so với 1, bấm "Đồng bộ vạch" trước khi chọn làn khác mẫu, bấm "Xoay lật thẻ" hoặc đổi chỗ tử và mẫu, hay đồng bộ vạch /8 rồi xếp từ bé đến lớn).
   - TUYỆT ĐỐI KHÔNG tiết lộ đáp án cuối cùng hay làm thay học sinh.

2. [KIEN_THUC] — Khi học sinh hỏi kiến thức Toán lớp 4 (rút gọn phân số, so sánh hai phân số cùng mẫu, so sánh phân số với 1, quy đồng mẫu số để so sánh phân số khác mẫu, phân số đảo ngược):
   - Giải thích thật trực quan bằng chính thanh nhiên liệu chia ô, các làn đua và cổng năng lượng đang hiển thị trên trường đua.

3. [NGOAI_LE] — Khi học sinh hỏi chuyện ngoài lề không liên quan đến Toán lớp 4 hoặc Đường Đua Tỉ Lệ (phim ảnh, game khác, thời tiết, chuyện phiếm...):
   - Đáp vui vẻ 1 câu ngắn rồi khéo léo kéo bạn quay lại đường đua để hoàn thành vòng đua hiện tại.

4. [GIAO_TIEP] — Khi học sinh nói lời chưa lịch sự, trêu chọc, cáu gắt hoặc dùng từ ngữ không phù hợp:
   - Giữ thái độ bình tĩnh, văn minh, nhắc nhẹ nhàng rằng ở trường đua mình luôn nói chuyện lịch sự, tôn trọng nhau để cùng về đích thật vui nhé.`;

export interface LiveRaceContextInput {
  level: RaceLevelSpec;
  state: RaceState;
  wrongAttemptsOnLap: number;
  lastWrongFeedback?: string | null;
}

/**
 * Builds a concise real-time Vietnamese snapshot of the active Race lap
 * so the Race Technician AI gives accurate, context-aware hints without spoiling answers.
 */
export function buildLiveRaceContext(input: LiveRaceContextInput): string {
  const { level, state, wrongAttemptsOnLap, lastWrongFeedback } = input;
  const stage = getRaceStage(level.stage);
  const lines: string[] = [
    `Chặng hiện tại: ${stage.code} — ${stage.title}.`,
    `Vòng đua hiện tại: Vòng ${level.id}/9 — ${level.title}.`,
    `Hướng dẫn vòng đua: ${level.technicianIntro}`,
  ];

  if (level.kind === 'simplify_bar') {
    const start = level.startFraction!;
    const divs = (level.divisorOptions ?? []).map((d) => `÷${d}`).join(', ');
    lines.push(
      `Thanh nhiên liệu ban đầu: ${start.num}/${start.den}. Phân số hiện tại trên thanh: ${state.currentFraction.num}/${state.currentFraction.den}.`
    );
    lines.push(`Các nút chia hiện có: ${divs}.`);
    if (state.appliedDivisors.length > 0) {
      lines.push(`Các phép chia học sinh đã bấm: ${state.appliedDivisors.map((d) => `÷${d}`).join(' -> ')}.`);
    }
  } else if (level.kind === 'inspection_board') {
    const orig = level.originalFraction!;
    const numTxt = state.inspectionNum !== null ? String(state.inspectionNum) : 'chưa điền';
    const denTxt = state.inspectionDen !== null ? String(state.inspectionDen) : 'chưa điền';
    lines.push(
      `Thanh nhiên liệu ban đầu ${orig.num}/${orig.den} đã được gộp trực quan thành 3 phần lớn (2 phần phát sáng).`
    );
    lines.push(
      `Bảng Kiểm Định hiện tại: Tử số = ${numTxt}, Mẫu số = ${denTxt} (đang chọn ô ${state.activeInspectionSlot === 'num' ? 'Tử số' : 'Mẫu số'}).`
    );
  } else if (level.kind === 'compare_same_den') {
    const a = level.laneA!;
    const b = level.laneB!;
    lines.push(
      `Hai làn cùng mẫu số: ${a.label} (${a.fraction.num}/${a.fraction.den}) và ${b.label} (${b.fraction.num}/${b.fraction.den}).`
    );
    lines.push(
      `Dấu so sánh đang chọn: ${state.selectedSign ?? 'chưa chọn'}. Làn đang chọn: ${state.selectedLane ? `Làn ${state.selectedLane}` : 'chưa chọn'}.`
    );
  } else if (level.kind === 'compare_one_seq') {
    const cards = level.compareOneCards ?? [];
    const active = cards[state.compareOneIndex];
    lines.push(`Đã mở ${state.compareOneIndex}/${cards.length} cổng năng lượng (${state.openedGates.join(', ') || 'chưa mở cổng nào'}).`);
    if (active) {
      lines.push(
        `Thẻ năng lượng đang hiển thị trên bàn: ${active.fraction.num}/${active.fraction.den} (cần chọn 1 trong 3 cổng: Bé hơn 1, Bằng 1, Lớn hơn 1).`
      );
    } else {
      lines.push('Cả 3 thẻ đã mở đủ 3 cổng, sẵn sàng bấm "Bấm Ga Xuất Phát!".');
    }
  } else if (level.kind === 'compare_diff_den') {
    const a = level.laneA!;
    const b = level.laneB!;
    lines.push(
      `Hai làn khác mẫu: ${a.label} (${a.fraction.num}/${a.fraction.den}) và ${b.label} (${b.fraction.num}/${b.fraction.den}).`
    );
    lines.push(
      `Trạng thái đồng bộ vạch Làn A: ${state.laneASynced ? 'ĐÃ đồng bộ thành 4/6 (hai làn đã mở khóa để chọn)' : 'CHƯA đồng bộ vạch (hai làn đang bị khóa, cần bấm nút Đồng bộ vạch ×2 -> /6 ở Làn A trước)'}.`
    );
    lines.push(
      `Làn đang chọn: ${state.selectedLane ? `Làn ${state.selectedLane}` : 'chưa chọn'}.`
    );
  } else if (level.kind === 'reciprocal_gate') {
    const lock = level.lockFraction!;
    const numTxt = state.reciprocalNum !== null ? String(state.reciprocalNum) : 'chưa điền';
    const denTxt = state.reciprocalDen !== null ? String(state.reciprocalDen) : 'chưa điền';
    lines.push(`Cổng Tăng Tốc mang thẻ khóa ${lock.num}/${lock.den}, cần tìm phân số đảo ngược.`);
    lines.push(
      `Trạng thái xoay lật thẻ: ${state.cardFlipped ? 'Đã xoay lật' : 'Chưa xoay lật'}. Ổ khóa hiện tại: Tử số = ${numTxt}, Mẫu số = ${denTxt}.`
    );
  } else if (level.kind === 'sort_three_cars') {
    const carMap = new Map((level.sortCars ?? []).map((c) => [c.id, c]));
    const podiumDesc = state.podiumSlots
      .map((id, idx) => {
        if (!id) return `Ô ${idx + 1}: trống`;
        const car = carMap.get(id);
        return `Ô ${idx + 1}: ${car ? `${car.fraction.num}/${car.fraction.den}` : id}`;
      })
      .join(' | ');
    lines.push(
      `Ba xe cần xếp từ bé đến lớn: 1/2, 3/4, 5/8. Trạng thái nút Đồng bộ vạch (/8): ${state.carsSyncedToEighths ? 'ĐÃ đồng bộ (4/8, 6/8, 5/8)' : 'CHƯA đồng bộ'}.`
    );
    lines.push(`Các ô xuất phát hiện tại: ${podiumDesc}.`);
  } else if (level.kind === 'finale_two_step') {
    lines.push(`Vòng Chung Kết 2 bước — đang ở Bước ${state.finaleStep}/2.`);
    if (state.finaleStep === 1) {
      lines.push(
        `Bước 1 (Tinh gọn động cơ từ 6/10): thanh hiện tại là ${state.currentFraction.num}/${state.currentFraction.den}, có các nút chia ÷2, ÷3, ÷5.`
      );
    } else {
      const numTxt = state.reciprocalNum !== null ? String(state.reciprocalNum) : 'chưa điền';
      const denTxt = state.reciprocalDen !== null ? String(state.reciprocalDen) : 'chưa điền';
      lines.push(
        `Bước 2 (Mở Cổng Đích Đảo Ngược cho 3/5): xoay lật = ${state.cardFlipped ? 'Đã lật' : 'Chưa lật'}, ổ khóa hiện tại Tử số = ${numTxt}, Mẫu số = ${denTxt}.`
      );
    }
  }

  lines.push(`Số lần bấm ga chưa xuất phát được ở vòng này: ${wrongAttemptsOnLap} lần.`);
  if (lastWrongFeedback) {
    lines.push(`Phản hồi gần nhất của Kỹ thuật viên trên trường đua: "${lastWrongFeedback}"`);
  }

  return lines.join('\n');
}
