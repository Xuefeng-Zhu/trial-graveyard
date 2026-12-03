import type { Cadence, Grave } from './trial';

/** Monthly-equivalent of a price in cents. Rounds once, to the nearest cent. */
export function monthlyCents(priceCents: number, cadence: Cadence): number {
  switch (cadence) {
    case 'weekly':
      return Math.round((priceCents * 52) / 12);
    case 'monthly':
      return priceCents;
    case 'yearly':
      return Math.round(priceCents / 12);
    case 'one-time':
      return 0;
  }
}

type CancelFields = Pick<Grave, 'status' | 'chargeAt' | 'cancelledAt'>;

/**
 * How a cancelled grave counts.
 * - `dodged`: the cancellation was confirmed strictly before the charge instant, so the charge was avoided.
 * - `stopped`: confirmed at or after the charge instant (the first charge most likely happened),
 *   or without a readable cancel time. It stops future renewals but is never money saved.
 * Undefined for graves that are not cancelled.
 *
 * Both instants are ISO strings with an offset, compared as absolute times (the same way `remainingMs` does),
 * so the result never depends on the machine's timezone.
 */
export type CancellationKind = 'dodged' | 'stopped';

export function cancellationKind(grave: CancelFields): CancellationKind | undefined {
  if (grave.status !== 'cancelled') return undefined;
  const cancelled = grave.cancelledAt === undefined ? NaN : Date.parse(grave.cancelledAt);
  const charge = Date.parse(grave.chargeAt);
  return cancelled < charge ? 'dodged' : 'stopped';
}

/** True when a cancelled grave was cancelled before its charge, so its price counts as saved. */
export const isDodged = (grave: CancelFields): boolean => cancellationKind(grave) === 'dodged';

/** Saved by cancelling before the bite: the one charge avoided. Zero for every other grave. */
export function savedCents(grave: CancelFields & Pick<Grave, 'priceCents'>): number {
  return isDodged(grave) ? grave.priceCents : 0;
}

export interface CurrencyTotal {
  currency: string;
  cents: number;
}

type Totalled = Pick<Grave, 'status' | 'chargeAt' | 'cancelledAt' | 'priceCents' | 'currency' | 'cadence'>;

function byCurrency(entries: ReadonlyArray<readonly [string, number]>): CurrencyTotal[] {
  const totals = new Map<string, number>();
  for (const [currency, cents] of entries) totals.set(currency, (totals.get(currency) ?? 0) + cents);
  return [...totals.entries()]
    .map(([currency, cents]) => ({ currency, cents }))
    .sort((a, b) => a.currency.localeCompare(b.currency, 'en'));
}

/** Sums saved cents per currency (dodged cancellations only), sorted by currency code. Never mixes currencies. */
export function totalSavedByCurrency(graves: ReadonlyArray<Omit<Totalled, 'cadence'>>): CurrencyTotal[] {
  return byCurrency(graves.filter(isDodged).map((g) => [g.currency, g.priceCents] as const));
}

/**
 * Monthly-equivalent renewals stopped by cancelling after the charge, per currency. Never counted as saved.
 * One-time graves stop nothing, so they add zero.
 */
export function totalStoppedMonthlyByCurrency(graves: ReadonlyArray<Totalled>): CurrencyTotal[] {
  return byCurrency(
    graves
      .filter((g) => cancellationKind(g) === 'stopped')
      .map((g) => [g.currency, monthlyCents(g.priceCents, g.cadence)] as const),
  );
}

/** Formats integer cents for display, e.g. 1495 USD -> "$14.95". Unknown currency codes fall back to "14.95 XYZ". */
export function formatMoney(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

const CADENCE_SUFFIX: Record<Cadence, string> = {
  'one-time': '',
  weekly: '/wk',
  monthly: '/mo',
  yearly: '/yr',
};

/** "Here lies Necro Audiobooks. Saved you $14.95/mo." */
export function epitaph(grave: Pick<Grave, 'name' | 'priceCents' | 'currency' | 'cadence'>): string {
  const price = formatMoney(grave.priceCents, grave.currency) + CADENCE_SUFFIX[grave.cadence];
  return `Here lies ${grave.name}. Saved you ${price}.`;
}

export const STOPPED_TEXT = 'Cancelled after the charge, stops future renewals';

/** "Here lies Hollowtv. Cancelled after the charge, stops future renewals." No money is claimed. */
export function stoppedEpitaph(grave: Pick<Grave, 'name'>): string {
  return `Here lies ${grave.name}. ${STOPPED_TEXT}.`;
}
