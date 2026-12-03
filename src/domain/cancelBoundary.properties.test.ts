import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { arbCancelOffsetMs, arbGraves, arbNowMs, graveWith } from './arbitraries';
import {
  cancellationKind,
  isDodged,
  monthlyCents,
  savedCents,
  totalSavedByCurrency,
  totalStoppedMonthlyByCurrency,
} from './savings';
import { summarize } from './selectors';
import { normalizeChargeAt, toLocalIso } from './trial';

/** Writes an instant as ISO 8601 with a fixed UTC offset in minutes, e.g. 2026-10-31T09:00:00.000-07:00. */
function withOffset(ms: number, offsetMinutes: number): string {
  if (offsetMinutes === 0) return new Date(ms).toISOString();
  const local = new Date(ms + offsetMinutes * 60_000).toISOString().slice(0, 23);
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(offsetMinutes);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${local}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

// Real-world offsets from UTC-12 to UTC+14, including half and quarter hours.
const arbOffset = fc.constantFrom(-720, -480, -420, -300, -210, 0, 60, 330, 345, 540, 570, 780, 840);

const cancelled = (chargeAt: string, cancelledAt: string) =>
  graveWith({ status: 'cancelled', chargeAt, cancelledAt });

describe('the saved-before-the-bite boundary', () => {
  it('P-S1 counts as saved exactly when cancelledAt < chargeAt, whatever offsets each is written in', () => {
    fc.assert(
      fc.property(arbNowMs, arbCancelOffsetMs, arbOffset, arbOffset, (chargeMs, delta, chargeOff, cancelOff) => {
        const g = cancelled(withOffset(chargeMs, chargeOff), withOffset(chargeMs + delta, cancelOff));
        const before = delta < 0;
        expect(isDodged(g)).toBe(before);
        expect(cancellationKind(g)).toBe(before ? 'dodged' : 'stopped');
        expect(savedCents(g)).toBe(before ? g.priceCents : 0);
      }),
    );
  });

  it('P-S2 a cancel at or after the charge never adds to any saved figure', () => {
    fc.assert(
      fc.property(arbGraves, arbNowMs, fc.nat({ max: 30 * 86_400_000 }), (graves, chargeMs, late) => {
        const g = cancelled(new Date(chargeMs).toISOString(), new Date(chargeMs + late).toISOString());
        const now = new Date(chargeMs + late);
        expect(totalSavedByCurrency([...graves, g])).toEqual(totalSavedByCurrency(graves));
        const before = summarize(graves, now);
        const after = summarize([...graves, g], now);
        expect(after.saved).toEqual(before.saved);
        expect(after.cancelledCount).toBe(before.cancelledCount);
        expect(after.stoppedCount).toBe(before.stoppedCount + 1);
      }),
    );
  });

  it('P-S3 the form and store path: a date-only charge (09:00 local) against a cancel stamped by toLocalIso', () => {
    fc.assert(
      fc.property(arbNowMs, fc.integer({ min: -3 * 86_400_000, max: 3 * 86_400_000 }), (dayMs, delta) => {
        const d = new Date(dayMs);
        const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const chargeAt = normalizeChargeAt(day)!;
        const now = new Date(Date.parse(chargeAt) + delta);
        const g = cancelled(chargeAt, toLocalIso(now, true));
        expect(isDodged(g)).toBe(now.getTime() < Date.parse(chargeAt));
      }),
    );
  });

  it('P-S4 every cancelled grave is either saved or stopped, never both', () => {
    fc.assert(
      fc.property(arbGraves, (graves) => {
        const s = summarize(graves, new Date(0));
        expect(s.cancelledCount + s.stoppedCount).toBe(graves.filter((g) => g.status === 'cancelled').length);
        const stoppedMonthly = graves
          .filter((g) => cancellationKind(g) === 'stopped')
          .reduce((n, g) => n + monthlyCents(g.priceCents, g.cadence), 0);
        expect(totalStoppedMonthlyByCurrency(graves).reduce((n, t) => n + t.cents, 0)).toBe(stoppedMonthly);
        for (const g of graves) if (g.status !== 'cancelled') expect(cancellationKind(g)).toBeUndefined();
      }),
    );
  });
});

describe('boundary examples', () => {
  it('one millisecond before counts, the exact instant and later do not', () => {
    const charge = '2026-10-31T09:00:00-07:00';
    expect(isDodged(cancelled(charge, '2026-10-31T08:59:59.999-07:00'))).toBe(true);
    expect(isDodged(cancelled(charge, '2026-10-31T16:00:00Z'))).toBe(false);
    expect(isDodged(cancelled(charge, '2026-10-31T09:00:00.001-07:00'))).toBe(false);
  });

  it('compares instants, not wall-clock text', () => {
    // 09:00 in Los Angeles (UTC-7) is 01:00 the next day in Tokyo (UTC+9). The text of the Tokyo time reads later, but only the instant matters.
    expect(isDodged(cancelled('2026-10-31T09:00:00-07:00', '2026-11-01T00:59:59+09:00'))).toBe(true);
    expect(isDodged(cancelled('2026-10-31T09:00:00-07:00', '2026-11-01T01:00:00+09:00'))).toBe(false);
  });

  it('keeps milliseconds when asked, so a late cancel never rounds down to before the charge', () => {
    const now = new Date(Date.parse('2026-10-31T09:00:00.000Z') + 400);
    expect(toLocalIso(now, true)).toMatch(/\.\d{3}[+-]\d{2}:\d{2}$/);
    expect(isDodged(cancelled('2026-10-31T09:00:00.000Z', toLocalIso(now, true)))).toBe(false);
    expect(Date.parse(toLocalIso(now, true))).toBe(now.getTime());
  });

  it('a one-time grave stops no renewals', () => {
    const g = graveWith({ status: 'cancelled', cadence: 'one-time', cancelledAt: '2026-11-02T00:00:00Z' });
    expect(totalStoppedMonthlyByCurrency([g])).toEqual([{ currency: 'USD', cents: 0 }]);
  });
});
