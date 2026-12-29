import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chordOf, pitchOf, readLine } from '../src/audio/engine';
import { MATCH_SONG, MENU_SONG } from '../src/audio/songs';

test('every line of the music can be played', () => {
  for (const song of [MENU_SONG, MATCH_SONG]) {
    assert.equal(song.lead.length, song.chords.length);
    song.chords.forEach(chordOf);
    for (const line of song.lead) for (const { word } of readLine(line)) pitchOf(word);
    for (const line of [...song.bass, ...song.chime]) for (const { word } of readLine(line)) assert.ok(/^\d$/.test(word));
    for (const line of song.drums) for (const { word } of readLine(line)) assert.ok(/^[ksh]+$/.test(word));
  }
});
