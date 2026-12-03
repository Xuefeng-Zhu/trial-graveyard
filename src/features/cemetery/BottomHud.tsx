import { dailyQuest, progressFor } from '../../domain/xp';
import type { XpEntry } from '../../domain/xp';
import { toLocalIso } from '../../domain/trial';
import type { Grave } from '../../domain/trial';
import { formatMoney, totalSavedByCurrency } from '../../domain/savings';
import type { CurrencyTotal } from '../../domain/savings';
import { atRiskByCurrency, nextCharge, overdueTrials } from '../../domain/selectors';
import { urgency } from '../../domain/hero';
import { remainingMs } from '../../domain/stage';
import { PixelButton, PixelIcon, REAPER_SIZE, REAPER_URL, Scroll } from '../../design/pixel';
import { priceText, statusText } from './format';
import styles from './cemetery.module.css';

const money = (totals: readonly CurrencyTotal[]): string =>
  totals.length ? totals.map((t) => formatMoney(t.cents, t.currency)).join(', ') : formatMoney(0, 'USD');

/** Top overlays of the scene: "At risk this week $X | N overdue" on the left and the saved-coins badge on the right. */
export function SceneTotals({ graves, now }: { graves: readonly Grave[]; now: Date }) {
  const overdue = overdueTrials(graves, now).length;
  return (
    <div className={styles.totals}>
      <p className={styles.risk} data-testid="at-risk">
        At risk this week <strong>{money(atRiskByCurrency(graves, now))}</strong>
        {overdue > 0 && <span data-testid="hud-overdue">{overdue} overdue</span>}
      </p>
      <p className={styles.coins} data-testid="saved-counter" aria-live="polite">
        <PixelIcon name="coin" />
        <strong>{money(totalSavedByCurrency(graves))}</strong> saved
      </p>
    </div>
  );
}

export interface BottomHudProps {
  graves: readonly Grave[];
  now: Date;
  ledger: readonly XpEntry[];
  /** Decorative motion is allowed (the reaper bobs). */
  motion?: boolean;
  onOpenQuests: () => void;
  onExorcise: (id: string) => void;
}

/** Bottom of the scene: Daily Quest card with level and XP, the reaper on the path, and the next charge above the big Exorcise action. */
export function BottomHud({ graves, now, ledger, motion = false, onOpenQuests, onExorcise }: BottomHudProps) {
  const quest = dailyQuest(ledger, toLocalIso(now));
  const progress = progressFor(ledger);
  const active = graves.filter((g) => g.status === 'active');
  const next = nextCharge(graves, now);
  const overdue = overdueTrials(graves, now);
  const target = next ?? overdue[0];
  return (
    <div className={styles.bottomHud} data-testid="bottom-hud">
      <button type="button" className={styles.quest} onClick={onOpenQuests}>
        <Scroll scale={3} />
        <span className={styles.questText}>
          <span className={styles.questRow}>
            <strong>Daily Quest</strong>
            <span>{quest.label}</span>
          </span>
          <span className={styles.questRow}>
            <span className={styles.level}>Lv. {progress.level}</span>
            <span className={styles.xpBar} aria-hidden="true">
              <span style={{ width: `${Math.round(progress.progress * 100)}%` }} />
            </span>
            <span className={styles.srOnly}>, {progress.xp} XP</span>
          </span>
        </span>
      </button>
      <img
        className={styles.reaper}
        src={REAPER_URL}
        width={REAPER_SIZE.width}
        height={REAPER_SIZE.height}
        alt=""
        data-motion={motion ? 'animated' : 'still'}
      />
      <div className={styles.charge}>
        <div className={styles.upcoming} aria-live="polite" data-urgency={next ? urgency(remainingMs(next, now)) : undefined}>
          {next ? (
            <>
              <span className={styles.upcomingTitle}>
                Next charge<span className={styles.srOnly}>: </span>
              </span>
              <strong>
                {next.name} · {statusText(next, now)} · {priceText(next)}
              </strong>
            </>
          ) : (
            <span>{overdue.length > 0 ? 'No upcoming charges.' : 'Nothing is stirring.'}</span>
          )}
        </div>
        <PixelButton
          variant="primary"
          className={styles.exorcise}
          disabled={!target}
          aria-describedby={target ? undefined : 'exorcise-none'}
          onClick={() => target && onExorcise(target.id)}
        >
          <PixelIcon name="sword" />
          Exorcise Trials ({active.length})
        </PixelButton>
        {!target && (
          <span id="exorcise-none" className={styles.srOnly}>
            No active trials to exorcise.
          </span>
        )}
      </div>
    </div>
  );
}
