import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAIN_DIAGNOSTIC_QUESTIONS,
  VERIFICATION_BANK,
  type DiagnosticGameId,
} from '../data/diagnosticQuestions';
import {
  applyVerificationResults,
  buildDiagnosticInsertPayload,
  classifyTelemetryItem,
  computeStatusSummary,
  resolveVerificationAttempt,
  roundTimeSec,
  selectVerificationQueue,
} from './diagnosticLogic';

test('main bank has 12 questions covering 4 games x 3 cognitive levels without duplicates', () => {
  assert.equal(MAIN_DIAGNOSTIC_QUESTIONS.length, 12);
  const ids = new Set(MAIN_DIAGNOSTIC_QUESTIONS.map((q) => q.question_id));
  assert.equal(ids.size, 12);

  const games: DiagnosticGameId[] = ['game1', 'game2', 'game3', 'game4'];
  for (const gameId of games) {
    const items = MAIN_DIAGNOSTIC_QUESTIONS.filter((q) => q.game_id === gameId);
    assert.equal(items.length, 3, `Expected 3 questions for ${gameId}`);
    const levels = items.map((q) => q.cognitive_level).sort((a, b) => a - b);
    assert.deepEqual(levels, [1, 2, 3]);
  }
});

test('every main and verification question has valid options and complete distractor error_mapping', () => {
  const all = [...MAIN_DIAGNOSTIC_QUESTIONS, ...VERIFICATION_BANK];
  for (const q of all) {
    assert.equal(q.options.length, 4, `${q.question_id} should have 4 options`);
    const keys = q.options.map((o) => o.key);
    assert.ok(keys.includes(q.correct_option), `${q.question_id} correct_option missing`);
    for (const opt of q.options) {
      if (opt.key !== q.correct_option) {
        const desc = q.error_mapping[opt.key];
        assert.ok(
          typeof desc === 'string' && desc.trim().length > 5,
          `${q.question_id} option ${opt.key} missing error_mapping`
        );
      }
    }
    // Check Grade 4 constraint: no mixed numbers like "1 2/3"
    assert.doesNotMatch(q.prompt, /\d+\s+\d+\/\d+/);
  }
});

test('verification bank has 12 equivalent questions mapped to Q01..Q12', () => {
  assert.equal(VERIFICATION_BANK.length, 12);
  const parentIds = new Set(VERIFICATION_BANK.map((v) => v.parent_question_id));
  assert.equal(parentIds.size, 12);
  for (const mainQ of MAIN_DIAGNOSTIC_QUESTIONS) {
    const match = VERIFICATION_BANK.find((v) => v.parent_question_id === mainQ.question_id);
    assert.ok(match, `Missing verification question for ${mainQ.question_id}`);
    assert.equal(match.game_id, mainQ.game_id);
    assert.equal(match.cognitive_level, mainQ.cognitive_level);
    assert.equal(match.min_time_sec, mainQ.min_time_sec);
    assert.equal(match.target_time_sec, mainQ.target_time_sec);
  }
});

test('roundTimeSec rounds milliseconds to 1 decimal place safely', () => {
  assert.equal(roundTimeSec(5140), 5.1);
  assert.equal(roundTimeSec(5160), 5.2);
  assert.equal(roundTimeSec(-200), 0);
  assert.equal(roundTimeSec(Number.NaN), 0);
});

test('classifyTelemetryItem assigns all 5 Tier 1 statuses accurately at boundary thresholds', () => {
  const q01 = MAIN_DIAGNOSTIC_QUESTIONS[0]; // min 5, target 20 -> 1.5*target = 30
  assert.equal(q01.correct_option, 'B');

  // Correct & < min_time_sec -> SUSPECTED_GUESS + verify_needed
  const guess = classifyTelemetryItem(q01, 'B', 4.9);
  assert.equal(guess.initial_status, 'SUSPECTED_GUESS');
  assert.equal(guess.verify_needed, true);
  assert.equal(guess.detected_error, null);

  // Correct & == min_time_sec -> MASTERED
  const fastMastered = classifyTelemetryItem(q01, 'B', 5.0);
  assert.equal(fastMastered.initial_status, 'MASTERED');
  assert.equal(fastMastered.verify_needed, false);

  // Correct & == 1.5 * target_time_sec -> MASTERED
  const edgeMastered = classifyTelemetryItem(q01, 'B', 30.0);
  assert.equal(edgeMastered.initial_status, 'MASTERED');

  // Correct & > 1.5 * target_time_sec -> SLOW_MASTERY
  const slow = classifyTelemetryItem(q01, 'B', 30.1);
  assert.equal(slow.initial_status, 'SLOW_MASTERY');
  assert.equal(slow.verify_needed, false);

  // Wrong & < min_time_sec -> CARELESS_RUSH + error description
  const rush = classifyTelemetryItem(q01, 'A', 3.2);
  assert.equal(rush.initial_status, 'CARELESS_RUSH');
  assert.equal(rush.verify_needed, false);
  assert.ok(rush.detected_error && rush.detected_error.includes('Đảo ngược'));

  // Wrong & >= min_time_sec -> COGNITIVE_STRUGGLE + error description
  const struggle = classifyTelemetryItem(q01, 'D', 5.0);
  assert.equal(struggle.initial_status, 'COGNITIVE_STRUGGLE');
  assert.equal(struggle.verify_needed, false);
  assert.ok(struggle.detected_error && struggle.detected_error.includes('chưa tô màu'));
});

test('selectVerificationQueue picks at most 3 suspected guesses sorted by lowest cognitive_level', () => {
  const labeled = [
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[2], 'A', 2), // Q03 L3
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[5], 'C', 2), // Q06 L3
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[4], 'B', 2), // Q05 L2
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[9], 'C', 2), // Q10 L1
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[0], 'B', 2), // Q01 L1
  ];

  const queue = selectVerificationQueue(labeled, VERIFICATION_BANK);
  assert.equal(queue.length, 3);
  assert.deepEqual(
    queue.map((q) => q.parent_question_id),
    ['Q10', 'Q01', 'Q05']
  );
});

test('verification results upgrade to MASTERED/SLOW_MASTERY or downgrade on wrong/too fast', () => {
  const v01 = VERIFICATION_BANK.find((v) => v.parent_question_id === 'Q01')!; // min 5, target 20
  const v04 = VERIFICATION_BANK.find((v) => v.parent_question_id === 'Q04')!; // min 5, target 20
  const v07 = VERIFICATION_BANK.find((v) => v.parent_question_id === 'Q07')!; // min 5, target 20
  const v10 = VERIFICATION_BANK.find((v) => v.parent_question_id === 'Q10')!; // min 6, target 25

  const labeled = [
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[0], 'B', 2.0), // Q01 guess
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[3], 'D', 2.0), // Q04 guess
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[6], 'A', 2.0), // Q07 guess
    classifyTelemetryItem(MAIN_DIAGNOSTIC_QUESTIONS[9], 'C', 2.0), // Q10 guess
  ];

  const results = [
    resolveVerificationAttempt(v01, v01.correct_option, 12.4), // MASTERED
    resolveVerificationAttempt(v04, v04.correct_option, 35.0), // SLOW_MASTERY
    resolveVerificationAttempt(v07, 'B' === v07.correct_option ? 'A' : 'B', 10.0), // wrong, >= min -> COGNITIVE_STRUGGLE
    resolveVerificationAttempt(v10, v10.correct_option, 2.5), // correct but too fast again -> CARELESS_RUSH
  ];

  const updated = applyVerificationResults(labeled, results);
  assert.equal(updated[0].final_status, 'MASTERED');
  assert.equal(updated[0].verified_by_id, 'V01');
  assert.equal(updated[1].final_status, 'SLOW_MASTERY');
  assert.equal(updated[2].final_status, 'COGNITIVE_STRUGGLE');
  assert.ok(updated[2].detected_error);
  assert.equal(updated[3].final_status, 'CARELESS_RUSH');

  const summary = computeStatusSummary(updated);
  assert.deepEqual(summary, {
    MASTERED: 1,
    SLOW_MASTERY: 1,
    SUSPECTED_GUESS: 0,
    CARELESS_RUSH: 1,
    COGNITIVE_STRUGGLE: 1,
  });
});

test('buildDiagnosticInsertPayload emits exact Supabase diagnostic_tests columns', () => {
  const q01 = MAIN_DIAGNOSTIC_QUESTIONS[0];
  const labeled = [classifyTelemetryItem(q01, 'B', 10)];
  const payload = buildDiagnosticInsertPayload({
    studentId: 'stu-123',
    rawResponses: [
      {
        question_id: 'Q01',
        selected_option: 'B',
        correct_option: 'B',
        is_correct: true,
        student_time_sec: 10,
        answered_at: '2026-12-19T00:00:00.000Z',
      },
    ],
    telemetryLabeled: labeled,
    verificationResults: [],
  });

  assert.deepEqual(Object.keys(payload).sort(), [
    'completed',
    'is_active',
    'raw_responses',
    'status_summary',
    'student_id',
    'telemetry_labeled',
    'topic',
    'verification_results',
  ]);
  assert.equal(payload.student_id, 'stu-123');
  assert.equal(payload.completed, true);
  assert.equal(payload.is_active, true);
  assert.equal(payload.status_summary.MASTERED, 1);
});
