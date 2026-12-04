import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Grave } from '../../domain/trial';
import { pixelStateFor } from '../../domain/pixelState';
import type { PixelKind } from '../../domain/pixelState';
import { BACKDROP_URL, PixelIcon } from '../../design/pixel';
import { Atmosphere } from '../atmosphere';
import type { GraveFxKind } from '../atmosphere';
import { DetailsPanel } from './DetailsPanel';
import type { GraveActions } from './DetailsPanel';
import { Gravestone } from './Gravestone';
import { byUrgency } from './format';
import { useNarrow } from './useNarrow';
import styles from './cemetery.module.css';

export interface CemeteryProps extends Omit<GraveActions, 'onExorcise'> {
  graves: readonly Grave[];
  now: Date;
  styleId: string;
  motion: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onExorcise: (id: string) => void;
  /** The one-shot effect of the last action (bury, banish, dust) and the grave it belongs to. */
  fx?: { kind: GraveFxKind; id: string } | null;
  /** Overlays drawn at the top of the scene (at-risk total and saved coins). */
  header?: ReactNode;
  /** The bottom HUD, drawn inside the scene. */
  children?: ReactNode;
}

/** Calm stones go to the back row, urgent ones to the front, so rising graves shamble toward the viewer. */
const DEPTH: Record<PixelKind, number> = { normal: 0, kept: 1, cancelled: 1, warning: 2, critical: 3 };
const COLUMNS = 4;

/**
 * The pixel graveyard: a framed scene with gravestones in rows of four, overlays and the HUD, plus a
 * persistent details sidebar on wide screens. On phones the scene is a one-grave carousel and the
 * details open as a modal bottom sheet.
 */
export function Cemetery({
  graves,
  now,
  styleId,
  motion,
  selectedId,
  onSelect,
  fx = null,
  header,
  children,
  ...actions
}: CemeteryProps) {
  const narrow = useNarrow();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const returnTo = useRef<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);

  const urgent = [...graves].sort(byUrgency);
  const tiles = urgent
    .map((grave) => ({ grave, rank: DEPTH[pixelStateFor(grave, now).kind] }))
    .sort((a, b) => a.rank - b.rank)
    .map((t) => t.grave);
  const selected = graves.find((g) => g.id === selectedId);
  // Wide screens keep the sidebar open on the most urgent grave until the user closes it.
  const shown = narrow
    ? selected
    : (selected ?? (dismissed ? undefined : (graves.find((g) => g.id === pinnedId) ?? urgent[0])));
  const highlightId = shown?.id ?? selected?.id ?? urgent[0]?.id ?? null;
  const backCount = tiles.length > COLUMNS ? Math.ceil(tiles.length / 2) : 0;
  const currentIndex = Math.max(
    0,
    tiles.findIndex((g) => g.id === (currentId ?? selected?.id ?? urgent[0]?.id)),
  );

  // Give focus back to the gravestone that opened the panel once the panel is gone.
  useEffect(() => {
    if (shown || !returnTo.current) return;
    buttons.current.get(returnTo.current)?.focus();
    returnTo.current = null;
  }, [shown]);

  const select = (id: string): void => {
    returnTo.current = id;
    setDismissed(false);
    setCurrentId(id);
    onSelect(id);
  };

  const close = (): void => {
    setDismissed(true);
    setPinnedId(null);
    onSelect(null);
  };

  const focusTile = (id: string): void => {
    setCurrentId(id);
    // On phones the next stone is hidden until the carousel turns, so focus it after the render.
    if (narrow) requestAnimationFrame(() => buttons.current.get(id)?.focus());
    else buttons.current.get(id)?.focus();
  };

  const turn = (step: number): void => {
    const next = tiles[(currentIndex + step + tiles.length) % tiles.length];
    if (next) setCurrentId(next.id);
  };

  // Left and Right step through the stones, Up and Down move a row on wide screens. Stops at the ends.
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const row = narrow ? 1 : COLUMNS;
    const keys: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: row, ArrowUp: -row };
    const step = keys[e.key];
    if (step === undefined) return;
    const next = tiles[index + step];
    e.preventDefault();
    if (next) focusTile(next.id);
  };

  return (
    <div className={`${styles.stage} ${shown && !narrow ? styles.withDetails : ''}`}>
      <section
        className={styles.scene}
        aria-label="Graveyard scene"
        data-motion={motion ? 'animated' : 'still'}
        data-fx={motion && fx ? fx.kind : undefined}
        style={{ backgroundImage: `url(${BACKDROP_URL})` }}
      >
        <Atmosphere motion={motion} />
        {header}
        {tiles.length === 0 ? (
          <p className={styles.empty}>No gravestones yet. Add a trial and it will rise here.</p>
        ) : (
          <div className={styles.field}>
            <button
              type="button"
              className={styles.arrow}
              aria-label="Previous grave"
              disabled={tiles.length < 2}
              onClick={() => turn(-1)}
            >
              <PixelIcon name="left" size={3} />
            </button>
            <ul className={styles.grid} aria-label="Gravestones">
              {tiles.map((g, i) => (
                <Gravestone
                  key={g.id}
                  ref={(el) => {
                    if (el) buttons.current.set(g.id, el);
                    else buttons.current.delete(g.id);
                  }}
                  grave={g}
                  now={now}
                  selected={g.id === selectedId}
                  highlighted={g.id === highlightId}
                  styleId={styleId}
                  back={!narrow && i < backCount}
                  motion={motion}
                  current={i === currentIndex}
                  fx={fx?.id === g.id ? fx.kind : undefined}
                  onSelect={select}
                  onFocus={() => setCurrentId(g.id)}
                  onKeyDown={(e) => onKeyDown(e, i)}
                />
              ))}
            </ul>
            <button
              type="button"
              className={styles.arrow}
              aria-label="Next grave"
              disabled={tiles.length < 2}
              onClick={() => turn(1)}
            >
              <PixelIcon name="right" size={3} />
            </button>
            <p className={styles.position} aria-live="polite">
              Grave {currentIndex + 1} of {tiles.length}
            </p>
          </div>
        )}
        {children}
      </section>
      {shown && (
        <div className={styles.sidebar} onFocus={() => !selected && setPinnedId(shown.id)}>
          <DetailsPanel
            key={shown.id}
            grave={shown}
            now={now}
            modal={narrow}
            autoFocus={shown.id === selectedId}
            onClose={close}
            {...actions}
          />
        </div>
      )}
    </div>
  );
}
