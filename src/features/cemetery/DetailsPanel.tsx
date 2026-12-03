import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { pixelStateFor } from '../../domain/pixelState';
import { alarmsText, CALENDAR_HINT_TEXT, remindersAhead } from '../../domain/haunting';
import { formatEpitaph } from '../../domain/epitaph';
import { getViewState } from '../../domain/stage';
import type { Grave } from '../../domain/trial';
import { Monogram, PixelButton, PixelIcon, pixelLinkClass } from '../../design/pixel';
import { priceText, stateLabel, statusText } from './format';
import styles from './cemetery.module.css';

export const NO_CANCEL_URL_TEXT = 'No cancel link saved. Edit this grave to add one.';

export interface GraveActions {
  onExorcise: (id: string) => void;
  onCancelled: (id: string) => void;
  onKeep: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onExport: (graves: Grave[], filename: string) => void;
  onHaunt: (graves: Grave[], filename: string) => void;
}

export interface DetailsPanelProps extends GraveActions {
  grave: Grave;
  now: Date;
  /** A modal bottom sheet (narrow screens) traps focus. The desktop sidebar does not. */
  modal: boolean;
  /**
   * Move focus into the panel when it mounts. True when the user opened it; false when the sidebar
   * shows the most urgent grave by default, so a page load never steals focus.
   */
  autoFocus?: boolean;
  onClose: () => void;
}

const FOCUSABLE = 'a[href], button:not([disabled])';
const dateTime = (d: Date): string => d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const day = (d: Date): string => d.toLocaleDateString('en-US', { dateStyle: 'medium' });

/**
 * Everything about one trial: a title bar, a 2x2 stat grid, Exorcise as the main action and the other
 * actions below it. A persistent sidebar on wide screens, a modal bottom sheet on phones. Closes with Escape.
 */
export function DetailsPanel({ grave, now, modal, autoFocus = true, onClose, ...actions }: DetailsPanelProps) {
  const ref = useRef<HTMLElement>(null);
  const seen = useRef({ id: grave.id, status: grave.status });
  const layout = useRef(modal);
  const [confirming, setConfirming] = useState(false);
  const state = pixelStateFor(grave, now);
  const view = getViewState(grave, now);
  const charge = new Date(grave.chargeAt);
  const ahead = remindersAhead(charge, now);
  const active = grave.status === 'active';

  // Move focus into the panel when the user opens it, and again when the status changes (for example after an exorcism).
  // Comparing with the last seen status (not a first-run flag) keeps this right when StrictMode runs effects twice.
  useEffect(() => {
    const changed = seen.current.id !== grave.id || seen.current.status !== grave.status;
    seen.current = { id: grave.id, status: grave.status };
    const layoutChanged = layout.current !== modal;
    layout.current = modal;
    if (autoFocus || changed || layoutChanged) ref.current?.focus({ preventScroll: !modal });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grave.id, grave.status, autoFocus, modal]);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (!modal || e.key !== 'Tab') return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const rows: Array<[string, string, boolean]> = [
    ['Charge date', day(charge), false],
    ['Price', priceText(grave), false],
    ['Remaining', view.kind === 'grave' ? statusText(grave, now) : 'Not charging', false],
    ['Status', stateLabel(grave, now), true],
  ];

  const body = (
    <>
      <div className={styles.detailsHead}>
        <Monogram name={grave.name} size={40}>
          {state.kind === 'kept' ? <PixelIcon name="ghost" /> : undefined}
        </Monogram>
        <div className={styles.detailsTitleWrap}>
          <h2 id="details-heading" className={styles.detailsTitle}>
            {grave.name}
          </h2>
          <span className={styles.stateLabel} data-kind={state.kind}>
            {stateLabel(grave, now)}
          </span>
        </div>
        <button type="button" className={styles.closeIcon} onClick={onClose}>
          <PixelIcon name="x" />
          <span className={styles.srOnly}>Close details for {grave.name}</span>
        </button>
      </div>

      <dl className={styles.facts}>
        {rows.map(([k, v, tinted]) => (
          <div key={k} className={styles.fact}>
            <dt>{k}</dt>
            <dd className={tinted ? styles.stateLabel : undefined} data-kind={tinted ? state.kind : undefined}>
              {v}
            </dd>
          </div>
        ))}
      </dl>

      {view.kind === 'tombstone' && (
        <p className={styles.epitaph}>{grave.cancelledAt ? formatEpitaph(grave) : view.epitaph}</p>
      )}

      <div className={styles.actions}>
        {active && (
          <>
            <PixelButton variant="primary" className={styles.wide} onClick={() => actions.onExorcise(grave.id)}>
              <PixelIcon name="sword" />
              Exorcise<span className={styles.srOnly}> {grave.name}</span>
            </PixelButton>
            {grave.cancelUrl ? (
              <a
                href={grave.cancelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${pixelLinkClass()} ${styles.wide}`}
              >
                Cancel now<span className={styles.srOnly}> {grave.name} (opens in a new tab)</span>
              </a>
            ) : (
              <>
                <PixelButton className={styles.wide} disabled aria-describedby={`nocancel-${grave.id}`}>
                  Cancel now
                </PixelButton>
                <span id={`nocancel-${grave.id}`} className={`${styles.hint} ${styles.wide}`}>
                  {NO_CANCEL_URL_TEXT}
                </span>
              </>
            )}
            <PixelButton onClick={() => actions.onCancelled(grave.id)}>
              I cancelled<span className={styles.srOnly}> {grave.name}</span>
            </PixelButton>
            <PixelButton onClick={() => actions.onKeep(grave.id)}>
              Keep it<span className={styles.srOnly}> {grave.name}</span>
            </PixelButton>
            <PixelButton
              className={styles.wide}
              aria-describedby={`calhint-${grave.id}`}
              onClick={() => actions.onExport([grave], `${grave.name}.ics`)}
            >
              Add to calendar<span className={styles.srOnly}> for {grave.name}</span>
            </PixelButton>
            <PixelButton
              className={styles.wide}
              aria-describedby={`calhint-${grave.id}`}
              onClick={() => actions.onHaunt([grave], `${grave.name}-haunting.ics`)}
            >
              Add haunting to calendar<span className={styles.srOnly}> for {grave.name}</span>
            </PixelButton>
            <span id={`calhint-${grave.id}`} className={`${styles.hint} ${styles.wide}`}>
              {CALENDAR_HINT_TEXT}
            </span>
          </>
        )}
        <PixelButton onClick={() => actions.onEdit(grave.id)}>
          Edit trial<span className={styles.srOnly}> {grave.name}</span>
        </PixelButton>
        {confirming ? (
          <>
            <PixelButton
              variant="danger"
              onClick={() => {
                actions.onDelete(grave.id);
                setConfirming(false);
              }}
            >
              Confirm delete<span className={styles.srOnly}> {grave.name}</span>
            </PixelButton>
            <PixelButton onClick={() => setConfirming(false)}>
              Keep grave<span className={styles.srOnly}> {grave.name}</span>
            </PixelButton>
          </>
        ) : (
          <PixelButton variant="danger" onClick={() => setConfirming(true)}>
            Delete<span className={styles.srOnly}> {grave.name}</span>
          </PixelButton>
        )}
      </div>

      {active && (
        <section aria-labelledby="reminders-heading" className={styles.reminders}>
          <h3 id="reminders-heading" className={styles.sectionTitle}>
            Reminders
          </h3>
          <p data-testid="alarms-ahead">{alarmsText(ahead)}</p>
          {ahead.length > 0 && (
            <ul>
              {ahead.map((r) => (
                <li key={r.kind}>
                  {r.kind === '48h' ? '48 hours before' : 'Morning of'}: {dateTime(r.at)}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );

  if (!modal) {
    return (
      <section
        ref={ref}
        aria-labelledby="details-heading"
        tabIndex={-1}
        className={styles.details}
        data-kind={state.kind}
        onKeyDown={onKeyDown}
      >
        {body}
      </section>
    );
  }

  return (
    <>
      <div className={styles.scrim} aria-hidden="true" onClick={onClose} />
      <div
        ref={ref as RefObject<HTMLDivElement>}
        role="dialog"
        aria-modal="true"
        aria-labelledby="details-heading"
        tabIndex={-1}
        className={`${styles.details} ${styles.sheet}`}
        data-kind={state.kind}
        onKeyDown={onKeyDown}
      >
        {body}
      </div>
    </>
  );
}
