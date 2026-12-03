import { formatMoney } from '../../domain/savings';
import { deriveStats, formatAvgDays, formatStopped } from '../../domain/stats';
import type { Grave } from '../../domain/trial';
import styles from './haunting.module.css';

export interface StatsPanelProps {
  graves: readonly Grave[];
  now: Date;
}

export const SURVIVED_LABEL = 'Trials survived (cancelled before the charge)';
export const STOPPED_LABEL = 'Renewals stopped (cancelled after the charge)';

/** The trial-hacker stats, all derived from the graves. */
export function StatsPanel({ graves, now }: StatsPanelProps) {
  const stats = deriveStats(graves, now);
  const dodged =
    stats.dodged.length === 0
      ? formatMoney(0, 'USD')
      : stats.dodged.map((t) => formatMoney(t.cents, t.currency)).join(', ');
  const avg = formatAvgDays(stats.avgDaysUsed);
  const items: Array<[string, string]> = [
    [SURVIVED_LABEL, String(stats.survived)],
    ['Dollars dodged', dodged],
    ['Average days used before cancelling', avg],
    // Late cancellations are shown honestly and separately: they stop renewals but dodged nothing.
    [STOPPED_LABEL, formatStopped(stats.stoppedCount, stats.stopped)],
    ['Overdue trials', String(stats.overdue)],
  ];
  return (
    <section className={styles.stats} aria-labelledby="stats-heading">
      <h2 id="stats-heading">Trial hacker stats</h2>
      <dl className={styles.statList}>
        {items.map(([label, value]) => (
          <div key={label} className={styles.stat}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
