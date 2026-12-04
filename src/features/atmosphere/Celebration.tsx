import { useEffect } from 'react';
import { Coin } from '../../design/pixel';
import styles from './atmosphere.module.css';

export const CELEBRATION_MS = 2200;
const COINS = [10, 28, 46, 64, 82] as const;
const SPARKS = [18, 34, 50, 70, 86] as const;

export const STOPPED_CELEBRATION_TEXT = 'Cancelled after the charge. Future renewals stopped.';

export interface CelebrationProps {
  /**
   * Formatted saved amount, for example "$14.95", for a trial cancelled before its charge.
   * Null when it was cancelled after the charge: no coins and no "saved" claim, only the renewals stopped.
   */
  amount: string | null;
  motion: boolean;
  onDone: () => void;
}

/**
 * Cancellation celebration: floating coins, green exorcism particles and a small saved-amount pop.
 * The message is always announced politely; the coins and particles only draw when motion is allowed.
 * A cancel in time also flashes white. A late cancellation (after the charge) gets muted grey dust,
 * with no flash and no coins, because no money was dodged.
 */
export function Celebration({ amount, motion, onDone }: CelebrationProps) {
  useEffect(() => {
    const id = window.setTimeout(onDone, CELEBRATION_MS);
    return () => window.clearTimeout(id);
  }, [onDone]);

  return (
    <div className={styles.celebration} data-testid="celebration">
      {motion && (
        <div aria-hidden="true" data-testid="celebration-fx" data-variant={amount !== null ? 'saved' : 'stopped'}>
          {amount !== null && <span className={styles.flash} data-testid="celebration-flash" />}
          {amount !== null && COINS.map((left, i) => (
            <span key={left} className={styles.coin} style={{ left: `${left}%`, animationDelay: `${i * 0.15}s` }}>
              <Coin scale={3} />
            </span>
          ))}
          {SPARKS.map((left, i) => (
            <span key={left} className={amount !== null ? styles.exorcism : styles.dust} style={{ left: `${left}%`, animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
      )}
      <p role="status" className={`${styles.pop} ${motion ? styles.popAnimated : ''}`}>
        {amount !== null ? `${amount} saved` : STOPPED_CELEBRATION_TEXT}
      </p>
    </div>
  );
}
