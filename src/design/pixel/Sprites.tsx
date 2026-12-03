import type { ReactNode } from 'react';
import type { Art } from './art';
import {
  COIN,
  CRACKS,
  CRYSTAL_BALL,
  ENGRAVING,
  ENVELOPE,
  FLAME,
  FLOWER,
  HAND,
  LANTERN,
  PUMPKIN,
  RAVEN,
  SCROLL,
  SKULL,
  SPARK,
  STONE,
  VINES,
} from './art';
import { PixelSprite } from './PixelSprite';
import type { Palette } from './PixelSprite';

interface Small {
  scale?: number;
  label?: string;
  className?: string;
}

const make =
  (art: Art) =>
  ({ scale = 3, label, className }: Small) => <PixelSprite layers={[art]} scale={scale} label={label} className={className} />;

export const Coin = make(COIN);
export const Skull = make(SKULL);
export const Flame = make(FLAME);
export const Scroll = make(SCROLL);
export const Envelope = make(ENVELOPE);
export const CrystalBall = make(CRYSTAL_BALL);
export const Flower = make(FLOWER);
export const ZombieHand = make(HAND);
export const Spark = make(SPARK);

export const DECORATION_ART: Record<string, Art> = {
  lantern: LANTERN,
  pumpkin: PUMPKIN,
  flowers: FLOWER,
  raven: RAVEN,
};

export function Decoration({ id, scale = 4, label }: { id: string; scale?: number; label?: string }) {
  return <PixelSprite layers={[DECORATION_ART[id] ?? FLOWER]} scale={scale} label={label} />;
}

/** Gravestone body colours per collectible style. `ink` is the text colour used on top. */
export const STONE_STYLES: Record<string, { palette: Palette; ink: string }> = {
  classic: { palette: { s: '#B8A9D9', h: '#F2ECFF', d: '#8E7DB8' }, ink: '#120F23' },
  mossy: { palette: { s: '#93AE8C', h: '#CDE5BE', d: '#62805F' }, ink: '#120F23' },
  obsidian: { palette: { s: '#4A4066', h: '#6B5F8C', d: '#2C2142' }, ink: '#F2ECFF' },
  rose: { palette: { s: '#E8B4C8', h: '#FFE0EC', d: '#C4849E' }, ink: '#120F23' },
};

export type StoneKind = 'normal' | 'warning' | 'critical' | 'cancelled' | 'kept';

export interface GravestoneArtProps {
  kind: StoneKind;
  styleId?: string;
  scale?: number;
  /** Colour of the cracks, from `pixelStateFor`. */
  cracks?: string;
}

/** The tombstone sprite for one visual state. Cracks, vines and the stone itself are layers of one pixel grid. */
export function GravestoneArt({ kind, styleId = 'classic', scale = 8, cracks }: GravestoneArtProps) {
  const look = STONE_STYLES[styleId] ?? STONE_STYLES.classic!;
  const layers: Art[] = [STONE, ENGRAVING];
  if (cracks) layers.push(CRACKS);
  if (kind === 'cancelled') layers.push(VINES);
  return <PixelSprite layers={layers} palette={{ ...look.palette, ...(cracks ? { c: cracks } : {}) }} scale={scale} />;
}

/** Dark brand squares. White text on each is above 7:1. */
export const MONOGRAM_COLOURS = ['#36286e', '#216045', '#60325d', '#853a50', '#2e4d79', '#725223'];

/** Two letters for a name: the initials of the first two words, or the first two letters of one word. */
export function monogramLetters(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length > 1 ? words.slice(0, 2).map((w) => [...w][0]) : [...words[0]!].slice(0, 2);
  return letters.join('').toUpperCase();
}

export const monogramColour = (name: string): string =>
  MONOGRAM_COLOURS[[...name.toLowerCase()].reduce((n, ch) => n + ch.codePointAt(0)!, 0) % MONOGRAM_COLOURS.length]!;

/** Original monogram badge: two letters on a brand-coloured square. Stands in for brand logos. */
export function Monogram({ name, size = 28, children }: { name: string; size?: number; children?: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      data-monogram
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        minWidth: size,
        height: Math.round(size * 0.86),
        padding: '0 3px',
        background: monogramColour(name),
        color: '#ffffff',
        border: '1px solid #ece3ff',
        boxShadow: '2px 2px 0 #21152e',
        fontFamily: 'var(--font-display)',
        fontSize: Math.max(8, Math.round(size * 0.28)),
        lineHeight: 1,
      }}
    >
      {children ?? monogramLetters(name)}
    </span>
  );
}
