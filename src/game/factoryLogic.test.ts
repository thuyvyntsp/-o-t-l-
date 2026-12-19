import test from 'node:test';
import assert from 'node:assert/strict';
import { FACTORY_LEVELS } from './factoryLevels';
import {
  applyFactorySimplifyDivisor,
  clearSlot,
  createInitialFactoryState,
  divideTankIntoParts,
  evaluateFactoryPrimaryAction,
  flipInvertValve,
  getFactorySpotlightTarget,
  pickNumberTile,
  selectFractionChoice,
  selectWholeChoice,
  toggleBottlePour,
  toggleHoneyJar,
  toggleOrangeTray,
  toggleTankTier,
  undoFactoryAction,
} from './factoryLogic';

test('FACTORY_LEVELS defines 9 batches across 3 stages with zero Grade 5 mixed numbers', () => {
  assert.equal(FACTORY_LEVELS.length, 9);
  const mixedNumberRegex = /\b\d+\s+\d+\/\d+\b/;
  for (const lvl of FACTORY_LEVELS) {
    assert.equal(mixedNumberRegex.test(lvl.title), false, `Mixed number in title ${lvl.id}`);
    assert.equal(mixedNumberRegex.test(lvl.foremanIntro), false, `Mixed number in intro ${lvl.id}`);
    for (const line of lvl.summaryLines) {
      assert.equal(mixedNumberRegex.test(line), false, `Mixed number in summary ${lvl.id}`);
    }
  }
});

test('Batch 1: multiplies 3/4 × 1/2 -> 3/8 with Tap-to-Return and Undo', () => {
  let st = createInitialFactoryState(1);
  assert.equal(getFactorySpotlightTarget(st), 'number-tile');
  assert.equal(evaluateFactoryPrimaryAction(st).passed, false);

  st = pickNumberTile(st, 3).state;
  assert.equal(st.slotNum, 3);
  assert.equal(st.activeSlot, 'den');
  st = pickNumberTile(st, 8).state;
  assert.equal(st.slotDen, 8);
  assert.equal(getFactorySpotlightTarget(st), 'launch-btn');
  assert.equal(evaluateFactoryPrimaryAction(st).passed, true);

  // Tap-to-return clears numerator cleanly
  st = clearSlot(st, 'num');
  assert.equal(st.slotNum, null);
  assert.equal(evaluateFactoryPrimaryAction(st).passed, false);

  // Undo restores 3
  st = undoFactoryAction(st);
  assert.equal(st.slotNum, 3);
});

test('Batch 2: pours 3 strawberry bottles (2/5 × 3 -> 6/5) with Lock Guide before pouring all 3', () => {
  let st = createInitialFactoryState(2);
  // Trying to pick fraction choice before pouring 3 bottles is locked
  const locked = selectFractionChoice(st, { num: 6, den: 5 });
  assert.equal(locked.blockedByLock, true);

  st = toggleBottlePour(st, 0);
  st = toggleBottlePour(st, 1);
  assert.equal(evaluateFactoryPrimaryAction(st).lockGuideTarget, 'bottle-pour');

  st = toggleBottlePour(st, 2);
  assert.equal(st.pouredBottles.length, 3);
  assert.equal(getFactorySpotlightTarget(st), 'fraction-choice');

  // Wrong fraction rejected
  let wrongSt = selectFractionChoice(st, { num: 6, den: 15 }).state;
  assert.equal(evaluateFactoryPrimaryAction(wrongSt).passed, false);

  // Correct 6/5 accepted (never 1 1/5)
  st = selectFractionChoice(st, { num: 6, den: 5 }).state;
  assert.equal(evaluateFactoryPrimaryAction(st).passed, true);
});

test('Batch 3: multiplies 2/3 × 3/4 -> 6/12 then requires simplify to 1/2 before launch', () => {
  let st = createInitialFactoryState(3);
  // Simplify locked until 6/12 entered
  assert.equal(applyFactorySimplifyDivisor(st, 2).blockedByLock, true);

  st = pickNumberTile(st, 6).state;
  st = pickNumberTile(st, 12).state;
  assert.deepEqual(st.simplifiedFraction, { num: 6, den: 12 });

  // Launching at 6/12 blocked with simplify lock guide
  const beforeSimp = evaluateFactoryPrimaryAction(st);
  assert.equal(beforeSimp.passed, false);
  assert.equal(beforeSimp.lockGuideTarget, 'simplify-btn');

  // Simplify via ÷2 then ÷3 -> 1/2
  const r1 = applyFactorySimplifyDivisor(st, 2);
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.state.simplifiedFraction, { num: 3, den: 6 });
  const r2 = applyFactorySimplifyDivisor(r1.state, 3);
  assert.equal(r2.ok, true);
  assert.deepEqual(r2.state.simplifiedFraction, { num: 1, den: 2 });
  assert.equal(evaluateFactoryPrimaryAction(r2.state).passed, true);

  // Also works directly via ÷6
  const direct = applyFactorySimplifyDivisor(st, 6);
  assert.equal(direct.ok, true);
  assert.deepEqual(direct.state.simplifiedFraction, { num: 1, den: 2 });
});

test('Batch 4: locks honey jars until Invert Valve flipped (3/4 : 1/4 -> 3 jars)', () => {
  let st = createInitialFactoryState(4);
  assert.equal(toggleHoneyJar(st, 0).blockedByLock, true);
  assert.equal(evaluateFactoryPrimaryAction(st).lockGuideTarget, 'flip-valve');

  st = flipInvertValve(st);
  st = toggleHoneyJar(st, 0).state;
  st = toggleHoneyJar(st, 1).state;
  assert.equal(evaluateFactoryPrimaryAction(st).passed, false);

  st = toggleHoneyJar(st, 2).state;
  assert.equal(evaluateFactoryPrimaryAction(st).passed, true);

  // Tap-to-return removes jar
  st = toggleHoneyJar(st, 2).state;
  assert.equal(st.placedJars.length, 2);
});

test('Batch 5: locks slots until Invert Valve flipped (2/3 : 3/5 -> 2/3 × 5/3 = 10/9)', () => {
  let st = createInitialFactoryState(5);
  assert.equal(pickNumberTile(st, 10).blockedByLock, true);

  st = flipInvertValve(st);
  st = pickNumberTile(st, 10).state;
  st = pickNumberTile(st, 9).state;
  assert.equal(evaluateFactoryPrimaryAction(st).passed, true);
});

test('Batch 6: 4/5 : 2 -> flip to 4/5 × 1/2 -> 4/10 -> simplify ÷2 -> 2/5', () => {
  let st = createInitialFactoryState(6);
  assert.equal(pickNumberTile(st, 4).blockedByLock, true);

  st = flipInvertValve(st);
  st = pickNumberTile(st, 4).state;
  st = pickNumberTile(st, 10).state;
  assert.equal(evaluateFactoryPrimaryAction(st).lockGuideTarget, 'simplify-btn');

  // ÷3 rejected
  assert.equal(applyFactorySimplifyDivisor(st, 3).ok, false);
  // ÷2 -> 2/5
  const simp = applyFactorySimplifyDivisor(st, 2);
  assert.equal(simp.ok, true);
  assert.deepEqual(simp.state.simplifiedFraction, { num: 2, den: 5 });
  assert.equal(evaluateFactoryPrimaryAction(simp.state).passed, true);
});

test('Batch 7: 2/3 of 12 oranges -> select 2 of 3 trays + confirm 8', () => {
  let st = createInitialFactoryState(7);
  assert.equal(selectWholeChoice(st, 8).blockedByLock, true);

  st = toggleOrangeTray(st, 0);
  st = toggleOrangeTray(st, 2);
  assert.equal(st.selectedTrays.length, 2);
  assert.equal(getFactorySpotlightTarget(st), 'whole-choice');

  st = selectWholeChoice(st, 8).state;
  assert.equal(evaluateFactoryPrimaryAction(st).passed, true);
});

test('Batch 8: 3/5 of 20L milk -> divide into 5 parts (4L each) -> pick 3 tiers -> confirm 12L', () => {
  let st = createInitialFactoryState(8);
  assert.equal(toggleTankTier(st, 0).blockedByLock, true);
  assert.equal(evaluateFactoryPrimaryAction(st).lockGuideTarget, 'divide-tank');

  st = divideTankIntoParts(st);
  st = toggleTankTier(st, 0).state;
  st = toggleTankTier(st, 1).state;
  st = toggleTankTier(st, 2).state;
  assert.equal(st.selectedTiers.length, 3);

  st = selectWholeChoice(st, 12).state;
  assert.equal(evaluateFactoryPrimaryAction(st).passed, true);
});

test('Batch 9: strict 2-step finale (Step 1: 2/5 of 15L = 6L -> transfer -> Step 2: 6 : 3/4 = 8 bottles)', () => {
  let st = createInitialFactoryState(9);
  assert.equal(st.finaleStep, 1);

  // Step 1
  st = divideTankIntoParts(st);
  st = toggleTankTier(st, 0).state;
  st = toggleTankTier(st, 1).state;
  const step1Eval = evaluateFactoryPrimaryAction(st);
  assert.equal(step1Eval.passed, false);
  assert.equal(step1Eval.isFinaleStep1Advance, true);
  assert.ok(step1Eval.nextState);

  // Step 2
  st = step1Eval.nextState!;
  assert.equal(st.finaleStep, 2);
  assert.equal(selectWholeChoice(st, 8).blockedByLock, true);

  st = flipInvertValve(st);
  st = selectWholeChoice(st, 8).state;
  assert.equal(evaluateFactoryPrimaryAction(st).passed, true);
});
