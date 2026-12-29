import { CARDS } from './data/cards';
import { DICE } from './rules/match';

/** Pictures flash if they are fetched as an animation starts, so everything the arena needs loads early. */
export function loadPictures(): void {
  const names: string[] = [];
  for (const frame of [1, 2]) {
    for (const effect of ['flames', 'blaze', 'star', 'bubble']) names.push(`effects/${effect}-${frame}`);
    for (const { id } of CARDS) names.push(`cards/${id}-${frame}`);
    for (const color of ['blue', 'red']) {
      for (const pose of ['idle', 'cast', 'brace', 'staff', 'staffset', 'win', 'bust', 'hit', 'shrug', 'down']) names.push(`wizards/${color}-${pose}-${frame}`);
      for (const sides of DICE) names.push(`beams/${color}-d${sides}-${frame}`, `dice/${color}-d${sides}-roll-${frame}`);
    }
  }
  for (const color of ['blue', 'red']) for (const sides of DICE) for (let n = 1; n <= sides; n++) names.push(`dice/${color}-d${sides}-${n}`);
  for (const name of names) new Image().src = `./${name}.png`;
}
