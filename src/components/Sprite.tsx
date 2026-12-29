import type { CSSProperties } from 'react';

interface Props { name: string; className?: string; style?: CSSProperties }

/** Two-frame pixel art. `name` is the picture's path in public/, without the frame number. */
export const Sprite = ({ name, className = '', style }: Props) => (
  <span className={`sprite ${className}`} style={style} aria-hidden="true">
    {/* Keyed by name, so a new picture never shows the old one while it loads. */}
    <img key={`${name}-1`} src={`./${name}-1.png`} alt="" className="frame-1" />
    <img key={`${name}-2`} src={`./${name}-2.png`} alt="" className="frame-2" />
  </span>
);
