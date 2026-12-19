import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BGM_VOLUME,
  SPEECH_DUCK_FACTOR,
  TEST_THEME_VOLUME_FACTOR,
  clampVolume,
  computeEffectiveBgmGain,
  getBgmThemeForRoute,
  getThemeAudioUrl,
  isValidAudioResponse,
  midiToFrequency,
  parseBgmPreferences,
  serializeBgmPreferences,
} from './bgmLogic.ts';

describe('bgmLogic', () => {
  it('maps every app route to the expected BGM theme and silences teacher dashboard', () => {
    assert.equal(getBgmThemeForRoute('login'), 'menu');
    assert.equal(getBgmThemeForRoute('diagnostic_checking'), 'menu');
    assert.equal(getBgmThemeForRoute('island_map'), 'menu');
    assert.equal(getBgmThemeForRoute('diagnostic'), 'test');
    assert.equal(getBgmThemeForRoute('game1'), 'game1');
    assert.equal(getBgmThemeForRoute('game2'), 'game2');
    assert.equal(getBgmThemeForRoute('game3'), 'game3');
    assert.equal(getBgmThemeForRoute('game4'), 'game4');
    assert.equal(getBgmThemeForRoute('teacher_dashboard'), 'off');
  });

  it('computes effective gain with test attenuation (-30%), speech ducking (25%), and mute', () => {
    assert.equal(
      computeEffectiveBgmGain({ theme: 'menu', enabled: true, volume: 0.4, ducked: false }),
      0.4
    );
    assert.equal(
      computeEffectiveBgmGain({ theme: 'test', enabled: true, volume: 0.4, ducked: false }),
      Number((0.4 * TEST_THEME_VOLUME_FACTOR).toFixed(4))
    );
    assert.equal(
      computeEffectiveBgmGain({ theme: 'game1', enabled: true, volume: 0.4, ducked: true }),
      Number((0.4 * SPEECH_DUCK_FACTOR).toFixed(4))
    );
    assert.equal(
      computeEffectiveBgmGain({ theme: 'test', enabled: true, volume: 0.4, ducked: true }),
      Number((0.4 * TEST_THEME_VOLUME_FACTOR * SPEECH_DUCK_FACTOR).toFixed(4))
    );
    assert.equal(
      computeEffectiveBgmGain({ theme: 'game3', enabled: false, volume: 0.8, ducked: false }),
      0
    );
    assert.equal(
      computeEffectiveBgmGain({ theme: 'off', enabled: true, volume: 0.8, ducked: false }),
      0
    );
  });

  it('builds static mp3 paths and rejects HTML SPA fallback responses', () => {
    assert.equal(getThemeAudioUrl('menu'), '/audio/menu.mp3');
    assert.equal(getThemeAudioUrl('game4'), '/audio/game4.mp3');
    assert.equal(isValidAudioResponse(true, 'audio/mpeg'), true);
    assert.equal(isValidAudioResponse(true, 'audio/mp3'), true);
    assert.equal(isValidAudioResponse(true, 'text/html; charset=utf-8'), false);
    assert.equal(isValidAudioResponse(false, 'audio/mpeg'), false);
    assert.equal(isValidAudioResponse(true, null), false);
  });

  it('safely parses and serializes preferences with clamping and defaults', () => {
    assert.deepEqual(parseBgmPreferences(null), {
      enabled: true,
      volume: DEFAULT_BGM_VOLUME,
    });
    assert.deepEqual(parseBgmPreferences('{broken json'), {
      enabled: true,
      volume: DEFAULT_BGM_VOLUME,
    });
    assert.deepEqual(parseBgmPreferences('{"enabled":false,"volume":1.5}'), {
      enabled: false,
      volume: 1,
    });
    assert.equal(clampVolume(-0.2), 0);
    assert.equal(clampVolume(Number.NaN), DEFAULT_BGM_VOLUME);
    assert.equal(
      serializeBgmPreferences({ enabled: true, volume: 0.345 }),
      '{"enabled":true,"volume":0.35}'
    );
  });

  it('converts MIDI note numbers accurately to Hz', () => {
    assert.equal(Math.round(midiToFrequency(69)), 440);
    assert.equal(Math.round(midiToFrequency(60) * 100) / 100, 261.63);
  });
});
