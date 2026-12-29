import type { CSSProperties } from 'react';
import { getCard } from '../data/cards';
import { DICE, HEALTH, type Match, type PlayerId } from '../rules/match';
import { bustChance } from '../rules/odds';
import { otherColor, type Color } from '../savedMatch';
import { shownWizard, type Phase, type Shown } from '../screens/playback';
import { Sprite } from './Sprite';

type Pose = 'idle' | 'cast' | 'brace' | 'win' | 'bust' | 'hit' | 'shrug' | 'down';
type Side = 'left' | 'right';
interface Fighter { player: PlayerId; side: Side; color: Color; name: string; now: Shown; pose: Pose }

const RGB: Record<Color, readonly [number, number, number]> = { blue: [47, 123, 255], red: [255, 59, 74] };

function poseOf(match: Match, player: PlayerId, now: Shown, phase: Phase): Pose {
  const { outcome, duelEnd } = match;
  const isOver = outcome !== null && phase !== 'cards' && phase !== 'roll' && phase !== 'land';
  if (isOver && duelEnd !== null && phase !== 'result') return now.health <= 0 ? 'down' : 'win';
  if (isOver) return outcome.kind === 'tie' ? 'shrug' : outcome.kind === 'win' && outcome.winner === player ? 'brace' : 'hit';
  if (now.status === 'overcharged') return 'bust';
  if (now.status === 'set') return 'brace';
  return now.power > 0 ? 'cast' : 'idle';
}

interface Props {
  match: Match;
  phase: Phase;
  names: readonly [string, string];
  /** The wizard color of seat 1. */
  color: Color;
  /** The seat shown on the left. */
  viewer: PlayerId;
  /** The seat choosing on this device right now, whose hidden cards may be shown. */
  chooser: PlayerId | null;
}

export function Arena({ match, phase, names, color, viewer, chooser }: Props) {
  const fighter = (player: PlayerId, side: Side): Fighter => {
    const now = shownWizard(match, player, phase, player === chooser);
    return { player, side, color: player === 0 ? color : otherColor(color), name: names[player], now, pose: poseOf(match, player, now, phase) };
  };
  const left = fighter(viewer, 'left');
  const right = fighter(viewer === 0 ? 1 : 0, 'right');
  const both = [left, right] as const;
  return (
    <section className="arena" aria-label="Arena">
      <div className="split">{both.map((f) => <Stats key={f.side} {...f} />)}</div>
      <div className="split bars" aria-hidden="true">{both.map((f) => <PowerBar key={f.side} {...f} />)}</div>
      <Stage match={match} phase={phase} left={left} right={right} />
      <div className="split">{both.map((f) => <DiceTray key={f.side} {...f} match={match} phase={phase} />)}</div>
    </section>
  );
}

const Stats = ({ side, color, name, now }: Fighter) => (
  <div className={`stats ${side} ${color}`}>
    <div className="who">
      <strong className="name">{name}</strong>
      <span>Duels won: {now.duels}</span>
      <strong>Health {now.health}</strong>
      <span className="pips" aria-hidden="true">{Array.from({ length: HEALTH }, (_, i) => <i key={i} className={i < now.health ? 'on' : ''} />)}</span>
    </div>
    <div className="power"><b>{now.power}</b><strong>max {now.max}</strong></div>
  </div>
);

const PowerBar = ({ side, color, now }: Fighter) => (
  <div className={`bar ${side} ${color} ${now.status}`}>
    {Array.from({ length: now.max }, (_, i) => <i key={i} className={i < now.power ? 'on' : ''} />)}
  </div>
);

/** Where each staff ends, in pixels from its edge of the stage. */
const REACH = 106;

function Stage({ match, phase, left, right }: { match: Match; phase: Phase; left: Fighter; right: Fighter }) {
  const outcome = phase === 'result' || (phase === 'choose' && match.duelEnd === null) ? match.outcome : null;
  const isDuelOver = match.duelEnd !== null && (phase === 'duel' || phase === 'choose');
  const winner = outcome?.kind === 'win' ? [left, right].find((f) => f.player === outcome.winner)! : null;
  const total = left.now.power + right.now.power;
  // The clash sits where the two powers balance, and mixes the two colors in the same shares.
  const share = total > 0 ? left.now.power / total : 0.5;
  const reach = winner ? (winner.side === 'left' ? 1.2 : -0.2) : share;
  const blend = winner ? (winner.side === 'left' ? 1 : 0) : share;
  const tint = RGB[left.color].map((value, i) => Math.round(value * blend + RGB[right.color][i]! * (1 - blend)));
  const at = `calc(${REACH}px + (100% - ${REACH * 2}px) * ${reach})`;
  const isTie = outcome?.kind === 'tie';
  const isFiring = (f: Fighter) => !isDuelOver && !isTie && (winner ? winner === f : outcome === null && f.now.power > 0);
  const fighters = [left, right];
  const isFireHit = winner?.now.onFire === true;
  const clash = !isDuelOver && (total > 0 || winner) && (outcome === null || winner || isTie) && (
    <div className={`clash${isTie ? ' pop' : ''}${winner ? ' strike' : ''}`} key={outcome ? 'end' : 'clash'}>
      {isFireHit && <Sprite name="effects/blaze" className="blaze" />}
      <span className="star" style={{ color: `rgb(${tint.join()})` }}><Star frame={1} /><Star frame={2} /></span>
    </div>
  );
  const label = isDuelOver ? 'The duel is over'
    : `${left.name} has ${left.now.power} power${left.now.status === 'playing' ? '' : `, ${left.now.status}`}. ${right.name} has ${right.now.power}${right.now.status === 'playing' ? '' : `, ${right.now.status}`}.`;
  return (
    <div className="stage" role="img" aria-label={label} style={{ '--at': at } as CSSProperties}>
      <div className="floor" />
      {fighters.filter(isFiring).map((f) => <Beam key={f.side} {...f} />)}
      {/* A hit lands behind the loser, so the flinch stays in view. */}
      {winner && clash}
      {fighters.map((f) => <WizardSprite key={f.side} {...f} phase={phase} isSaved={phase === 'land' && match.reveals?.[f.player].saved === true} />)}
      {!winner && clash}
      {fighters.map((f) => <Labels key={f.side} {...f} match={match} phase={phase} />)}
    </div>
  );
}

/** A star shape filled with the current text color. */
function Star({ frame }: { frame: 1 | 2 }) {
  const mask = `url(./effects/star-${frame}.png)`;
  return <i style={{ maskImage: mask, WebkitMaskImage: mask }} />;
}

const isMirrored = ({ side, color }: Fighter) => (side === 'left') !== (color === 'blue');

function Beam(fighter: Fighter) {
  const { side, color, now } = fighter;
  const sides = DICE[now.die]!;
  return (
    <div className={`beam ${side}`}>
      {now.onFire && [1, 2].map((n) => <span key={`fire${n}`} className={`flames frame-${n}`} style={{ backgroundImage: `url(./effects/flames-${n}.png)` }} />)}
      {[1, 2].map((n) => <span key={n} className={`ray d${sides} frame-${n}`} style={{ backgroundImage: `url(./beams/${color}-d${sides}-${n}.png)` }} />)}
    </div>
  );
}

function WizardSprite(fighter: Fighter & { phase: Phase; isSaved: boolean }) {
  const { side, color, now, pose, phase, isSaved } = fighter;
  const hasStaff = pose === 'cast' || pose === 'brace';
  // The staff shakes as soon as the next roll could overcharge: harder and faster as the danger grows.
  const danger = pose === 'cast' && phase !== 'roll' && phase !== 'cards' ? bustChance(now) : 0;
  const shake = danger > 0 ? { '--shake': `${(1 + danger * 6).toFixed(1)}px`, '--beat': `${(0.5 - danger * 0.4).toFixed(2)}s` } as CSSProperties : undefined;
  return (
    <div className={`wizard ${side} ${pose}`}>
      <div className={`body${isMirrored(fighter) ? ' mirrored' : ''}`}>
        {hasStaff && <span className={shake ? 'shaking' : undefined} style={shake}><Sprite name={`wizards/${color}-${pose === 'brace' ? 'staffset' : 'staff'}`} className="pose fast" /></span>}
        <Sprite name={`wizards/${color}-${pose}`} className={`pose${pose === 'bust' || pose === 'hit' || pose === 'win' ? ' lively' : ''}`} />
      </div>
      {now.played.includes('arcane-shield') && pose !== 'win' && pose !== 'down' && <Sprite name="effects/bubble" className="bubble" />}
      {isSaved && <span className="spark"><Star frame={1} /><Star frame={1} /></span>}
    </div>
  );
}

/** Words above each wizard: the cards just shown, what they are up to, and Health lost. */
function Labels({ player, side, now, match, phase }: Fighter & { match: Match; phase: Phase }) {
  const reveal = match.reveals?.[player];
  const { outcome } = match;
  const lost = phase !== 'result' || !outcome || outcome.kind === 'tie' ? 0 : outcome.kind === 'both-overcharged' ? 1 : outcome.winner === player ? 0 : outcome.damage;
  const isDuelOver = match.duelEnd !== null && (phase === 'duel' || phase === 'choose');
  const states = isDuelOver ? [] : [
    now.status === 'overcharged' && 'Overcharged', now.status === 'set' && 'Set', phase === 'land' && reveal?.saved && 'Discharged!',
    now.safe && 'Discharge ready', now.onFire && 'Fireball'
  ].filter((text) => typeof text === 'string');
  return (
    <div className={`labels ${side}`}>
      {phase === 'cards' && reveal?.cards.length ? reveal.cards.map((id, i) => <span key={i} className={`chip ${getCard(id).kind}`}>{getCard(id).name}</span>)
        : states.map((text) => <span key={text}>{text}</span>)}
      {lost > 0 && <b className="loss">-{lost}</b>}
    </div>
  );
}

function DiceTray({ player, side, color, now, match, phase }: Fighter & { match: Match; phase: Phase }) {
  const reveal = match.reveals?.[player];
  const sides = DICE[now.die]!;
  const isRolling = phase === 'roll' && reveal?.did === 'roll';
  const isShown = phase !== 'cards' && phase !== 'roll' && reveal?.did === 'roll' && now.faces.length === now.dice && now.faces.every((face) => face <= sides);
  const total = now.faces.reduce((sum, face) => sum + face + now.plus, 0);
  const text = isRolling ? '...' : isShown ? `+${total}` : '';
  return (
    <div className={`tray ${side} ${color}`}>
      {/* A new kind or number of dice remounts this, which plays the change. */}
      <span key={`${sides}-${now.dice}`} className={`dice${now.dice === 2 ? ' two' : ''}`}>
        {Array.from({ length: now.dice }, (_, i) => isRolling
          ? <Sprite key={i} name={`dice/${color}-d${sides}-roll`} className={`die rolling${i === 1 ? ' second' : ''}`} />
          : <span key={i} className={`sprite die${isShown ? ' landed' : ' resting'}`}><img src={`./dice/${color}-d${sides}-${isShown ? now.faces[i] : sides}.png`} alt={isShown ? `Rolled ${now.faces[i]}` : ''} /></span>)}
      </span>
      <span className="tray-text"><b>{text}</b><strong>{now.dice === 2 ? '2 ' : ''}d{sides}{now.plus > 0 ? ' +1' : ''}</strong></span>
    </div>
  );
}
