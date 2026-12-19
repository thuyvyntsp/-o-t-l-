import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SFX_VOLUME,
  clampSfxVolume,
  classifyAddedElementSfx,
  classifyAnimationClassSfx,
  classifyButtonSfx,
  parseSfxPreferences,
  serializeSfxPreferences,
  shouldDedupeSfx,
} from './sfxLogic.ts';

describe('sfxLogic', () => {
  it('parses and serializes SFX preferences safely with default 0.5 volume', () => {
    assert.deepEqual(parseSfxPreferences(null), {
      sfxEnabled: true,
      sfxVolume: DEFAULT_SFX_VOLUME,
    });
    assert.deepEqual(parseSfxPreferences('{invalid'), {
      sfxEnabled: true,
      sfxVolume: DEFAULT_SFX_VOLUME,
    });
    assert.deepEqual(parseSfxPreferences('{"sfxEnabled":false,"sfxVolume":1.4}'), {
      sfxEnabled: false,
      sfxVolume: 1,
    });
    assert.equal(clampSfxVolume(-0.3), 0);
    assert.equal(clampSfxVolume(Number.NaN), DEFAULT_SFX_VOLUME);
    assert.equal(
      serializeSfxPreferences({ sfxEnabled: true, sfxVolume: 0.345 }),
      '{"sfxEnabled":true,"sfxVolume":0.35}'
    );
  });

  it('prevents duplicate SFX firing inside the 40ms window', () => {
    assert.equal(shouldDedupeSfx(0, 100), false);
    assert.equal(shouldDedupeSfx(1000, 1020), true);
    assert.equal(shouldDedupeSfx(1000, 1040), false);
  });

  it('classifies interactive buttons accurately across all 8 sound categories', () => {
    assert.equal(classifyButtonSfx({ text: 'Chốt đáp án', explicitSfx: 'correct' }), 'correct');
    assert.equal(classifyButtonSfx({ text: 'Ẩn', explicitSfx: 'none' }), null);
    assert.equal(classifyButtonSfx({ text: 'Bắt đầu', disabled: true }), null);
    assert.equal(classifyButtonSfx({ text: 'Lệch vạch', disabled: true }), 'locked');
    assert.equal(classifyButtonSfx({ text: 'Lùi 1 bước' }), 'undo');
    assert.equal(classifyButtonSfx({ text: 'Làm lại' }), 'undo');
    assert.equal(classifyButtonSfx({ text: 'Chia nhỏ vạch (×2)' }), 'tool');
    assert.equal(classifyButtonSfx({ text: '÷ 2' }), 'tool');
    assert.equal(classifyButtonSfx({ ariaLabel: 'Lật van đảo ngược' }), 'tool');
    assert.equal(classifyButtonSfx({ role: 'radio', testId: 'option-B' }), 'place');
    assert.equal(classifyButtonSfx({ ariaLabel: 'Miếng pizza 1 của bánh 1' }), 'place');
    assert.equal(classifyButtonSfx({ text: 'Nghe đọc đề' }), 'click');
    assert.equal(classifyButtonSfx({ text: 'Về Bản đồ' }), 'click');
  });

  it('maps DOM outcome testids and retry animations to correct, wrong, locked, and robot SFX', () => {
    assert.equal(classifyAddedElementSfx('tutor-msg-robot'), 'robot');
    assert.equal(classifyAddedElementSfx('bridge-tutor-msg-robot'), 'robot');
    assert.equal(classifyAddedElementSfx('race-tutor-msg-robot'), 'robot');
    assert.equal(classifyAddedElementSfx('happy-feedback-bubble'), 'correct');
    assert.equal(classifyAddedElementSfx('bridge-victory-modal'), 'correct');
    assert.equal(classifyAddedElementSfx('diagnostic-summary'), 'correct');
    assert.equal(classifyAddedElementSfx('confused-feedback-bubble'), 'wrong');
    assert.equal(classifyAddedElementSfx('lock-guide-arrow'), 'locked');
    assert.equal(classifyAddedElementSfx('unrelated-id'), null);
    assert.equal(classifyAnimationClassSfx('bridge-truck-braking'), 'wrong');
    assert.equal(classifyAnimationClassSfx('race-car-rev-fail'), 'wrong');
    assert.equal(classifyAnimationClassSfx('race-car-idle'), null);
  });
});
