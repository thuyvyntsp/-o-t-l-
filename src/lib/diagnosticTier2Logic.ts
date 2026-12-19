import type { DiagnosticGameId, DiagnosticQuestion } from '../data/diagnosticQuestions';
import {
  MAIN_DIAGNOSTIC_QUESTIONS,
  VERIFICATION_BANK,
} from '../data/diagnosticQuestions';
import type {
  StatusSummary,
  TelemetryLabeledItem,
  TelemetryStatus,
  VerificationResultItem,
} from './diagnosticLogic';

export type CompetencyLevel = 1 | 2 | 3;

export type ExplorerTitle =
  | 'Nhà Thám Hiểm Khởi Đầu'
  | 'Kỹ Sư Tập Sự'
  | 'Thuyền Trưởng Tỉ Lệ';

export interface SelfCorrectionHint {
  question_id: string;
  hint_step_1: string;
  hint_step_2: string;
}

export type GameUnlockRecommendation = Record<DiagnosticGameId, boolean>;
export type GameStartLevelRecommendation = Record<DiagnosticGameId, 1 | 2 | 3>;

export interface Tier2DiagnosisResult {
  competency_level: CompetencyLevel;
  explorer_title: ExplorerTitle;
  student_feedback: string;
  teacher_diagnosis: string;
  knowledge_gaps: string[];
  self_correction_hints: SelfCorrectionHint[];
  recommended_unlocks: GameUnlockRecommendation;
  recommended_start_levels: GameStartLevelRecommendation;
}

export interface CognitiveLevelStats {
  level1: { total: number; verifiedTotal: number; correct: number; accuracyPct: number; struggleCount: number; masteredCount: number };
  level2: { total: number; verifiedTotal: number; correct: number; accuracyPct: number; struggleCount: number; masteredCount: number };
  level3: { total: number; verifiedTotal: number; correct: number; accuracyPct: number; struggleCount: number; masteredCount: number };
  slowMasteryCount: number;
  carelessRushCount: number;
  masteredTotal: number;
  dominantStatus: TelemetryStatus;
}

const GAME_IDS: DiagnosticGameId[] = ['game1', 'game2', 'game3', 'game4'];

export const EXPLORER_TITLES_BY_LEVEL: Record<CompetencyLevel, ExplorerTitle> = {
  1: 'Nhà Thám Hiểm Khởi Đầu',
  2: 'Kỹ Sư Tập Sự',
  3: 'Thuyền Trưởng Tỉ Lệ',
};

export const DIAGNOSTIC_TIER2_SYSTEM_INSTRUCTION = [
  'Bạn là Rô-bốt AI Cố vấn Sư phạm Toán lớp 4 trên Đảo Tỉ Lệ (chương trình GDPT 2018 Việt Nam).',
  'Nhiệm vụ: Phân tích dữ liệu Tầng 1 (telemetry_labeled, verification_results, status_summary, cognitive_stats) và trả về DUY NHẤT JSON đúng schema.',
  'QUY TẮC BẮT BUỘC:',
  '- Viết hoàn toàn bằng tiếng Việt chuẩn Toán lớp 4, thân thiện, khích lệ, tích cực.',
  '- TUYỆT ĐỐI KHÔNG dùng hỗn số lớp 5 (ví dụ 1 1/2).',
  '- TUYỆT ĐỐI KHÔNG dùng từ chê bai hoặc gắn nhãn tiêu cực như "yếu", "kém", "dốt", "chậm tiêu", "hỏng".',
  '- Trong student_feedback: xưng "mình - bạn", 2 đến 4 câu ấm áp, nêu điểm sáng trước rồi gợi mở hướng luyện tập.',
  '- Trong self_correction_hints: chỉ tạo tối đa 4 thẻ cho các câu sai thực chất (COGNITIVE_STRUGGLE hoặc CARELESS_RUSH). Gợi ý bám sát lỗi sai detected_error, TUYỆT ĐỐI KHÔNG lộ đáp án hay con số kết quả cuối cùng.',
  '- Tuân thủ chặt chẽ Rubric 3 mức:',
  '  + Mức 1 (competency_level=1, explorer_title="Nhà Thám Hiểm Khởi Đầu"): Đạt dưới 70% câu Nhận biết (mức 1, không tính làm lụi chưa xác thực) HOẶC có nhiều câu COGNITIVE_STRUGGLE ở mức 1. recommended_unlocks={"game1":true,"game2":true,"game3":false,"game4":false}; recommended_start_levels={"game1":1,"game2":1,"game3":1,"game4":1}.',
  '  + Mức 2 (competency_level=2, explorer_title="Kỹ Sư Tập Sự"): Đạt >=80% câu Nhận biết và Thông hiểu (không tính làm lụi) nhưng chưa đạt Vận dụng hoặc có nhiều SLOW_MASTERY. Mở game1, game2, game3 (mở thêm game4 nếu câu mức 1-2 của game4 đúng thực chất). Đặt start_level=2 cho trò có câu Nhận biết MASTERED, giữ 1 cho trò còn SLOW_MASTERY hoặc sai mức 1.',
  '  + Mức 3 (competency_level=3, explorer_title="Thuyền Trưởng Tỉ Lệ"): Đạt >=80% cả 3 mức (gồm cả Vận dụng) với trạng thái chủ đạo là MASTERED. Mở cả 4 trò. Đặt start_level=3 cho trò thành thạo mức 1-2 (MASTERED), các trò khác đặt 2 hoặc 1 tùy kết quả.',
].join('\n');

export const DIAGNOSTIC_TIER2_JSON_SCHEMA = {
  type: 'object',
  properties: {
    competency_level: { type: 'integer', description: '1, 2, or 3' },
    explorer_title: { type: 'string' },
    student_feedback: { type: 'string' },
    teacher_diagnosis: { type: 'string' },
    knowledge_gaps: {
      type: 'array',
      items: { type: 'string' },
    },
    self_correction_hints: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question_id: { type: 'string' },
          hint_step_1: { type: 'string' },
          hint_step_2: { type: 'string' },
        },
        required: ['question_id', 'hint_step_1', 'hint_step_2'],
      },
    },
    recommended_unlocks: {
      type: 'object',
      properties: {
        game1: { type: 'boolean' },
        game2: { type: 'boolean' },
        game3: { type: 'boolean' },
        game4: { type: 'boolean' },
      },
      required: ['game1', 'game2', 'game3', 'game4'],
    },
    recommended_start_levels: {
      type: 'object',
      properties: {
        game1: { type: 'integer' },
        game2: { type: 'integer' },
        game3: { type: 'integer' },
        game4: { type: 'integer' },
      },
      required: ['game1', 'game2', 'game3', 'game4'],
    },
  },
  required: [
    'competency_level',
    'explorer_title',
    'student_feedback',
    'teacher_diagnosis',
    'knowledge_gaps',
    'self_correction_hints',
    'recommended_unlocks',
    'recommended_start_levels',
  ],
};

function isTrulyCorrect(item: TelemetryLabeledItem): boolean {
  return item.final_status === 'MASTERED' || item.final_status === 'SLOW_MASTERY';
}

function summarizeLevel(items: TelemetryLabeledItem[], level: 1 | 2 | 3) {
  const levelItems = items.filter((i) => i.cognitive_level === level);
  // Exclude unverified suspected guesses from accuracy denominator
  const counted = levelItems.filter((i) => i.final_status !== 'SUSPECTED_GUESS');
  const correct = counted.filter(isTrulyCorrect).length;
  const accuracyPct = counted.length > 0 ? Math.round((correct / counted.length) * 100) : 0;
  const struggleCount = levelItems.filter((i) => i.final_status === 'COGNITIVE_STRUGGLE').length;
  const masteredCount = levelItems.filter((i) => i.final_status === 'MASTERED').length;

  return {
    total: levelItems.length,
    verifiedTotal: counted.length,
    correct,
    accuracyPct,
    struggleCount,
    masteredCount,
  };
}

export function computeCognitiveLevelStats(
  labeledItems: TelemetryLabeledItem[],
  statusSummary: StatusSummary
): CognitiveLevelStats {
  const order: TelemetryStatus[] = [
    'MASTERED',
    'SLOW_MASTERY',
    'SUSPECTED_GUESS',
    'CARELESS_RUSH',
    'COGNITIVE_STRUGGLE',
  ];
  let dominantStatus: TelemetryStatus = 'MASTERED';
  let bestCount = -1;
  for (const st of order) {
    const c = statusSummary[st] ?? 0;
    if (c > bestCount) {
      bestCount = c;
      dominantStatus = st;
    }
  }

  return {
    level1: summarizeLevel(labeledItems, 1),
    level2: summarizeLevel(labeledItems, 2),
    level3: summarizeLevel(labeledItems, 3),
    slowMasteryCount: statusSummary.SLOW_MASTERY ?? 0,
    carelessRushCount: statusSummary.CARELESS_RUSH ?? 0,
    masteredTotal: statusSummary.MASTERED ?? 0,
    dominantStatus,
  };
}

function findQuestionById(questionId: string): DiagnosticQuestion | undefined {
  return (
    MAIN_DIAGNOSTIC_QUESTIONS.find((q) => q.question_id === questionId) ??
    VERIFICATION_BANK.find((q) => q.question_id === questionId)
  );
}

function buildHintForItem(item: TelemetryLabeledItem): SelfCorrectionHint {
  const err = item.detected_error ?? '';
  switch (item.question_id) {
    case 'Q01':
      return {
        question_id: 'Q01',
        hint_step_1: 'Bạn thử đếm xem cả thanh có tất cả bao nhiêu phần bằng nhau trước nhé, số đó đặt ở dưới gạch ngang.',
        hint_step_2: 'Tiếp theo đếm riêng số phần đã tô màu để đặt lên trên gạch ngang rồi kiểm tra lại lựa chọn nhé.',
      };
    case 'Q02':
      return {
        question_id: 'Q02',
        hint_step_1: 'Hai phân số này có cùng mẫu số rồi nên khi cộng ta giữ nguyên mẫu số nhé.',
        hint_step_2: 'Bạn chỉ cần thực hiện đúng phép cộng với hai tử số ở phía trên rồi so lại kết quả.',
      };
    case 'Q03':
      return {
        question_id: 'Q03',
        hint_step_1: 'Bạn hãy cộng số phần bánh bán buổi sáng và buổi chiều trước để biết tổng đã bán.',
        hint_step_2: 'Đề bài hỏi phần bánh còn lại, nên đừng quên lấy cả chiếc bánh nguyên trừ đi phần đã bán nhé.',
      };
    case 'Q04':
      return {
        question_id: 'Q04',
        hint_step_1: 'Xem mẫu số mới gấp mẫu số cũ mấy lần (lấy mẫu số mới chia mẫu số cũ).',
        hint_step_2: 'Muốn phân số không đổi giá trị, hãy nhân cả tử số với cùng số lần đó chứ không cộng thêm nhé.',
      };
    case 'Q05':
      return {
        question_id: 'Q05',
        hint_step_1: 'Hai phân số khác mẫu nên chưa trừ thẳng được đâu. Bạn hãy đổi phân số đầu tiên về mẫu số chung lớn hơn nhé.',
        hint_step_2: 'Khi nhân mẫu số để quy đồng, nhớ nhân cả tử số rồi mới thực hiện phép trừ hai tử số.',
      };
    case 'Q06':
      return {
        question_id: 'Q06',
        hint_step_1: 'Muốn tính diện tích hình chữ nhật, ta lấy chiều dài nhân với chiều rộng nhé.',
        hint_step_2: 'Với phép nhân phân số, hãy nhân tử số với tử số và mẫu số với mẫu số rồi kiểm tra lại đơn vị m².',
      };
    case 'Q07':
      return {
        question_id: 'Q07',
        hint_step_1: 'Tìm một số lớn hơn 1 mà cả tử số và mẫu số cùng chia hết cho số đó.',
        hint_step_2: 'Chia đồng thời cả tử số lẫn mẫu số cho cùng một số đến khi không chia chung được nữa nhé.',
      };
    case 'Q08':
      return {
        question_id: 'Q08',
        hint_step_1: 'Đừng chỉ nhìn mẫu số nhé! Hãy quy đồng phân số đầu tiên về cùng mẫu số với phân số còn lại.',
        hint_step_2: 'Khi hai phân số đã cùng mẫu số, phân số nào có tử số lớn hơn thì lớn hơn.',
      };
    case 'Q09':
      return {
        question_id: 'Q09',
        hint_step_1: 'Bài này gồm 2 bước nhỏ: bước 1 bạn hãy rút gọn phân số đến tối giản trước.',
        hint_step_2: 'Bước 2, bạn đổi chỗ tử số và mẫu số của phân số vừa rút gọn để được phân số đảo ngược nhé.',
      };
    case 'Q10':
      return {
        question_id: 'Q10',
        hint_step_1: 'Với phép nhân phân số, bạn không cần quy đồng hay nhân chéo đâu nhé.',
        hint_step_2: 'Hãy lấy tử số nhân tử số ở trên, mẫu số nhân mẫu số ở dưới rồi đối chiếu đáp án.',
      };
    case 'Q11':
      return {
        question_id: 'Q11',
        hint_step_1: 'Muốn chia hai phân số, ta giữ nguyên phân số thứ nhất và đổi dấu chia thành dấu nhân.',
        hint_step_2: 'Đừng quên đảo ngược phân số thứ hai (chỉ đảo phân số đứng sau dấu chia) trước khi nhân nhé.',
      };
    case 'Q12':
      return {
        question_id: 'Q12',
        hint_step_1: 'Để tìm một phân số của tổng số quả, bạn chia tổng số quả cho mẫu số trước để biết giá trị 1 phần.',
        hint_step_2: 'Sau đó lấy giá trị 1 phần nhân với tử số để tìm đúng số quả xưởng đã lấy nhé.',
      };
    default: {
      const q = findQuestionById(item.question_id);
      return {
        question_id: item.question_id,
        hint_step_1: err
          ? `Bạn chú ý bước làm này nhé: ${err}`
          : `Bạn hãy đọc chậm lại đề câu "${q?.knowledge_unit ?? item.question_id}" và xác định đúng phép tính cần dùng.`,
        hint_step_2:
          'Sau khi làm nháp từng bước rõ ràng, hãy thử kiểm tra lại xem kết quả đã hợp lý với câu hỏi chưa nhé.',
      };
    }
  }
}

export function buildRuleBasedTier2Fallback(
  labeledItems: TelemetryLabeledItem[],
  statusSummary: StatusSummary,
  _verificationResults: VerificationResultItem[] = []
): Tier2DiagnosisResult {
  const stats = computeCognitiveLevelStats(labeledItems, statusSummary);

  let competencyLevel: CompetencyLevel;
  if (stats.level1.accuracyPct < 70 || stats.level1.struggleCount >= 2) {
    competencyLevel = 1;
  } else if (
    stats.level1.accuracyPct >= 80 &&
    stats.level2.accuracyPct >= 80 &&
    stats.level3.accuracyPct >= 80 &&
    stats.dominantStatus === 'MASTERED'
  ) {
    competencyLevel = 3;
  } else if (stats.level1.accuracyPct >= 80 && stats.level2.accuracyPct >= 80) {
    competencyLevel = 2;
  } else {
    // Borderline (e.g. L1 >= 70% but L2 < 80%): gentle Level 1 foundation or Level 2 guided
    competencyLevel = stats.level1.accuracyPct >= 75 && stats.level2.accuracyPct >= 50 ? 2 : 1;
  }

  const explorerTitle = EXPLORER_TITLES_BY_LEVEL[competencyLevel];

  const recommendedUnlocks: GameUnlockRecommendation = {
    game1: true,
    game2: true,
    game3: false,
    game4: false,
  };
  const recommendedStartLevels: GameStartLevelRecommendation = {
    game1: 1,
    game2: 1,
    game3: 1,
    game4: 1,
  };

  if (competencyLevel === 2) {
    recommendedUnlocks.game3 = true;
    const game4Items = labeledItems.filter((i) => i.game_id === 'game4');
    const g4L1 = game4Items.find((i) => i.cognitive_level === 1);
    const g4L2 = game4Items.find((i) => i.cognitive_level === 2);
    recommendedUnlocks.game4 = Boolean(g4L1 && g4L2 && isTrulyCorrect(g4L1) && isTrulyCorrect(g4L2));

    for (const gid of GAME_IDS) {
      const l1 = labeledItems.find((i) => i.game_id === gid && i.cognitive_level === 1);
      recommendedStartLevels[gid] = l1?.final_status === 'MASTERED' ? 2 : 1;
    }
  } else if (competencyLevel === 3) {
    recommendedUnlocks.game1 = true;
    recommendedUnlocks.game2 = true;
    recommendedUnlocks.game3 = true;
    recommendedUnlocks.game4 = true;

    for (const gid of GAME_IDS) {
      const l1 = labeledItems.find((i) => i.game_id === gid && i.cognitive_level === 1);
      const l2 = labeledItems.find((i) => i.game_id === gid && i.cognitive_level === 2);
      if (l1?.final_status === 'MASTERED' && l2?.final_status === 'MASTERED') {
        recommendedStartLevels[gid] = 3;
      } else if (l1?.final_status === 'MASTERED') {
        recommendedStartLevels[gid] = 2;
      } else {
        recommendedStartLevels[gid] = 1;
      }
    }
  }

  // Unique knowledge gaps from non-mastered items
  const gapSet = new Set<string>();
  for (const item of labeledItems) {
    if (item.final_status === 'COGNITIVE_STRUGGLE' || item.final_status === 'CARELESS_RUSH') {
      gapSet.add(item.knowledge_unit);
    }
  }
  const knowledgeGaps = Array.from(gapSet).slice(0, 5);

  // Up to 4 interactive AS Learning self-correction cards
  const hintCandidates = labeledItems
    .filter((i) => i.final_status === 'COGNITIVE_STRUGGLE' || i.final_status === 'CARELESS_RUSH')
    .sort((a, b) => {
      if (a.final_status !== b.final_status) {
        return a.final_status === 'COGNITIVE_STRUGGLE' ? -1 : 1;
      }
      return a.cognitive_level - b.cognitive_level;
    })
    .slice(0, 4);

  const selfCorrectionHints = hintCandidates.map(buildHintForItem);

  const studentFeedback =
    competencyLevel === 3
      ? 'Tuyệt vời lắm! Mình thấy bạn nắm rất chắc cả ba mức độ phân số và làm bài bình tĩnh, chuẩn xác. Mình đã mở sẵn cả 4 trạm trên Đảo Tỉ Lệ để bạn chinh phục ngay những thử thách thú vị nhất nhé!'
      : competencyLevel === 2
      ? 'Bạn làm rất khá ở các câu phân số cơ bản rồi đấy! Mình đã mở thêm trạm tiếp theo phù hợp với tốc độ của bạn. Nếu có thẻ gợi ý bên dưới, bạn thử tự suy nghĩ thêm một chút để lên tay thật nhanh nhé!'
      : 'Cảm ơn bạn đã hoàn thành chuyến khởi hành đầu tiên! Mình đã chọn sẵn lộ trình từ những nhiệm vụ vui và dễ hiểu nhất tại Quán Ăn Siêu Tốc và Phiêu Lưu Xây Cầu để bạn tự tin chinh phục từng bước một nhé!';

  const teacherDiagnosis =
    `Học sinh đạt Nhận biết ${stats.level1.accuracyPct}%, Thông hiểu ${stats.level2.accuracyPct}%, Vận dụng ${stats.level3.accuracyPct}% (không tính câu nghi đoán chưa xác thực). ` +
    `Có ${stats.masteredTotal} câu làm chủ vững, ${stats.slowMasteryCount} câu hiểu nhưng tốc độ chậm, ${stats.carelessRushCount} câu thao tác vội và ${statusSummary.COGNITIVE_STRUGGLE ?? 0} câu cần củng cố bước giải. ` +
    (knowledgeGaps.length > 0
      ? `Nên ưu tiên ôn tập: ${knowledgeGaps.join(', ')}.`
      : 'Nền tảng phân số tương đối đồng đều, có thể khuyến khích làm các thử thách vận dụng.');

  return {
    competency_level: competencyLevel,
    explorer_title: explorerTitle,
    student_feedback: studentFeedback,
    teacher_diagnosis: teacherDiagnosis,
    knowledge_gaps: knowledgeGaps,
    self_correction_hints: selfCorrectionHints,
    recommended_unlocks: recommendedUnlocks,
    recommended_start_levels: recommendedStartLevels,
  };
}

function sanitizeGentleVietnamese(text: string): string {
  // Replace accidental negative labels while preserving natural Vietnamese prose
  return text
    .replace(/\b(học sinh yếu|quá yếu|rất yếu|yếu kém|kém quá|rất kém|học kém|dốt)\b/gi, 'đang cần thêm thời gian rèn luyện')
    .trim();
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

function toStartLevel(val: unknown, fallback: 1 | 2 | 3): 1 | 2 | 3 {
  const num = Number(val);
  if (num === 1 || num === 2 || num === 3) return num;
  return fallback;
}

export function parseAndValidateTier2Json(
  rawText: string,
  fallback: Tier2DiagnosisResult
): Tier2DiagnosisResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFences(rawText));
  } catch {
    return fallback;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fallback;
  }

  const rec = parsed as Record<string, unknown>;
  const rawLevel = Number(rec.competency_level);
  const competencyLevel: CompetencyLevel =
    rawLevel === 1 || rawLevel === 2 || rawLevel === 3
      ? rawLevel
      : fallback.competency_level;

  const expectedTitle = EXPLORER_TITLES_BY_LEVEL[competencyLevel];

  const studentFeedbackRaw =
    typeof rec.student_feedback === 'string' ? rec.student_feedback.trim() : '';
  const teacherDiagnosisRaw =
    typeof rec.teacher_diagnosis === 'string' ? rec.teacher_diagnosis.trim() : '';

  const knowledgeGaps = Array.isArray(rec.knowledge_gaps)
    ? rec.knowledge_gaps
        .map((x) => (typeof x === 'string' ? sanitizeGentleVietnamese(x) : ''))
        .filter((x) => x.length > 0)
        .slice(0, 6)
    : fallback.knowledge_gaps;

  const validQuestionIds = new Set(MAIN_DIAGNOSTIC_QUESTIONS.map((q) => q.question_id));
  const hints: SelfCorrectionHint[] = [];
  if (Array.isArray(rec.self_correction_hints)) {
    for (const item of rec.self_correction_hints.slice(0, 4)) {
      if (!item || typeof item !== 'object') continue;
      const h = item as Record<string, unknown>;
      const qid = typeof h.question_id === 'string' ? h.question_id.trim().toUpperCase() : '';
      const s1 = typeof h.hint_step_1 === 'string' ? sanitizeGentleVietnamese(h.hint_step_1) : '';
      const s2 = typeof h.hint_step_2 === 'string' ? sanitizeGentleVietnamese(h.hint_step_2) : '';
      if (validQuestionIds.has(qid) && s1 && s2) {
        hints.push({ question_id: qid, hint_step_1: s1, hint_step_2: s2 });
      }
    }
  }

  const rawUnlocks = (rec.recommended_unlocks && typeof rec.recommended_unlocks === 'object'
    ? rec.recommended_unlocks
    : {}) as Record<string, unknown>;

  const recommendedUnlocks: GameUnlockRecommendation = {
    game1: typeof rawUnlocks.game1 === 'boolean' ? rawUnlocks.game1 : fallback.recommended_unlocks.game1,
    game2: typeof rawUnlocks.game2 === 'boolean' ? rawUnlocks.game2 : fallback.recommended_unlocks.game2,
    game3: typeof rawUnlocks.game3 === 'boolean' ? rawUnlocks.game3 : fallback.recommended_unlocks.game3,
    game4: typeof rawUnlocks.game4 === 'boolean' ? rawUnlocks.game4 : fallback.recommended_unlocks.game4,
  };
  // Ensure game1 is always open so a student is never stuck with zero games
  recommendedUnlocks.game1 = true;

  const rawLevels = (rec.recommended_start_levels && typeof rec.recommended_start_levels === 'object'
    ? rec.recommended_start_levels
    : {}) as Record<string, unknown>;

  const recommendedStartLevels: GameStartLevelRecommendation = {
    game1: toStartLevel(rawLevels.game1, fallback.recommended_start_levels.game1),
    game2: toStartLevel(rawLevels.game2, fallback.recommended_start_levels.game2),
    game3: toStartLevel(rawLevels.game3, fallback.recommended_start_levels.game3),
    game4: toStartLevel(rawLevels.game4, fallback.recommended_start_levels.game4),
  };

  return {
    competency_level: competencyLevel,
    explorer_title: expectedTitle,
    student_feedback: studentFeedbackRaw
      ? sanitizeGentleVietnamese(studentFeedbackRaw)
      : fallback.student_feedback,
    teacher_diagnosis: teacherDiagnosisRaw
      ? sanitizeGentleVietnamese(teacherDiagnosisRaw)
      : fallback.teacher_diagnosis,
    knowledge_gaps: knowledgeGaps,
    self_correction_hints: hints.length > 0 ? hints : fallback.self_correction_hints,
    recommended_unlocks: recommendedUnlocks,
    recommended_start_levels: recommendedStartLevels,
  };
}
