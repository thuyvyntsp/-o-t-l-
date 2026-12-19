import test from 'node:test';
import assert from 'node:assert/strict';
import { MAIN_DIAGNOSTIC_QUESTIONS } from '../data/diagnosticQuestions';
import { classifyTelemetryItem, computeStatusSummary } from './diagnosticLogic';
import {
  buildRuleBasedTier2Fallback,
  computeCognitiveLevelStats,
  parseAndValidateTier2Json,
} from './diagnosticTier2Logic';

test('fallback classifies Level 1 when <70% Level 1 accuracy and locks game3/game4', () => {
  const labeled = MAIN_DIAGNOSTIC_QUESTIONS.map((q) => {
    // Miss all Level 1 questions, get others right
    const chosen = q.cognitive_level === 1 ? (q.correct_option === 'A' ? 'B' : 'A') : q.correct_option;
    return classifyTelemetryItem(q, chosen, q.min_time_sec + 4);
  });
  const summary = computeStatusSummary(labeled);
  const result = buildRuleBasedTier2Fallback(labeled, summary);

  assert.equal(result.competency_level, 1);
  assert.equal(result.explorer_title, 'Nhà Thám Hiểm Khởi Đầu');
  assert.deepEqual(result.recommended_unlocks, {
    game1: true,
    game2: true,
    game3: false,
    game4: false,
  });
  assert.deepEqual(result.recommended_start_levels, {
    game1: 1,
    game2: 1,
    game3: 1,
    game4: 1,
  });
  assert.ok(result.self_correction_hints.length > 0);
  assert.ok(result.knowledge_gaps.length > 0);
});

test('fallback classifies Level 2 when L1 & L2 >= 80% but L3 missed and sets start_level=2 for mastered L1', () => {
  const labeled = MAIN_DIAGNOSTIC_QUESTIONS.map((q) => {
    if (q.cognitive_level === 3) {
      const wrong = q.correct_option === 'A' ? 'B' : 'A';
      return classifyTelemetryItem(q, wrong, q.min_time_sec + 5);
    }
    // Make game2 L1 SLOW_MASTERY so its start level stays 1
    if (q.game_id === 'game2' && q.cognitive_level === 1) {
      return classifyTelemetryItem(q, q.correct_option, q.target_time_sec * 2);
    }
    return classifyTelemetryItem(q, q.correct_option, q.min_time_sec + 3);
  });
  const summary = computeStatusSummary(labeled);
  const result = buildRuleBasedTier2Fallback(labeled, summary);

  assert.equal(result.competency_level, 2);
  assert.equal(result.explorer_title, 'Kỹ Sư Tập Sự');
  assert.equal(result.recommended_unlocks.game1, true);
  assert.equal(result.recommended_unlocks.game2, true);
  assert.equal(result.recommended_unlocks.game3, true);
  assert.equal(result.recommended_unlocks.game4, true); // game4 L1 & L2 truly correct
  assert.equal(result.recommended_start_levels.game1, 2);
  assert.equal(result.recommended_start_levels.game2, 1); // SLOW_MASTERY kept at 1
  assert.equal(result.recommended_start_levels.game3, 2);
  assert.equal(result.recommended_start_levels.game4, 2);
});

test('fallback classifies Level 3 when all 3 levels >= 80% and dominant MASTERED', () => {
  const labeled = MAIN_DIAGNOSTIC_QUESTIONS.map((q) =>
    classifyTelemetryItem(q, q.correct_option, q.min_time_sec + 3)
  );
  const summary = computeStatusSummary(labeled);
  const result = buildRuleBasedTier2Fallback(labeled, summary);

  assert.equal(result.competency_level, 3);
  assert.equal(result.explorer_title, 'Thuyền Trưởng Tỉ Lệ');
  assert.deepEqual(result.recommended_unlocks, {
    game1: true,
    game2: true,
    game3: true,
    game4: true,
  });
  assert.deepEqual(result.recommended_start_levels, {
    game1: 3,
    game2: 3,
    game3: 3,
    game4: 3,
  });
  assert.equal(result.knowledge_gaps.length, 0);
});

test('computeCognitiveLevelStats excludes unverified SUSPECTED_GUESS from accuracy', () => {
  const labeled = MAIN_DIAGNOSTIC_QUESTIONS.map((q) => {
    if (q.question_id === 'Q01') {
      return classifyTelemetryItem(q, q.correct_option, 1.0); // SUSPECTED_GUESS
    }
    if (q.cognitive_level === 1) {
      return classifyTelemetryItem(q, q.correct_option, q.min_time_sec + 2);
    }
    return classifyTelemetryItem(q, q.correct_option, q.min_time_sec + 2);
  });
  const summary = computeStatusSummary(labeled);
  const stats = computeCognitiveLevelStats(labeled, summary);
  assert.equal(stats.level1.total, 4);
  assert.equal(stats.level1.verifiedTotal, 3);
  assert.equal(stats.level1.accuracyPct, 100);
});

test('parseAndValidateTier2Json handles markdown fences, sanitizes negative wording, and falls back safely', () => {
  const labeled = MAIN_DIAGNOSTIC_QUESTIONS.map((q) =>
    classifyTelemetryItem(q, q.correct_option, q.min_time_sec + 2)
  );
  const fallback = buildRuleBasedTier2Fallback(labeled, computeStatusSummary(labeled));

  const valid = parseAndValidateTier2Json(
    '```json\n' +
      JSON.stringify({
        competency_level: 2,
        explorer_title: 'Wrong Title Should Normalize',
        student_feedback: 'Mình thấy bạn không hề yếu kém đâu, cố lên nhé!',
        teacher_diagnosis: 'Học sinh hiểu khá tốt.',
        knowledge_gaps: ['Trừ khác mẫu'],
        self_correction_hints: [
          { question_id: 'Q05', hint_step_1: 'Quy đồng trước nhé', hint_step_2: 'Trừ tử số' },
          { question_id: 'INVALID', hint_step_1: 'Bad', hint_step_2: 'Bad' },
        ],
        recommended_unlocks: { game1: false, game2: true, game3: true, game4: false },
        recommended_start_levels: { game1: 2, game2: 9, game3: 1, game4: 1 },
      }) +
      '\n```',
    fallback
  );

  assert.equal(valid.competency_level, 2);
  assert.equal(valid.explorer_title, 'Kỹ Sư Tập Sự');
  assert.equal(valid.recommended_unlocks.game1, true); // always forced open
  assert.equal(valid.recommended_start_levels.game2, fallback.recommended_start_levels.game2); // invalid 9 -> fallback
  assert.equal(valid.self_correction_hints.length, 1);
  assert.equal(valid.self_correction_hints[0].question_id, 'Q05');
  assert.doesNotMatch(valid.student_feedback, /yếu kém/i);

  const bad = parseAndValidateTier2Json('{not-json', fallback);
  assert.deepEqual(bad, fallback);
});
