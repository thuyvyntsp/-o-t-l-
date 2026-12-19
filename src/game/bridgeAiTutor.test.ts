import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGE_QUICK_ASK_PROMPTS,
  BRIDGE_TUTOR_SYSTEM_INSTRUCTION,
  buildLiveBridgeContext,
} from './bridgeAiTutor';
import { getBridgeLevel } from './bridgeLevels';
import {
  addSupplyPlankToBridge,
  confirmLevel9Step1,
  createInitialBridgeState,
  pickBlueprintNumber,
  subdivideSelectedPlank,
  toggleSawMode,
  updateAreaGrid,
} from './bridgeLogic';
import { parseTutorResponse } from './aiTutor';
import {
  buildOrderCompletionUpsertPayload,
  hydrateGame2ProgressFromRows,
  type GameProgressRow,
} from './game1SyncLogic';

test('BRIDGE_QUICK_ASK_PROMPTS contains the exact 4 required Grade 4 Vietnamese quick prompts', () => {
  assert.deepEqual(BRIDGE_QUICK_ASK_PROMPTS, [
    'Mình chưa hiểu yêu cầu nhịp cầu này',
    'Gợi ý cho mình bước tiếp theo',
    'Quy đồng hay nhân phân số làm sao nhỉ?',
    'Vì sao xe chưa chạy qua cầu được?',
  ]);
  assert.match(BRIDGE_TUTOR_SYSTEM_INSTRUCTION, /\[GOI_Y\]/);
  assert.match(BRIDGE_TUTOR_SYSTEM_INSTRUCTION, /\[KIEN_THUC\]/);
  assert.match(BRIDGE_TUTOR_SYSTEM_INSTRUCTION, /\[NGOAI_LE\]/);
  assert.match(BRIDGE_TUTOR_SYSTEM_INSTRUCTION, /\[GIAO_TIEP\]/);
  assert.match(BRIDGE_TUTOR_SYSTEM_INSTRUCTION, /KHÔNG dùng hỗn số/);
});

test('buildLiveBridgeContext accurately describes real-time state across Game 2 span types', () => {
  // Span 1: sync_single
  const s1 = createInitialBridgeState(1);
  const ctx1 = buildLiveBridgeContext({
    level: getBridgeLevel(1),
    state: s1,
    wrongAttemptsOnSpan: 1,
    lastWrongFeedback: 'Xe chưa qua được vì khe cầu vẫn trống.',
  });
  assert.match(ctx1, /Nhịp 1\/9/);
  assert.match(ctx1, /1\/2 m \[chưa đồng bộ vạch với khe cầu\]/);
  assert.match(ctx1, /1 lần/);

  // Span 5: saw_sync_termite after subdivide + saw on
  let s5 = createInitialBridgeState(5);
  s5 = subdivideSelectedPlank(s5, s5.planks[0].id);
  s5 = toggleSawMode(s5);
  const ctx5 = buildLiveBridgeContext({
    level: getBridgeLevel(5),
    state: s5,
    wrongAttemptsOnSpan: 0,
  });
  assert.match(ctx5, /Nhịp 5\/9/);
  assert.match(ctx5, /6\/8 m \[đã khớp vạch cầu\] \[còn 1\/8 m bị mối mọt ở đầu\]/);
  assert.match(ctx5, /Đang bật/);

  // Span 3: blueprint_equiv
  let s3 = createInitialBridgeState(3);
  s3 = pickBlueprintNumber(s3, 4);
  const ctx3 = buildLiveBridgeContext({
    level: getBridgeLevel(3),
    state: s3,
    wrongAttemptsOnSpan: 0,
  });
  assert.match(ctx3, /Tử số = 4/);
  assert.match(ctx3, /Mẫu số = chưa điền/);

  // Span 7: area_grid
  let s7 = createInitialBridgeState(7);
  s7 = updateAreaGrid(s7, { lengthDen: 5, lengthNum: 4, widthDen: 3, widthNum: 2 });
  const ctx7 = buildLiveBridgeContext({
    level: getBridgeLevel(7),
    state: s7,
    wrongAttemptsOnSpan: 2,
  });
  assert.match(ctx7, /4\/5 m/);
  assert.match(ctx7, /2\/3 m/);
  assert.match(ctx7, /8\/15 ô nhỏ/);

  // Span 8: multiply_natural
  let s8 = createInitialBridgeState(8);
  s8 = addSupplyPlankToBridge(s8);
  s8 = addSupplyPlankToBridge(s8);
  const ctx8 = buildLiveBridgeContext({
    level: getBridgeLevel(8),
    state: s8,
    wrongAttemptsOnSpan: 0,
  });
  assert.match(ctx8, /đã lắp 2 tấm lên cầu \(tổng 4\/5 m\)/);

  // Span 9: two-step area + reduce
  let s9 = createInitialBridgeState(9);
  s9 = updateAreaGrid(s9, { lengthDen: 4, lengthNum: 3, widthDen: 3, widthNum: 2 });
  const step1Res = confirmLevel9Step1(s9);
  const ctx9 = buildLiveBridgeContext({
    level: getBridgeLevel(9),
    state: step1Res.nextState,
    wrongAttemptsOnSpan: 0,
  });
  assert.match(ctx9, /Bước 2\/2/);
  assert.match(ctx9, /6\/12 m²/);
});

test('Game 2 Supabase progress hydration maps assigned_start_level (1->1, 2->4, 3->7) and preserves replay metrics', () => {
  const rows: GameProgressRow[] = [
    {
      student_id: 'stu-2',
      game_id: 'game2',
      order_id: 4,
      level_tier: 'thong_hieu',
      completed: true,
      first_try_correct: true,
      wrong_attempts: 0,
      stars_earned: 15,
      updated_at: '2026-12-18T00:00:00Z',
    },
  ];

  // Assigned level 2 starts at Span 4; Span 4 is done -> opens Span 5
  const hydrated = hydrateGame2ProgressFromRows(rows, 2);
  assert.equal(hydrated.initialSpanId, 5);
  assert.equal(hydrated.completedSpanIds.has(4), true);
  assert.equal(hydrated.game2StarsSum, 15);
  assert.equal(hydrated.spanStats[4].firstTryCorrect, true);

  // Assigned level 3 with no completed spans -> opens Span 7
  const freshStage3 = hydrateGame2ProgressFromRows([], 3);
  assert.equal(freshStage3.initialSpanId, 7);

  // Upsert payload for Game 2 replay preserves first_try_correct=true and keeps max stars
  const payload = buildOrderCompletionUpsertPayload({
    studentId: 'stu-2',
    gameId: 'game2',
    orderId: 4,
    existingStat: hydrated.spanStats[4],
    earnedStarsThisRun: 10,
    nowIso: '2026-12-18T01:00:00Z',
  });
  assert.equal(payload.game_id, 'game2');
  assert.equal(payload.level_tier, 'thong_hieu');
  assert.equal(payload.first_try_correct, true);
  assert.equal(payload.stars_earned, 15);
});

test('parseTutorResponse cleanly strips tags for Game 2 Engineer Robot replies', () => {
  const parsed = parseTutorResponse('[GOI_Y] Bạn đếm xem khe cầu đang chia mấy vạch nhé!');
  assert.equal(parsed.category, 'GOI_Y');
  assert.equal(parsed.text, 'Bạn đếm xem khe cầu đang chia mấy vạch nhé!');
});
