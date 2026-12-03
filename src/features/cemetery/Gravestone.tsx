import { forwardRef } from 'react';
import type { CSSProperties, FocusEvent, KeyboardEvent } from 'react';
import { pixelStateFor } from '../../domain/pixelState';
import type { Grave } from '../../domain/trial';
import { GravestoneArt, Monogram, PixelIcon, STONE_STYLES, Spark, ZombieHand } from '../../design/pixel';
import { longStatus, plateText, statusText } from './format';
import styles from './cemetery.module.css';

/** Integer scales of the 16x20 stone sprite: front row and back row. */
const FRONT_SCALE = 8;
const BACK_SCALE = 6;

export interface GravestoneProps {
  grave: Grave;
  now: Date;
  selected: boolean;
  /** Drawn with the green outline: the grave shown in the details panel. */
  highlighted?: boolean;
  styleId: string;
  /** Drawn smaller, as part of the back row. */
  back?: boolean;
  /** Decorative motion is allowed. */
  motion: boolean;
  /** The grave shown by the phone carousel. Only that one is reachable with Tab. */
  current?: boolean;
  onSelect: (id: string) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLButtonElement>) => void;
  onFocus?: (e: FocusEvent<HTMLButtonElement>) => void;
}

/** One trial as a pixel gravestone with a monogram, a light name plate and a state chip. A button, so keyboard and touch work the same way. */
export const Gravestone = forwardRef<HTMLButtonElement, GravestoneProps>(function Gravestone(
  { grave, now, selected, highlighted = selected, styleId, back = false, motion, current = true, onSelect, onKeyDown, onFocus },
  ref,
) {
  const state = pixelStateFor(grave, now);
  const scale = back ? BACK_SCALE : FRONT_SCALE;
  const look = STONE_STYLES[styleId] ?? STONE_STYLES.classic!;
  return (
    <li className={styles.cell} data-current={current}>
      <button
        ref={ref}
        type="button"
        className={styles.tile}
        data-grave-id={grave.id}
        data-kind={state.kind}
        data-selected={highlighted}
        data-depth={back ? 'back' : 'front'}
        data-motion={motion ? 'animated' : 'still'}
        aria-pressed={selected}
        onClick={() => onSelect(grave.id)}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        style={{ '--ink': look.ink, '--s': scale } as CSSProperties}
      >
        <span className={styles.art}>
          <GravestoneArt kind={state.kind} styleId={styleId} cracks={state.cracks} scale={scale} />
          {state.sparks && (
            <span className={styles.sparks} aria-hidden="true" data-testid="sparks">
              <Spark scale={2} />
              <Spark scale={2} />
            </span>
          )}
          {state.zombieHand && (
            <span className={styles.hand} aria-hidden="true" data-testid="zombie-hand">
              <ZombieHand scale={back ? 3 : 4} />
            </span>
          )}
          <span className={styles.face}>
            <Monogram name={grave.name} size={back ? 28 : 36}>
              {state.kind === 'kept' ? <PixelIcon name="ghost" /> : undefined}
            </Monogram>
          </span>
          <span className={styles.plaque} data-testid="plaque">
            <span className={styles.name} title={grave.name}>
              {grave.name}
            </span>
            <span className={styles.price}>{plateText(grave)}</span>
          </span>
        </span>
        <span className={styles.chip} data-kind={state.kind}>
          {statusText(grave, now)}
        </span>
        <span className={styles.srOnly}>{longStatus(grave, now)}</span>
      </button>
    </li>
  );
});
