import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, DEFAULT_SETTINGS, parseSettings } from '../src/settings';

test('missing or damaged settings fall back to the defaults', () => {
  for (const text of [null, '', 'not json', 'null', '{"fontColor":"red","fontSize":"huge"}']) {
    assert.deepEqual(parseSettings(text), DEFAULT_SETTINGS);
  }
});

test('saved settings are kept', () => {
  const saved = { fontSize: 'large', fontColor: '#000000', pageColor: '#ffffff', name: 'Player One' };
  assert.deepEqual(parseSettings(JSON.stringify(saved)), saved);
});

test('contrast is 21 for black on white', () => assert.equal(Math.round(contrast('#000000', '#ffffff')), 21));
