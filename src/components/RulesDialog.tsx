import { useState } from 'react';
import { CARDS } from '../data/cards';
import { CardFace } from './CardFace';
import { Dialog } from './Dialog';

export function RulesDialog({ onClose }: { onClose: () => void }) {
  const [showCards, setShowCards] = useState(false);
  return (
    <Dialog title={showCards ? 'Card List' : 'Rules'} onClose={onClose}>
      <button type="button" onClick={() => setShowCards(!showCards)}>{showCards ? 'Back to rules' : 'Card List'}</button>
      {showCards ? (
        <ul className="card-list">
          {CARDS.map((card) => <li key={card.id}><div className={`card ${card.kind}`}><CardFace card={card} full /></div><span className="muted">{card.count} in deck</span></li>)}
        </ul>
      ) : (
        <ul className="rules">
          <li><strong>Goal:</strong> bring the enemy from 10 Health to 0. The first to win 2 duels wins the match.</li>
          <li><strong>Each round:</strong> you both start at 0 power and draw until you hold 3 cards.</li>
          <li><strong>Choose together:</strong> play any cards, then roll or Set. Both choices are shown at the same time.</li>
          <li><strong>Roll:</strong> adds your die to your power.</li>
          <li><strong>Set:</strong> locks your power for the round. Reaching your max exactly sets you too.</li>
          <li><strong>Overcharge:</strong> going over your max drops your power to 0 and ends your round.</li>
          <li><strong>When one player is done,</strong> the other keeps going alone until they set or overcharge.</li>
          <li><strong>Higher power wins</strong> and the loser loses 2 Health. If one player overcharged, the other wins.</li>
          <li><strong>A tie costs both of you 1 Health.</strong> So does both overcharging.</li>
          <li><strong>Watch the staff:</strong> it shakes when your next roll could overcharge. The harder it shakes, the bigger the risk.</li>
          <li><strong>Dice sizes:</strong> d2 (a coin), d4, d6 and d8. You normally roll a d6.</li>
          <li><strong>Same card twice in a round:</strong> two Arcane Shields or two Constraints add up. Gamble and the orange cards can only be played once a round.</li>
          <li><strong>Tied duel:</strong> if both fall in the same round, the duel counts for nobody and you play another.</li>
          <li><strong>Empty deck:</strong> your discard pile is shuffled into a new one.</li>
        </ul>
      )}
    </Dialog>
  );
}
