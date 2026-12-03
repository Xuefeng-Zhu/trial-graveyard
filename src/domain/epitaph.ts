import { formatMoney, isDodged } from './savings';
import type { Cadence, Grave } from './trial';

const SHORT: Record<Cadence, string> = { weekly: 'wk', monthly: 'mo', yearly: 'yr', 'one-time': '' };

const MONTH_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * "Here lies Phantomflix · $13.99/mo saved · slain Nov 2026" for a trial cancelled before its charge, or
 * "Here lies Hollowtv · renewals stopped after the charge · slain Nov 2026" when it was cancelled too late to dodge it.
 * Month and year are read in UTC so output never depends on the machine's zone.
 */
export function formatEpitaph(
  grave: Pick<Grave, 'name' | 'priceCents' | 'currency' | 'cadence' | 'cancelledAt' | 'createdAt' | 'status' | 'chargeAt'>,
): string {
  const suffix = SHORT[grave.cadence] ? `/${SHORT[grave.cadence]}` : '';
  const middle = isDodged(grave)
    ? `${formatMoney(grave.priceCents, grave.currency)}${suffix} saved`
    : 'renewals stopped after the charge';
  const slain = MONTH_YEAR.format(new Date(grave.cancelledAt ?? grave.createdAt));
  return `Here lies ${grave.name} · ${middle} · slain ${slain}`;
}
