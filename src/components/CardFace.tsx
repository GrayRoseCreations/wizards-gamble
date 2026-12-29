import type { Card } from '../data/cards';
import { Sprite } from './Sprite';

export const CardFace = ({ card, full = false }: { card: Card; full?: boolean }) => (
  <>
    <strong>{card.name}</strong>
    <Sprite name={`cards/${card.id}`} className="art" />
    <span className="card-text">{full ? card.text : card.short}</span>
    {full && <span className="card-foot">{card.lasts}</span>}
  </>
);
