import type {
  DiagnosticCognitiveLevel,
  DiagnosticGameId,
  DiagnosticOptionKey,
  DiagnosticQuestion,
} from '../data/diagnosticQuestions';

export type TelemetryStatus =
  | 'MASTERED'
  | 'SLOW_MASTERY'
  | 'SUSPECTED_GUESS'
  | 'CARELESS_RUSH'
  | 'COGNITIVE_STRUGGLE';

export interface RawResponseItem {
  question_id: string;
  selected_option: DiagnosticOptionKey;
  correct_option: DiagnosticOptionKey;
  is_correct: boolean;
  student_time_sec: number;
  answered_at: string;
}

export interface TelemetryLabeledItem {
  question_id: string;
  game_id: DiagnosticGameId;
  knowledge_unit: string;
  cognitive_level: DiagnosticCognitiveLevel;
  selected_option: DiagnosticOptionKey;
  correct_option: DiagnosticOptionKey;
  is_correct: boolean;
  student_time_sec: number;
  min_time_sec: number;
  target_time_sec: number;
  initial_status: TelemetryStatus;
  final_status: TelemetryStatus;
  verify_needed: boolean;
  detected_error: string | null;
  verified_by_id: string | null;
}

export interface VerificationResultItem {
  verification_question_id: string;
  parent_question_id: string;
  game_id: DiagnosticGameId;
  cognitive_level: DiagnosticCognitiveLevel;
  selected_option: DiagnosticOptionKey;
  correct_option: DiagnosticOptionKey;
  is_correct: boolean;
  student_time_sec: number;
  min_time_sec: number;
  target_time_sec: number;
  resolved_status: TelemetryStatus;
  detected_error: string | null;
}

export type StatusSummary = Record<TelemetryStatus, number>;

export interface DiagnosticTestInsertPayload {
  student_id: string;
  topic: string;
  raw_responses: RawResponseItem[];
  telemetry_labeled: TelemetryLabeledItem[];
  verification_results: VerificationResultItem[];
  status_summary: StatusSummary;
  completed: true;
  is_active: true;
}

export const DIAGNOSTIC_TOPIC = 'Phân số Lớp 4 — Đánh giá đầu vào Đảo Tỉ Lệ';
export const MAX_VERIFICATION_QUESTIONS = 3;

export const TELEMETRY_STATUS_ORDER: TelemetryStatus[] = [
  'MASTERED',
  'SLOW_MASTERY',
  'SUSPECTED_GUESS',
  'CARELESS_RUSH',
  'COGNITIVE_STRUGGLE',
];

export const TELEMETRY_STATUS_META: Record<
  TelemetryStatus,
  {
    label: string;
    shortDesc: string;
    bgClass: string;
    borderClass: string;
    textClass: string;
  }
> = {
  MASTERED: {
    label: 'Làm chủ vững',
    shortDesc: 'Đúng và tốc độ tốt',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-300',
    textClass: 'text-emerald-800',
  },
  SLOW_MASTERY: {
    label: 'Hiểu nhưng cần luyện nhanh hơn',
    shortDesc: 'Đúng nhưng suy nghĩ khá lâu',
    bgClass: 'bg-sky-50',
    borderClass: 'border-sky-300',
    textClass: 'text-sky-800',
  },
  SUSPECTED_GUESS: {
    label: 'Cần xác thực thêm',
    shortDesc: 'Trả lời đúng quá nhanh',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-300',
    textClass: 'text-amber-800',
  },
  CARELESS_RUSH: {
    label: 'Hơi vội vàng',
    shortDesc: 'Chọn nhanh nên dễ nhầm',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-300',
    textClass: 'text-orange-800',
  },
  COGNITIVE_STRUGGLE: {
    label: 'Cần ôn tập thêm',
    shortDesc: 'Chưa vững bước giải dạng này',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-300',
    textClass: 'text-rose-800',
  },
};

export function roundTimeSec(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0;
  return Math.round((elapsedMs / 1000) * 10) / 10;
}

export function getErrorDescription(
  question: DiagnosticQuestion,
  selectedOption: DiagnosticOptionKey
): string {
  return (
    question.error_mapping[selectedOption] ??
    'Nhầm lẫn khi lựa chọn đáp án cho dạng bài phân số này.'
  );
}

/**
 * Classifies one main diagnostic response using Tier 1 rule-based telemetry.
 */
export function classifyTelemetryItem(
  question: DiagnosticQuestion,
  selectedOption: DiagnosticOptionKey,
  studentTimeSec: number
): TelemetryLabeledItem {
  const safeTime = Math.max(0, Math.round(studentTimeSec * 10) / 10);
  const isCorrect = selectedOption === question.correct_option;
  const slowThreshold = Math.round(question.target_time_sec * 1.5 * 10) / 10;

  let initialStatus: TelemetryStatus;
  let verifyNeeded = false;
  let detectedError: string | null = null;

  if (isCorrect) {
    if (safeTime < question.min_time_sec) {
      initialStatus = 'SUSPECTED_GUESS';
      verifyNeeded = true;
    } else if (safeTime <= slowThreshold) {
      initialStatus = 'MASTERED';
    } else {
      initialStatus = 'SLOW_MASTERY';
    }
  } else {
    detectedError = getErrorDescription(question, selectedOption);
    if (safeTime < question.min_time_sec) {
      initialStatus = 'CARELESS_RUSH';
    } else {
      initialStatus = 'COGNITIVE_STRUGGLE';
    }
  }

  return {
    question_id: question.question_id,
    game_id: question.game_id,
    knowledge_unit: question.knowledge_unit,
    cognitive_level: question.cognitive_level,
    selected_option: selectedOption,
    correct_option: question.correct_option,
    is_correct: isCorrect,
    student_time_sec: safeTime,
    min_time_sec: question.min_time_sec,
    target_time_sec: question.target_time_sec,
    initial_status: initialStatus,
    final_status: initialStatus,
    verify_needed: verifyNeeded,
    detected_error: detectedError,
    verified_by_id: null,
  };
}

/**
 * Picks up to MAX_VERIFICATION_QUESTIONS (3) verification items for SUSPECTED_GUESS responses,
 * prioritizing lowest cognitive_level first.
 */
export function selectVerificationQueue(
  labeledItems: TelemetryLabeledItem[],
  verificationBank: DiagnosticQuestion[],
  maxCount = MAX_VERIFICATION_QUESTIONS
): DiagnosticQuestion[] {
  const candidates = labeledItems
    .filter((item) => item.verify_needed)
    .map((item, originalIndex) => ({ item, originalIndex }))
    .sort((a, b) => {
      if (a.item.cognitive_level !== b.item.cognitive_level) {
        return a.item.cognitive_level - b.item.cognitive_level;
      }
      return a.originalIndex - b.originalIndex;
    });

  const queue: DiagnosticQuestion[] = [];
  for (const { item } of candidates) {
    if (queue.length >= maxCount) break;
    const match = verificationBank.find(
      (q) => q.parent_question_id === item.question_id
    );
    if (match) {
      queue.push(match);
    }
  }
  return queue;
}

/**
 * Evaluates a verification question answer and updates the parent item's final_status.
 */
export function resolveVerificationAttempt(
  verificationQuestion: DiagnosticQuestion,
  selectedOption: DiagnosticOptionKey,
  studentTimeSec: number
): VerificationResultItem {
  const safeTime = Math.max(0, Math.round(studentTimeSec * 10) / 10);
  const isCorrect = selectedOption === verificationQuestion.correct_option;
  const slowThreshold = Math.round(verificationQuestion.target_time_sec * 1.5 * 10) / 10;

  let resolvedStatus: TelemetryStatus;
  let detectedError: string | null = null;

  if (isCorrect) {
    if (safeTime < verificationQuestion.min_time_sec) {
      resolvedStatus = 'CARELESS_RUSH';
      detectedError =
        'Trả lời đúng nhưng vẫn chọn quá nhanh trong câu xác thực (chưa đủ chắc chắn).';
    } else if (safeTime <= slowThreshold) {
      resolvedStatus = 'MASTERED';
    } else {
      resolvedStatus = 'SLOW_MASTERY';
    }
  } else {
    detectedError = getErrorDescription(verificationQuestion, selectedOption);
    if (safeTime < verificationQuestion.min_time_sec) {
      resolvedStatus = 'CARELESS_RUSH';
    } else {
      resolvedStatus = 'COGNITIVE_STRUGGLE';
    }
  }

  return {
    verification_question_id: verificationQuestion.question_id,
    parent_question_id: verificationQuestion.parent_question_id ?? verificationQuestion.question_id,
    game_id: verificationQuestion.game_id,
    cognitive_level: verificationQuestion.cognitive_level,
    selected_option: selectedOption,
    correct_option: verificationQuestion.correct_option,
    is_correct: isCorrect,
    student_time_sec: safeTime,
    min_time_sec: verificationQuestion.min_time_sec,
    target_time_sec: verificationQuestion.target_time_sec,
    resolved_status: resolvedStatus,
    detected_error: detectedError,
  };
}

export function applyVerificationResults(
  labeledItems: TelemetryLabeledItem[],
  verificationResults: VerificationResultItem[]
): TelemetryLabeledItem[] {
  const byParent = new Map<string, VerificationResultItem>();
  for (const res of verificationResults) {
    byParent.set(res.parent_question_id, res);
  }

  return labeledItems.map((item) => {
    const match = byParent.get(item.question_id);
    if (!match) return item;
    return {
      ...item,
      final_status: match.resolved_status,
      detected_error: match.detected_error,
      verified_by_id: match.verification_question_id,
    };
  });
}

export function computeStatusSummary(
  labeledItems: TelemetryLabeledItem[]
): StatusSummary {
  const summary: StatusSummary = {
    MASTERED: 0,
    SLOW_MASTERY: 0,
    SUSPECTED_GUESS: 0,
    CARELESS_RUSH: 0,
    COGNITIVE_STRUGGLE: 0,
  };

  for (const item of labeledItems) {
    summary[item.final_status] = (summary[item.final_status] ?? 0) + 1;
  }

  return summary;
}

export function buildDiagnosticInsertPayload(params: {
  studentId: string;
  rawResponses: RawResponseItem[];
  telemetryLabeled: TelemetryLabeledItem[];
  verificationResults: VerificationResultItem[];
  topic?: string;
}): DiagnosticTestInsertPayload {
  const finalLabeled = applyVerificationResults(
    params.telemetryLabeled,
    params.verificationResults
  );
  const statusSummary = computeStatusSummary(finalLabeled);

  return {
    student_id: params.studentId,
    topic: params.topic ?? DIAGNOSTIC_TOPIC,
    raw_responses: params.rawResponses,
    telemetry_labeled: finalLabeled,
    verification_results: params.verificationResults,
    status_summary: statusSummary,
    completed: true,
    is_active: true,
  };
}
