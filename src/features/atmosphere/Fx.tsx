import type { CSSProperties } from 'react';
import styles from './fx.module.css';

/** One-shot effects drawn on a gravestone right after an action. */
export type GraveFxKind = 'bury' | 'banish' | 'dust';

/** How long a grave keeps its effect before the app clears it. Every effect finishes within this. */
export const GRAVE_FX_MS = 650;

/** Pixel offsets of the dirt clods thrown out of a fresh grave (x, y in px). */
const DIRT: ReadonlyArray<readonly [number, number]> = [
  [-38, -30],
  [-24, -48],
  [-10, -58],
  [8, -54],
  [22, -44],
  [36, -26],
  [-30, -12],
  [30, -10],
];
const WISPS = [-18, 0, 18] as const;
const SPARKLES: ReadonlyArray<readonly [number, number]> = [
  [-30, -40],
  [26, -56],
  [-8, -72],
  [34, -18],
  [-36, -8],
];
const DUST: ReadonlyArray<readonly [number, number]> = [
  [-26, -18],
  [-10, -30],
  [6, -24],
  [22, -14],
  [-2, -40],
];

const at = (dx: number, dy: number, i: number): CSSProperties =>
  ({ '--dx': `${dx}px`, '--dy': `${dy}px`, animationDelay: `${i * 20}ms` }) as CSSProperties;

/**
 * Decorative particles for a grave effect. Callers render this only when motion is allowed;
 * it is aria-hidden and never takes pointer events, so it cannot block anything.
 */
export function GraveFx({ kind }: { kind: GraveFxKind }) {
  return (
    <span className={styles.fx} aria-hidden="true" data-testid={`grave-fx-${kind}`}>
      {kind === 'bury' &&
        DIRT.map(([dx, dy], i) => <span key={i} className={styles.dirt} style={at(dx, dy, i)} />)}
      {kind === 'banish' && (
        <>
          <span className={styles.flash} />
          {WISPS.map((dx, i) => (
            <span key={dx} className={styles.wisp} style={at(dx, -70, i * 3)} />
          ))}
          {SPARKLES.map(([dx, dy], i) => (
            <span key={i} className={styles.sparkle} style={at(dx, dy, i * 2)} />
          ))}
        </>
      )}
      {kind === 'dust' &&
        DUST.map(([dx, dy], i) => <span key={i} className={styles.dust} style={at(dx, dy, i * 2)} />)}
    </span>
  );
}
