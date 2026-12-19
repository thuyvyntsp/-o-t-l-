import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_LEVELS } from './bridgeLevels';
import {
  addSupplyPlankToBridge,
  checkPlankInstallLock,
  checkSawLock,
  confirmLevel9Step1,
  createInitialBridgeState,
  divideWholePlank,
  evaluateBridgeTest,
  getPlacedLengthOnBridge,
  getRecommendedNextTarget,
  pickBlueprintNumber,
  removeSupplyPlankFromBridge,
  sawOneSegment,
  selectLevel9ReducedCard,
  subdivideSelectedPlank,
  toggleAreaBoardPlacement,
  togglePlankPlacement,
  toggleSawMode,
  undoBridgeState,
  updateAreaGrid,
} from './bridgeLogic';

test('Nhịp 1: locks 1/2 plank before subdivide, then subdivides to 2/4 and passes', () => {
  let state = createInitialBridgeState(1);
  assert.equal(getRecommendedNextTarget(state), 'btn-subdivide');

  // Trying to install before syncing is locked and points to btn-subdivide
  const lock = checkPlankInstallLock(state, 'p1');
  assert.equal(lock.locked, true);
  assert.equal(lock.pointTo, 'btn-subdivide');

  // Attempting toggle while locked does not place it
  state = togglePlankPlacement(state, 'p1');
  assert.equal(state.planks[0].placedOnBridge, false);

  // Subdivide (×2) turns 1/2 -> 2/4
  state = subdivideSelectedPlank(state, 'p1');
  assert.equal(state.planks[0].num, 2);
  assert.equal(state.planks[0].den, 4);
  assert.equal(getRecommendedNextTarget(state), 'plank-p1');

  // Tap-to-move onto bridge
  state = togglePlankPlacement(state, 'p1');
  assert.equal(state.planks[0].placedOnBridge, true);
  assert.equal(getRecommendedNextTarget(state), 'btn-test');

  const res = evaluateBridgeTest(state);
  assert.equal(res.passed, true);

  // Tap-to-return works and undo restores placement
  state = togglePlankPlacement(state, 'p1');
  assert.equal(state.planks[0].placedOnBridge, false);
  state = undoBridgeState(state);
  assert.equal(state.planks[0].placedOnBridge, true);
});

test('Nhịp 2: locks 1/3 plank, subdivides to 2/6, combines with 1/6 to reach 3/6', () => {
  let state = createInitialBridgeState(2);
  assert.equal(checkPlankInstallLock(state, 'p2a').locked, true);
  assert.equal(checkPlankInstallLock(state, 'p2b').locked, false);

  state = subdivideSelectedPlank(state, 'p2a');
  assert.equal(state.planks[0].num, 2);
  assert.equal(state.planks[0].den, 6);

  state = togglePlankPlacement(state, 'p2a');
  assert.equal(evaluateBridgeTest(state).passed, false);

  state = togglePlankPlacement(state, 'p2b');
  assert.equal(getPlacedLengthOnBridge(state).num, 3);
  assert.equal(getPlacedLengthOnBridge(state).den, 6);
  assert.equal(evaluateBridgeTest(state).passed, true);
});

test('Nhịp 3: blueprint reverse check requires 4/6 and never spoils answer on wrong input', () => {
  let state = createInitialBridgeState(3);
  assert.equal(evaluateBridgeTest(state).passed, false);

  // Wrong answer: 2/6
  state = pickBlueprintNumber(state, 2);
  state = pickBlueprintNumber(state, 6);
  const wrongRes = evaluateBridgeTest(state);
  assert.equal(wrongRes.passed, false);
  assert.ok(!wrongRes.feedback.includes('4/6'));

  // Undo & enter 4/6
  state = createInitialBridgeState(3);
  state = pickBlueprintNumber(state, 4);
  state = pickBlueprintNumber(state, 6);
  assert.equal(evaluateBridgeTest(state).passed, true);
});

test('Nhịp 4: Laser Saw cuts 3 segments from 5/6 -> 2/6 and supports Undo', () => {
  let state = createInitialBridgeState(4);
  state = toggleSawMode(state);
  assert.equal(state.sawMode, true);

  state = sawOneSegment(state, 'p4');
  state = sawOneSegment(state, 'p4');
  state = sawOneSegment(state, 'p4');
  assert.equal(state.planks[0].num, 2);
  assert.equal(state.scrapCount, 3);

  // Over-cut to 1/6 then undo back to 2/6
  state = sawOneSegment(state, 'p4');
  assert.equal(state.planks[0].num, 1);
  state = undoBridgeState(state);
  assert.equal(state.planks[0].num, 2);

  state = togglePlankPlacement(state, 'p4');
  assert.equal(evaluateBridgeTest(state).passed, true);
});

test('Nhịp 5: Laser Saw locked before sync on 3/4 plank; sync -> 6/8, saw 1/8 termite -> 5/8', () => {
  let state = createInitialBridgeState(5);
  const sawLock = checkSawLock(state);
  assert.equal(sawLock.locked, true);
  assert.equal(sawLock.pointTo, 'btn-subdivide');

  state = subdivideSelectedPlank(state, 'p5');
  assert.equal(state.planks[0].num, 6);
  assert.equal(state.planks[0].den, 8);
  assert.equal(checkSawLock(state).locked, false);

  // Installing before removing termite fails test safely
  const placedWithTermite = togglePlankPlacement(state, 'p5');
  assert.equal(evaluateBridgeTest(placedWithTermite).passed, false);

  // Cut 1/8 termite segment -> 5/8
  state = toggleSawMode(state);
  state = sawOneSegment(state, 'p5');
  assert.equal(state.planks[0].num, 5);
  assert.equal(state.planks[0].termiteSegmentsInGapDen, 0);

  state = togglePlankPlacement(state, 'p5');
  assert.equal(evaluateBridgeTest(state).passed, true);
});

test('Nhịp 6: divides 1m whole plank into 5/5, cuts 2/5 -> 3/5 and passes', () => {
  let state = createInitialBridgeState(6);
  assert.equal(checkSawLock(state).locked, true);
  assert.equal(checkPlankInstallLock(state, 'p6').locked, true);

  state = divideWholePlank(state, 5);
  assert.equal(state.planks[0].num, 5);
  assert.equal(state.planks[0].den, 5);
  assert.equal(checkSawLock(state).locked, false);

  state = toggleSawMode(state);
  state = sawOneSegment(state, 'p6');
  state = sawOneSegment(state, 'p6');
  assert.equal(state.planks[0].num, 3);

  state = togglePlankPlacement(state, 'p6');
  assert.equal(evaluateBridgeTest(state).passed, true);
});

test('Nhịp 7: 1m × 1m area grid produces 2/3 × 1/2 = 2/6 m² and installs onto bridge', () => {
  let state = createInitialBridgeState(7);
  state = updateAreaGrid(state, { lengthDen: 3, lengthNum: 2, widthDen: 2, widthNum: 1 });
  assert.equal(evaluateBridgeTest(state).passed, false);

  state = toggleAreaBoardPlacement(state);
  assert.equal(state.areaGrid.placedOnBridge, true);
  assert.equal(evaluateBridgeTest(state).passed, true);
});

test('Nhịp 8: 2/5 × 3 = 6/5 m with Tap-to-Return and strictly NO mixed numbers', () => {
  let state = createInitialBridgeState(8);
  state = addSupplyPlankToBridge(state);
  state = addSupplyPlankToBridge(state);
  assert.equal(getPlacedLengthOnBridge(state).num, 4);
  assert.equal(evaluateBridgeTest(state).passed, false);

  state = addSupplyPlankToBridge(state);
  assert.equal(getPlacedLengthOnBridge(state).num, 6);
  assert.equal(getPlacedLengthOnBridge(state).den, 5);
  const pass = evaluateBridgeTest(state);
  assert.equal(pass.passed, true);

  // Over-placing 4th plank fails and never mentions mixed number "1 1/5" or "1 3/5"
  state = addSupplyPlankToBridge(state);
  const over = evaluateBridgeTest(state);
  assert.equal(over.passed, false);
  assert.ok(over.feedback.includes('8/5'));
  assert.ok(!over.feedback.includes('1 3/5'));

  state = removeSupplyPlankFromBridge(state);
  assert.equal(evaluateBridgeTest(state).passed, true);
});

test('Nhịp 9: sequential 2-step flow (3/4 × 2/3 = 6/12 -> simplify to 1/2)', () => {
  let state = createInitialBridgeState(9);
  assert.equal(state.level9Step, 1);

  // Wrong dimensions rejected at step 1
  const badConfirm = confirmLevel9Step1(state);
  assert.equal(badConfirm.accepted, false);

  state = updateAreaGrid(state, { lengthDen: 4, lengthNum: 3, widthDen: 3, widthNum: 2 });
  const goodConfirm = confirmLevel9Step1(state);
  assert.equal(goodConfirm.accepted, true);
  state = goodConfirm.nextState;
  assert.equal(state.level9Step, 2);

  // Wrong reduced card fails
  state = selectLevel9ReducedCard(state, { num: 2, den: 3 });
  assert.equal(evaluateBridgeTest(state).passed, false);

  // Correct reduced card 1/2 passes
  state = selectLevel9ReducedCard(state, { num: 1, den: 2 });
  assert.equal(evaluateBridgeTest(state).passed, true);
});

test('All 9 levels summaryLines never contain Grade 5 mixed numbers', () => {
  const mixedNumberPattern = /\b\d+\s+\d+\/\d+\b/;
  for (const lvl of BRIDGE_LEVELS) {
    for (const line of lvl.summaryLines) {
      assert.equal(
        mixedNumberPattern.test(line),
        false,
        `Level ${lvl.id} summary should not contain mixed numbers: "${line}"`
      );
    }
  }
});
