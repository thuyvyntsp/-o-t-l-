import test from 'node:test';
import assert from 'node:assert/strict';
import { getRaceLevel } from './raceLevels';
import {
  applyFuelDivisor,
  createInitialRaceState,
  syncCompareLaneA,
  syncSortCarsToEighths,
  toggleCarOnPodium,
} from './raceLogic';
import {
  buildLiveRaceContext,
  RACE_QUICK_ASK_PROMPTS,
  RACE_TUTOR_SYSTEM_INSTRUCTION,
} from './raceAiTutor';
import { parseTutorResponse } from './aiTutor';

test('RACE_QUICK_ASK_PROMPTS defines all 4 Vietnamese quick-ask buttons', () => {
  assert.equal(RACE_QUICK_ASK_PROMPTS.length, 4);
  assert.equal(RACE_QUICK_ASK_PROMPTS[0], 'Mình chưa hiểu yêu cầu vòng đua này');
  assert.equal(RACE_QUICK_ASK_PROMPTS[1], 'Gợi ý cho mình bước tiếp theo');
  assert.equal(RACE_QUICK_ASK_PROMPTS[2], 'Rút gọn hay tìm phân số đảo ngược làm sao?');
  assert.equal(RACE_QUICK_ASK_PROMPTS[3], 'Vì sao xe chưa xuất phát được?');
});

test('RACE_TUTOR_SYSTEM_INSTRUCTION enforces all 4 hidden tags and Grade 4 rules', () => {
  assert.match(RACE_TUTOR_SYSTEM_INSTRUCTION, /\[GOI_Y\]/);
  assert.match(RACE_TUTOR_SYSTEM_INSTRUCTION, /\[KIEN_THUC\]/);
  assert.match(RACE_TUTOR_SYSTEM_INSTRUCTION, /\[NGOAI_LE\]/);
  assert.match(RACE_TUTOR_SYSTEM_INSTRUCTION, /\[GIAO_TIEP\]/);
  assert.match(RACE_TUTOR_SYSTEM_INSTRUCTION, /Rô-bốt Kỹ thuật viên Đường đua/);
  assert.match(RACE_TUTOR_SYSTEM_INSTRUCTION, /KHÔNG dùng hỗn số lớp 5/);
});

test('buildLiveRaceContext reports real-time fuel bar, lock status, podium slots, and wrong attempts', () => {
  // Lap 1 after ÷2
  const lap1 = getRaceLevel(1);
  const s1 = applyFuelDivisor(createInitialRaceState(1), 2).nextState;
  const ctx1 = buildLiveRaceContext({
    level: lap1,
    state: s1,
    wrongAttemptsOnLap: 1,
    lastWrongFeedback: 'Cả tử số và mẫu số phải cùng chia hết nhé!',
  });
  assert.match(ctx1, /Vòng 1\/9/);
  assert.match(ctx1, /2\/4/);
  assert.match(ctx1, /1 lần/);

  // Lap 6 locked vs synced
  const lap6 = getRaceLevel(6);
  const s6Locked = createInitialRaceState(6);
  const ctx6Locked = buildLiveRaceContext({
    level: lap6,
    state: s6Locked,
    wrongAttemptsOnLap: 2,
  });
  assert.match(ctx6Locked, /CHƯA đồng bộ vạch/);

  const s6Synced = syncCompareLaneA(s6Locked);
  const ctx6Synced = buildLiveRaceContext({
    level: lap6,
    state: s6Synced,
    wrongAttemptsOnLap: 2,
  });
  assert.match(ctx6Synced, /ĐÃ đồng bộ thành 4\/6/);

  // Lap 8 synced & 1 car placed
  const lap8 = getRaceLevel(8);
  let s8 = syncSortCarsToEighths(createInitialRaceState(8));
  s8 = toggleCarOnPodium(s8, 'car_blue');
  const ctx8 = buildLiveRaceContext({
    level: lap8,
    state: s8,
    wrongAttemptsOnLap: 0,
  });
  assert.match(ctx8, /ĐÃ đồng bộ \(4\/8, 6\/8, 5\/8\)/);
  assert.match(ctx8, /Ô 1: 1\/2/);
});

test('parseTutorResponse cleanly strips hidden tags from Game 3 AI replies', () => {
  const parsed = parseTutorResponse(
    '[KIEN_THUC] Để tìm phân số đảo ngược của 3/5, bạn chỉ cần đổi chỗ tử số 3 và mẫu số 5 nhé!'
  );
  assert.equal(parsed.category, 'KIEN_THUC');
  assert.equal(
    parsed.text,
    'Để tìm phân số đảo ngược của 3/5, bạn chỉ cần đổi chỗ tử số 3 và mẫu số 5 nhé!'
  );
});
