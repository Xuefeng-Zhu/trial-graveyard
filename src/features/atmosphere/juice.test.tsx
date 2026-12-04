import fc from 'fast-check';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { graveWith, H } from '../../domain/arbitraries';
import type { Grave } from '../../domain/trial';
import { toLocalIso } from '../../domain/trial';
import { BottomHud, COIN_POP_MS, FLOURISH_MS, SceneTotals } from '../cemetery/BottomHud';
import { Gravestone } from '../cemetery/Gravestone';
import { Celebration } from './Celebration';
import { GraveFx } from './Fx';
import { COUNT_UP_DEFAULT_MS, countUpValue } from './useCountUp';

const NOW = new Date('2026-11-19T12:00:00.000Z');
const at = (hours: number, o: Partial<Grave> = {}) =>
  graveWith({ chargeAt: new Date(NOW.getTime() + hours * H).toISOString(), ...o });
/** Cancelled a day before its charge, so it counts as saved. */
const saved = (id: string, cents: number) =>
  at(24, { id, status: 'cancelled', priceCents: cents, currency: 'USD', cancelledAt: NOW.toISOString() });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('countUpValue', () => {
  it('P: lands exactly on the target and never leaves the range between start and target', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e7 }), fc.integer({ min: 0, max: 1e7 }), fc.double({ min: -1, max: 2, noNaN: true }), (from, to, t) => {
        const v = countUpValue(from, to, t);
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(Math.min(from, to));
        expect(v).toBeLessThanOrEqual(Math.max(from, to));
        if (t >= 1) expect(v).toBe(to);
      }),
    );
  });

  it('P: counts up monotonically', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: 0, max: 1e6 }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (from, extra, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(countUpValue(from, from + extra, lo)).toBeLessThanOrEqual(countUpValue(from, from + extra, hi));
      }),
    );
  });
});

describe('saved coins counter', () => {
  it('counts up to the exact total with a +$x coin pop, and keeps the exact total readable at once', () => {
    vi.useFakeTimers();
    const { rerender } = render(<SceneTotals graves={[saved('a', 1000)]} now={NOW} motion />);
    expect(screen.getByTestId('saved-counter')).toHaveTextContent('$10.00 saved');
    rerender(<SceneTotals graves={[saved('a', 1000), saved('b', 1495)]} now={NOW} motion />);
    expect(screen.getByTestId('coin-pop')).toHaveTextContent('+$14.95');
    expect(screen.getByTestId('saved-counter')).toHaveTextContent('$24.95 saved');
    act(() => {
      vi.advanceTimersByTime(COUNT_UP_DEFAULT_MS / 3);
    });
    const tween = screen.getByTestId('saved-counter').querySelector('strong[aria-hidden="true"]');
    expect(tween).not.toBeNull();
    expect(tween!.textContent).not.toBe('$24.95');
    act(() => {
      vi.advanceTimersByTime(Math.max(COUNT_UP_DEFAULT_MS, COIN_POP_MS) + 50);
    });
    expect(screen.queryByTestId('coin-pop')).not.toBeInTheDocument();
    expect(screen.getByTestId('saved-counter').querySelector('strong')).toHaveTextContent(/^\$24\.95$/);
  });

  it('does not animate the old currency value under a new primary currency', () => {
    vi.useFakeTimers();
    const euro = at(24, { id: 'e', status: 'cancelled', priceCents: 1000, currency: 'EUR', cancelledAt: NOW.toISOString() });
    const { rerender } = render(<SceneTotals graves={[saved('a', 10000)]} now={NOW} motion />);
    rerender(<SceneTotals graves={[saved('a', 10000), euro]} now={NOW} motion />);
    const counter = screen.getByTestId('saved-counter');
    expect(counter.querySelector('strong[aria-hidden="true"]')).toBeNull();
    expect(counter.querySelector('strong')?.textContent).toMatch(/^€10\.00, \$100\.00$/);
    expect(screen.queryByTestId('coin-pop')).not.toBeInTheDocument();
  });

  it('jumps straight to the total with no coin pop when motion is off', () => {
    const { rerender } = render(<SceneTotals graves={[]} now={NOW} motion={false} />);
    rerender(<SceneTotals graves={[saved('b', 1495)]} now={NOW} motion={false} />);
    expect(screen.queryByTestId('coin-pop')).not.toBeInTheDocument();
    expect(screen.getByTestId('saved-counter').querySelector('strong')).toHaveTextContent(/^\$14\.95$/);
  });
});

describe('grave effects', () => {
  it.each(['bury', 'banish', 'dust'] as const)('draws the %s particles, hidden from assistive tech', (kind) => {
    render(<GraveFx kind={kind} />);
    const fx = screen.getByTestId(`grave-fx-${kind}`);
    expect(fx).toHaveAttribute('aria-hidden', 'true');
    expect(fx.children.length).toBeGreaterThan(0);
  });

  const stoneWith = (motion: boolean) =>
    render(
      <ul>
        <Gravestone grave={at(200, { id: 'g', name: 'Necro Audiobooks' })} now={NOW} selected styleId="classic" motion={motion} fx="bury" onSelect={vi.fn()} />
      </ul>,
    );

  it('digs a fresh grave in when motion is allowed', () => {
    stoneWith(true);
    expect(screen.getByRole('button', { name: /Necro Audiobooks/ })).toHaveAttribute('data-fx', 'bury');
    expect(screen.getByTestId('grave-fx-bury')).toBeInTheDocument();
  });

  it('draws no effect at all under reduced motion, and the stone still renders', () => {
    stoneWith(false);
    const tile = screen.getByRole('button', { name: /Necro Audiobooks/ });
    expect(tile).not.toHaveAttribute('data-fx');
    expect(screen.queryByTestId('grave-fx-bury')).not.toBeInTheDocument();
  });
});

describe('Celebration variants', () => {
  it('a cancel in time flashes and throws coins', () => {
    render(<Celebration amount="$14.95" motion onDone={vi.fn()} />);
    expect(screen.getByTestId('celebration-fx')).toHaveAttribute('data-variant', 'saved');
    expect(screen.getByTestId('celebration-flash')).toBeInTheDocument();
  });

  it('a late cancel is muted: no flash and no coins', () => {
    render(<Celebration amount={null} motion onDone={vi.fn()} />);
    const fx = screen.getByTestId('celebration-fx');
    expect(fx).toHaveAttribute('data-variant', 'stopped');
    expect(screen.queryByTestId('celebration-flash')).not.toBeInTheDocument();
    expect(fx.querySelector('svg')).toBeNull();
  });
});

describe('HUD flourish', () => {
  const cancelEntry = { kind: 'cancel' as const, graveId: 'a', at: toLocalIso(NOW) };
  const hud = (ledger: (typeof cancelEntry)[], motion: boolean) => (
    <BottomHud graves={[at(30, { id: 'a' })]} now={NOW} ledger={ledger} motion={motion} onOpenQuests={vi.fn()} onExorcise={vi.fn()} />
  );

  it('shows QUEST COMPLETE! briefly when the daily quest is finished', () => {
    vi.useFakeTimers();
    const { rerender } = render(hud([], true));
    expect(screen.queryByTestId('hud-flourish')).not.toBeInTheDocument();
    rerender(hud([cancelEntry], true));
    expect(screen.getByTestId('hud-flourish')).toHaveTextContent('QUEST COMPLETE!');
    act(() => {
      vi.advanceTimersByTime(FLOURISH_MS + 10);
    });
    expect(screen.queryByTestId('hud-flourish')).not.toBeInTheDocument();
  });

  it('stays quiet when motion is off', () => {
    const { rerender } = render(hud([], false));
    rerender(hud([cancelEntry], false));
    expect(screen.queryByTestId('hud-flourish')).not.toBeInTheDocument();
  });
});
