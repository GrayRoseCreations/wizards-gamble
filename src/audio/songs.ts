import type { Song } from './engine';

/** A sly swagger, like a card shark walking in. */
export const MENU_SONG: Song = {
  bar: 2.1, swing: 0.3,
  chords: [
    'Cm', 'Fm', 'G7', 'Cm', 'Cm', 'Ab', 'G7', 'Cm',
    'Fm', 'Cm', 'D7', 'G7', 'Ab', 'Bb', 'G7', 'Cm'
  ],
  lead: [
    'C5 . Eb5 - D5 C5 G4 -',
    'Ab4 - C5 - F5 - Eb5 D5',
    'B4 - D5 - F5 - D5 -',
    'Eb5 - C5 - G4 - . .',
    'C5 . Eb5 - D5 C5 G5 -',
    'Ab5 - G5 - Eb5 - C5 -',
    'D5 - F5 Eb5 D5 - B4 -',
    'C5 - - - . . G4 .',
    'F5 - Ab5 - G5 - F5 -',
    'Eb5 - G5 - Eb5 - C5 -',
    'F#5 - A5 - F#5 - D5 -',
    'G5 - F5 - D5 - B4 -',
    'C5 - Eb5 - Ab5 - G5 -',
    'F5 - D5 - Bb5 - Ab5 -',
    'G5 - F5 D5 B4 - D5 -',
    'C5 - - - . . . .'
  ],
  bass: ['1 . 5 . 8 . 5 .', '1 . 5 . 1 3 5 .'],
  chime: ['. 1 . 2 . 1 . 2'],
  drums: ['k h s h k h s h']
};

/** A quick duel. */
export const MATCH_SONG: Song = {
  bar: 1.6,
  chords: [
    'Am', 'E7', 'Am', 'E7', 'F', 'C', 'Dm', 'E7',
    'Am', 'G', 'F', 'E7', 'Dm', 'Am', 'E7', 'Am'
  ],
  lead: [
    'A4 B4 C5 E5 - C5 E5 -',
    'G#5 - E5 D5 B4 - G#4 -',
    'A4 C5 E5 A5 - E5 C5 -',
    'B4 - D5 - E5 - - -',
    'F5 - A5 - F5 - C5 -',
    'E5 - G5 - E5 - C5 -',
    'D5 - F5 - A5 G5 F5 -',
    'E5 - - - G#5 - B5 -',
    'C6 - A5 - E5 - A5 -',
    'B5 - G5 - D5 - G5 -',
    'A5 - F5 - C5 - F5 -',
    'G#5 - E5 - B4 - - -',
    'D5 F5 A5 F5 D5 - F5 -',
    'C5 E5 A5 E5 C5 - E5 -',
    'B4 D5 G#5 E5 D5 - B4 -',
    'A4 - - - A5 . . .'
  ],
  bass: ['1 . 8 . 5 . 8 .', '1 1 8 1 5 1 8 1'],
  chime: ['0 2 1 2 3 2 1 2 0 2 1 2 3 2 1 2'],
  drums: ['k . h . s . h . k . h k s . h .']
};
