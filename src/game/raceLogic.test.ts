import test from 'node:test';
import assert from 'node:assert/strict';
import { RACE_LEVELS, RACE_STAGES } from './raceLevels';
import {
  applyFuelDivisor,
  chooseGateForCurrentCard,
  clearInspectionSlot,
  clearReciprocalSlot,
  confirmFinaleStep1,
  createInitialRaceState,
  evaluateRaceLaunch,
  flipReciprocalCard,
  getRecommendedRaceTarget,
  pickInspectionNumber,
  pickReciprocalNumber,
  resetRaceState,
  selectCompareLane,
  selectCompareSign,
  setInspectionSlot,
  syncCompareLaneA,
  syncSortCarsToEighths,
  toggleCarOnPodium,
  undoRaceState,
} from './raceLogic';

test('RACE_LEVELS defines 9 laps across 3 stages and strictly avoids Grade 5 mixed numbers', () => {
  assert.equal(RACE_STAGES.length, 3);
  assert.equal(RACE_LEVELS.length, 9);
  assert.deepEqual(
    RACE_LEVELS.map((l) => l.id),
    [1, 2, 3, 4, 5, 6, 7, 8, 9]
  );

  // Mixed-number pattern like "1 3/4" or "1 2/3" must never appear in Grade 4 text
  const mixedNumberPattern = /\b\d+\s+\d+\/\d+\b/;
  for (const level of RACE_LEVELS) {
    assert.equal(mixedNumberPattern.test(level.technicianIntro), false, `Lap ${level.id} intro has mixed number`);
    assert.equal(level.summaryLines.length, 2, `Lap ${level.id} must have 2 summary lines`);
    for (const line of level.summaryLines) {
      assert.equal(mixedNumberPattern.test(line), false, `Lap ${level.id} summary has mixed number: ${line}`);
    }
  }
});

test('Lap 1: simplifies 4/8 via ÷2 -> ÷2 or directly ÷4, rejects ÷3, supports Undo', () => {
  let state = createInitialRaceState(1);
  assert.deepEqual(state.currentFraction, { num: 4, den: 8 });

  // Invalid divisor ÷3
  const bad = applyFuelDivisor(state, 3);
  assert.equal(bad.accepted, false);
  assert.match(bad.message, /cùng chia hết/i);

  // Two-step ÷2 -> 2/4 -> ÷2 -> 1/2
  const step1 = applyFuelDivisor(state, 2);
  assert.equal(step1.accepted, true);
  assert.deepEqual(step1.nextState.currentFraction, { num: 2, den: 4 });
  assert.equal(evaluateRaceLaunch(step1.nextState).passed, false);

  const step2 = applyFuelDivisor(step1.nextState, 2);
  assert.equal(step2.accepted, true);
  assert.deepEqual(step2.nextState.currentFraction, { num: 1, den: 2 });
  assert.equal(getRecommendedRaceTarget(step2.nextState), 'launch-btn');
  assert.equal(evaluateRaceLaunch(step2.nextState).passed, true);

  // Undo back to 2/4, then Undo back to 4/8, then direct ÷4
  const back1 = undoRaceState(step2.nextState);
  assert.deepEqual(back1.currentFraction, { num: 2, den: 4 });
  const back2 = undoRaceState(back1);
  assert.deepEqual(back2.currentFraction, { num: 4, den: 8 });

  const direct = applyFuelDivisor(back2, 4);
  assert.equal(direct.accepted, true);
  assert.deepEqual(direct.nextState.currentFraction, { num: 1, den: 2 });
  assert.equal(evaluateRaceLaunch(direct.nextState).passed, true);
});

test('Lap 2: simplifies 6/9 via ÷3 and rejects ÷2 and ÷5', () => {
  const state = createInitialRaceState(2);
  assert.equal(applyFuelDivisor(state, 2).accepted, false);
  assert.equal(applyFuelDivisor(state, 5).accepted, false);

  const ok = applyFuelDivisor(state, 3);
  assert.equal(ok.accepted, true);
  assert.deepEqual(ok.nextState.currentFraction, { num: 2, den: 3 });
  assert.equal(evaluateRaceLaunch(ok.nextState).passed, true);
});

test('Lap 3: reverse inspection board accepts 2/3, supports tap-to-clear & rejects 8/12', () => {
  let state = createInitialRaceState(3);
  assert.equal(evaluateRaceLaunch(state).locked, true);

  state = pickInspectionNumber(state, 8);
  state = pickInspectionNumber(state, 12);
  assert.equal(evaluateRaceLaunch(state).passed, false);

  state = clearInspectionSlot(state, 'num');
  state = clearInspectionSlot(state, 'den');
  state = setInspectionSlot(state, 'num');
  state = pickInspectionNumber(state, 2);
  state = pickInspectionNumber(state, 3);
  assert.equal(evaluateRaceLaunch(state).passed, true);
});

test('Lap 4: compares same-denominator 5/7 > 3/7 and picks Lane A', () => {
  let state = createInitialRaceState(4);
  assert.equal(evaluateRaceLaunch(state).locked, true);

  state = selectCompareSign(state, '>');
  assert.equal(evaluateRaceLaunch(state).locked, true);

  const wrongLane = selectCompareLane(state, 'B');
  assert.equal(wrongLane.accepted, true);
  assert.equal(evaluateRaceLaunch(wrongLane.nextState).passed, false);

  const rightLane = selectCompareLane(wrongLane.nextState, 'A');
  assert.equal(evaluateRaceLaunch(rightLane.nextState).passed, true);
});

test('Lap 5: sequential compare-to-1 cards (4/5 -> <1, 6/6 -> =1, 7/4 -> >1) then launch', () => {
  let state = createInitialRaceState(5);
  assert.equal(evaluateRaceLaunch(state).locked, true);

  // Wrong gate for 4/5
  const wrong1 = chooseGateForCurrentCard(state, '>1');
  assert.equal(wrong1.accepted, false);
  assert.equal(wrong1.nextState.compareOneIndex, 0);

  // Correct 4/5 -> <1
  const ok1 = chooseGateForCurrentCard(state, '<1');
  assert.equal(ok1.accepted, true);
  assert.equal(ok1.completedAllCards, false);
  assert.equal(ok1.nextState.compareOneIndex, 1);

  // Correct 6/6 -> =1
  const ok2 = chooseGateForCurrentCard(ok1.nextState, '=1');
  assert.equal(ok2.accepted, true);
  assert.equal(ok2.nextState.compareOneIndex, 2);

  // Correct 7/4 -> >1
  const ok3 = chooseGateForCurrentCard(ok2.nextState, '>1');
  assert.equal(ok3.accepted, true);
  assert.equal(ok3.completedAllCards, true);
  assert.equal(evaluateRaceLaunch(ok3.nextState).passed, true);
});

test('Lap 6: locks lane pick until Lane A 2/3 is synced to 4/6, then picks Lane B 5/6', () => {
  let state = createInitialRaceState(6);
  assert.equal(getRecommendedRaceTarget(state), 'lane-sync');

  // Locked before sync
  const lockedPick = selectCompareLane(state, 'B');
  assert.equal(lockedPick.accepted, false);
  assert.equal(lockedPick.locked, true);

  // Sync Lane A
  state = syncCompareLaneA(state);
  assert.equal(state.laneASynced, true);
  assert.equal(getRecommendedRaceTarget(state), 'lane-pick');

  // Pick Lane B (5/6 > 4/6)
  const picked = selectCompareLane(state, 'B');
  assert.equal(picked.accepted, true);
  assert.equal(picked.locked, false);
  assert.equal(evaluateRaceLaunch(picked.nextState).passed, true);
});

test('Lap 7: reciprocal gate for 3/5 accepts both flip button and manual tile placement 5/3', () => {
  let state = createInitialRaceState(7);

  // Flip button path
  const flipped = flipReciprocalCard(state);
  assert.equal(flipped.cardFlipped, true);
  assert.equal(flipped.reciprocalNum, 5);
  assert.equal(flipped.reciprocalDen, 3);
  assert.equal(evaluateRaceLaunch(flipped).passed, true);

  // Manual path after clear
  state = clearReciprocalSlot(flipped, 'num');
  state = clearReciprocalSlot(state, 'den');
  assert.equal(evaluateRaceLaunch(state).locked, true);
  state = pickReciprocalNumber(state, 5);
  state = pickReciprocalNumber(state, 3);
  assert.equal(evaluateRaceLaunch(state).passed, true);
});

test('Lap 8: syncs 3 cars to /8 and sorts 1/2 -> 5/8 -> 3/4 with tap-to-return', () => {
  let state = createInitialRaceState(8);
  state = syncSortCarsToEighths(state);
  assert.equal(state.carsSyncedToEighths, true);

  // Wrong order first
  state = toggleCarOnPodium(state, 'car_red'); // 3/4
  state = toggleCarOnPodium(state, 'car_blue'); // 1/2
  state = toggleCarOnPodium(state, 'car_gold'); // 5/8
  assert.equal(evaluateRaceLaunch(state).passed, false);

  // Reset and place correct order: 1/2 (blue) -> 5/8 (gold) -> 3/4 (red)
  state = resetRaceState(8);
  state = syncSortCarsToEighths(state);
  state = toggleCarOnPodium(state, 'car_blue');
  state = toggleCarOnPodium(state, 'car_gold');
  state = toggleCarOnPodium(state, 'car_red');
  assert.equal(evaluateRaceLaunch(state).passed, true);

  // Tap-to-return removes car_gold cleanly
  const removed = toggleCarOnPodium(state, 'car_gold');
  assert.deepEqual(removed.podiumSlots, ['car_blue', null, 'car_red']);
});

test('Lap 9: strict 2-step finale (6/10 -> 3/5 -> confirm -> reciprocal 5/3 -> victory)', () => {
  let state = createInitialRaceState(9);
  assert.equal(state.finaleStep, 1);

  // Cannot confirm before simplifying 6/10
  assert.equal(confirmFinaleStep1(state).advanced, false);
  // Invalid divisors rejected
  assert.equal(applyFuelDivisor(state, 3).accepted, false);
  assert.equal(applyFuelDivisor(state, 5).accepted, false);

  // Simplify 6/10 ÷ 2 -> 3/5
  const simplified = applyFuelDivisor(state, 2);
  assert.equal(simplified.accepted, true);
  assert.deepEqual(simplified.nextState.currentFraction, { num: 3, den: 5 });

  // Confirm step 1 -> step 2
  const step2 = confirmFinaleStep1(simplified.nextState);
  assert.equal(step2.advanced, true);
  assert.equal(step2.nextState.finaleStep, 2);

  // Flip 3/5 -> 5/3 and launch to finish
  const flipped = flipReciprocalCard(step2.nextState);
  assert.equal(flipped.reciprocalNum, 5);
  assert.equal(flipped.reciprocalDen, 3);
  assert.equal(evaluateRaceLaunch(flipped).passed, true);
});
