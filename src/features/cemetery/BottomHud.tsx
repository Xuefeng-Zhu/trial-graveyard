import { useEffect, useRef, useState } from 'react';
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
import { useCountUp } from '../atmosphere/useCountUp';
import { priceText, statusText } from './format';
import styles from './cemetery.module.css';

const money = (totals: readonly CurrencyTotal[]): string =>
  totals.length ? totals.map((t) => formatMoney(t.cents, t.currency)).join(', ') : formatMoney(0, 'USD');

/** How long the "+$x" coin pop floats above the saved counter. */
export const COIN_POP_MS = 600;

/**
 * The saved-coins badge. On an increase the number counts up and a "+$x" pops above the coin.
 * The tweening number is hidden from assistive tech while it runs; the exact total is always in the text.
 */
function SavedCoins({ graves, motion }: { graves: readonly Grave[]; motion: boolean }) {
  // Keyed by currency so a change of primary currency remounts the tween instead of animating the old number under the new label.
  const currency = totalSavedByCurrency(graves)[0]?.currency ?? 'USD';
  return <SavedCoinsBody key={currency} graves={graves} motion={motion} />;
}

function SavedCoinsBody({ graves, motion }: { graves: readonly Grave[]; motion: boolean }) {
  const totals = totalSavedByCurrency(graves);
  const [primary, ...rest] = totals;
  const target = primary?.cents ?? 0;
  const currency = primary?.currency ?? 'USD';
  const shown = useCountUp(target, motion);
  const final = money(totals);
  const prev = useRef({ target, currency });
  const [pop, setPop] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => {
    const before = prev.current;
    prev.current = { target, currency };
    if (!motion || before.currency !== currency || target <= before.target) return undefined;
    setPop((p) => ({ text: `+${formatMoney(target - before.target, currency)}`, n: (p?.n ?? 0) + 1 }));
    const id = window.setTimeout(() => setPop(null), COIN_POP_MS);
    return () => window.clearTimeout(id);
  }, [target, currency, motion]);
  const tweening = shown !== target;
  return (
    <p className={styles.coins} data-testid="saved-counter" data-popping={pop ? 'true' : undefined} aria-live="polite">
      <PixelIcon name="coin" />
      {pop && (
        <span key={pop.n} className={styles.coinPop} aria-hidden="true" data-testid="coin-pop">
          {pop.text}
        </span>
      )}
      {tweening ? (
        <>
          <strong aria-hidden="true">
            {formatMoney(shown, currency)}
            {rest.map((t) => `, ${formatMoney(t.cents, t.currency)}`).join('')}
          </strong>
          <span className={styles.srOnly}>{final}</span>
        </>
      ) : (
        <strong>{final}</strong>
      )}{' '}
      saved
    </p>
  );
}

/** Top overlays of the scene: "At risk this week $X | N overdue" on the left and the saved-coins badge on the right. */
export function SceneTotals({ graves, now, motion = false }: { graves: readonly Grave[]; now: Date; motion?: boolean }) {
  const overdue = overdueTrials(graves, now).length;
  return (
    <div className={styles.totals}>
      <p className={styles.risk} data-testid="at-risk">
        At risk this week <strong>{money(atRiskByCurrency(graves, now))}</strong>
        {overdue > 0 && <span data-testid="hud-overdue">{overdue} overdue</span>}
      </p>
      <SavedCoins graves={graves} motion={motion} />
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

/** How long the "LEVEL UP!" or "QUEST COMPLETE!" flourish stays up. */
export const FLOURISH_MS = 600;

/**
 * Returns a flourish label when the level goes up or the daily quest becomes complete while mounted.
 * Never fires on the first render, and never when motion is off (the HUD text already says it).
 */
function useFlourish(level: number, questComplete: boolean, motion: boolean): string | null {
  const prev = useRef({ level, questComplete });
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    const before = prev.current;
    prev.current = { level, questComplete };
    if (!motion) return undefined;
    const next = level > before.level ? 'LEVEL UP!' : questComplete && !before.questComplete ? 'QUEST COMPLETE!' : null;
    if (!next) return undefined;
    setLabel(next);
    const id = window.setTimeout(() => setLabel(null), FLOURISH_MS);
    return () => window.clearTimeout(id);
  }, [level, questComplete, motion]);
  return label;
}

/** Bottom of the scene: Daily Quest card with level and XP, the reaper on the path, and the next charge above the big Exorcise action. */
export function BottomHud({ graves, now, ledger, motion = false, onOpenQuests, onExorcise }: BottomHudProps) {
  const quest = dailyQuest(ledger, toLocalIso(now));
  const progress = progressFor(ledger);
  const active = graves.filter((g) => g.status === 'active');
  const next = nextCharge(graves, now);
  const overdue = overdueTrials(graves, now);
  const target = next ?? overdue[0];
  const flourish = useFlourish(progress.level, quest.complete, motion);
  return (
    <div className={styles.bottomHud} data-testid="bottom-hud">
      <button type="button" className={styles.quest} onClick={onOpenQuests}>
        {flourish && (
          <span className={styles.flourish} aria-hidden="true" data-testid="hud-flourish">
            {flourish}
          </span>
        )}
        <Scroll scale={3} />
        <span className={styles.questText}>
          <span className={styles.questRow}>
            <strong>Daily Quest</strong>
            <span>{quest.label}</span>
          </span>
          <span className={styles.questRow}>
            <span className={styles.level}>Lv. {progress.level}</span>
            <span className={styles.xpBar} aria-hidden="true">
              <span style={{ transform: `scaleX(${Math.round(progress.progress * 100) / 100})` }} />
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
