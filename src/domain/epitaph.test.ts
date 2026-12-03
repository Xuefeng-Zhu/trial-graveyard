import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { formatEpitaph } from './epitaph';
import { AFTER_CHARGE, arbCancelledGrave, graveWith } from './arbitraries';
import { formatMoney, isDodged } from './savings';

describe('formatEpitaph', () => {
  it('formats the documented example', () => {
    const g = graveWith({
      name: 'Phantomflix',
      priceCents: 1399,
      status: 'cancelled',
      chargeAt: '2026-11-20T09:00:00.000Z',
      cancelledAt: '2026-11-15T10:00:00.000Z',
    });
    expect(formatEpitaph(g)).toBe('Here lies Phantomflix · $13.99/mo saved · slain Nov 2026');
  });

  it('claims no money when cancelled after the charge', () => {
    const g = graveWith({ name: 'Hollowtv', status: 'cancelled', cancelledAt: AFTER_CHARGE });
    expect(formatEpitaph(g)).toBe('Here lies Hollowtv · renewals stopped after the charge · slain Nov 2026');
  });

  it('omits the cadence suffix for one-time prices', () => {
    const g = graveWith({ name: 'Course', priceCents: 4900, cadence: 'one-time', status: 'cancelled', cancelledAt: '2026-03-02T00:00:00Z' });
    expect(formatEpitaph(g)).toBe('Here lies Course · $49.00 saved · slain Mar 2026');
  });

  it('supports weekly, yearly and non-USD currencies', () => {
    const weekly = graveWith({ cadence: 'weekly', status: 'cancelled', cancelledAt: '2026-01-05T00:00:00Z' });
    expect(formatEpitaph(weekly)).toContain('$15.49/wk saved');
    const yearly = graveWith({ cadence: 'yearly', currency: 'EUR', priceCents: 9900, status: 'cancelled', cancelledAt: '2026-02-05T00:00:00Z' });
    expect(formatEpitaph(yearly)).toBe('Here lies Phantomflix · €99.00/yr saved · slain Feb 2026');
  });

  it('uses UTC at month boundaries', () => {
    expect(formatEpitaph(graveWith({ cancelledAt: '2026-11-30T23:59:59-08:00' }))).toContain('slain Dec 2026');
    expect(formatEpitaph(graveWith({ cancelledAt: '2026-12-01T00:00:00.000Z' }))).toContain('slain Dec 2026');
    expect(formatEpitaph(graveWith({ cancelledAt: '2026-11-30T23:59:59.999Z' }))).toContain('slain Nov 2026');
  });

  it('falls back to createdAt without cancelledAt', () => {
    expect(formatEpitaph(graveWith({ createdAt: '2026-10-01T09:00:00.000Z' }))).toContain('slain Oct 2026');
  });
});

describe('formatEpitaph properties', () => {
  it('P-E1 contains the name', () => {
    fc.assert(fc.property(arbCancelledGrave, (g) => formatEpitaph(g).includes(g.name)));
  });
  it('P-E2 names the saved price only when cancelled before the charge', () => {
    fc.assert(
      fc.property(arbCancelledGrave, (g) => {
        const text = formatEpitaph(g);
        if (isDodged(g)) expect(text).toContain(`${formatMoney(g.priceCents, g.currency)}`);
        else expect(text).toContain('renewals stopped after the charge');
        expect(text.includes(' saved ')).toBe(isDodged(g));
      }),
    );
  });
  it('P-E3 contains the slain month and year', () => {
    fc.assert(
      fc.property(arbCancelledGrave, (g) => {
        const d = new Date(g.cancelledAt!);
        const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
        expect(formatEpitaph(g)).toContain(`slain ${month} ${d.getUTCFullYear()}`);
      }),
    );
  });
  it('P-E4 never contains undefined or NaN outside the name', () => {
    fc.assert(
      fc.property(arbCancelledGrave, (g) => {
        const rest = formatEpitaph({ ...g, name: 'x' });
        expect(rest).not.toMatch(/undefined|NaN/);
      }),
    );
  });
  it('P-E5 is deterministic', () => {
    fc.assert(fc.property(arbCancelledGrave, (g) => formatEpitaph(g) === formatEpitaph({ ...g })));
  });
});
