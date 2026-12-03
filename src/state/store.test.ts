import 'fake-indexeddb/auto';
import { clear, get, set } from 'idb-keyval';
import fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';
import { arbGraves, graveWith } from '../domain/arbitraries';
import { getStage } from '../domain/stage';
import { isDodged, totalSavedByCurrency } from '../domain/savings';
import { validateTrial } from '../domain/trial';
import type { ValidTrial } from '../domain/trial';
import {
  DEFAULT_SETTINGS,
  NOTICE_CORRUPT,
  STORAGE_KEY,
  deserialize,
  migrate,
  serialize,
  type PersistedState,
} from './storage';
import { UNDO_WINDOW_MS, createGraveStore } from './store';

const NOW = new Date('2026-10-01T12:00:00.000Z');
const DAY_MS = 86_400_000;
const at = (ms: number) => new Date(NOW.getTime() + ms);

const TRIAL: ValidTrial = {
  name: 'Phantomflix',
  chargeAt: '2026-10-31T09:00:00-07:00',
  priceCents: 1549,
  currency: 'USD',
  cadence: 'monthly',
  cancelUrl: 'https://phantomflix.example/cancel',
};

function newStore() {
  let n = 0;
  return createGraveStore({ newId: () => `id-${++n}` });
}

beforeEach(async () => {
  await clear();
});

describe('actions', () => {
  it('adds, updates and deletes graves', () => {
    const store = newStore();
    const g = store.getState().addGrave(TRIAL, NOW);
    expect(g).toMatchObject({ id: 'id-1', status: 'active', name: 'Phantomflix' });
    expect(store.getState().graves).toHaveLength(1);

    store.getState().updateGrave('id-1', { ...TRIAL, name: 'Hollowtv', cancelUrl: undefined });
    expect(store.getState().graves[0]).toMatchObject({ name: 'Hollowtv', priceCents: 1549 });
    expect(store.getState().graves[0]?.cancelUrl).toBeUndefined();
    store.getState().updateGrave('missing', TRIAL);
    expect(store.getState().graves).toHaveLength(1);

    store.getState().deleteGrave('id-1', NOW);
    expect(store.getState().graves).toEqual([]);
  });

  it('accepts validated form output', () => {
    const result = validateTrial({ name: ' Necro Audiobooks ', chargeAt: '2026-11-14', price: '14.95', cadence: 'monthly' });
    if (!result.ok) throw new Error('expected valid trial');
    const store = newStore();
    expect(store.getState().addGrave(result.value, NOW).name).toBe('Necro Audiobooks');
  });

  it('cancels and keeps with timestamps', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().addGrave(TRIAL, NOW);
    store.getState().cancelGrave('id-1', NOW);
    store.getState().keepGrave('id-2', NOW);
    const [a, b] = store.getState().graves;
    expect(a).toMatchObject({ status: 'cancelled' });
    expect(a?.cancelledAt).toBeDefined();
    expect(b).toMatchObject({ status: 'kept' });
    expect(b?.keptAt).toBeDefined();
    store.getState().cancelGrave('missing', NOW);
    expect(store.getState().graves).toHaveLength(2);
  });

  it('undoes the last status change within 10 s, inclusive', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().cancelGrave('id-1', NOW);
    expect(store.getState().undo(at(UNDO_WINDOW_MS))).toBe(true);
    const g = store.getState().graves[0];
    expect(g?.status).toBe('active');
    expect(g?.cancelledAt).toBeUndefined();
    expect(store.getState().lastChange).toBeNull();
  });

  it('does not undo after the window, with nothing to undo, or after delete', () => {
    const store = newStore();
    expect(store.getState().undo(NOW)).toBe(false);
    store.getState().addGrave(TRIAL, NOW);
    store.getState().keepGrave('id-1', NOW);
    expect(store.getState().undo(at(UNDO_WINDOW_MS + 1))).toBe(false);
    expect(store.getState().graves[0]?.status).toBe('kept');
    expect(store.getState().undo(NOW)).toBe(false);

    store.getState().cancelGrave('id-1', NOW);
    store.getState().deleteGrave('id-1', NOW);
    expect(store.getState().lastChange).toBeNull();

    store.getState().addGrave(TRIAL, NOW);
    store.getState().addGrave(TRIAL, NOW);
    store.getState().cancelGrave('id-2', NOW);
    store.getState().deleteGrave('id-3', NOW);
    expect(store.getState().lastChange?.id).toBe('id-2');
    store.setState({ graves: [] });
    expect(store.getState().undo(NOW)).toBe(false);
  });

  it('undo restores a previously kept grave to kept', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().keepGrave('id-1', NOW);
    store.getState().cancelGrave('id-1', at(1000));
    store.getState().undo(at(2000));
    const g = store.getState().graves[0];
    expect(g?.status).toBe('kept');
    expect(g?.keptAt).toBeDefined();
    expect(g?.cancelledAt).toBeUndefined();
  });

  it('editing a cancelled grave makes it active again', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().cancelGrave('id-1', NOW);
    store.getState().updateGrave('id-1', TRIAL);
    const g = store.getState().graves[0];
    expect(g?.status).toBe('active');
    expect(g?.cancelledAt).toBeUndefined();
  });

  it('toggles calm mode', () => {
    const store = newStore();
    expect(store.getState().settings.calm).toBe(false);
    store.getState().toggleCalm();
    expect(store.getState().settings.calm).toBe(true);
    store.getState().toggleCalm();
    expect(store.getState().settings.calm).toBe(false);
  });

  it('loads settings stored before calm mode existed with calm off', () => {
    const { calm: _c, ...old } = DEFAULT_SETTINGS;
    const result = deserialize(JSON.stringify({ version: 1, graves: [], settings: { ...old, daylight: true } }));
    expect(result.ok && result.state.settings).toEqual({ ...DEFAULT_SETTINGS, daylight: true });
  });

  it('toggles daylight and dismisses notices', () => {
    const store = newStore();
    store.getState().toggleDaylight();
    expect(store.getState().settings.daylight).toBe(true);
    store.getState().toggleDaylight();
    expect(store.getState().settings.daylight).toBe(false);
    store.setState({ notice: 'hi' });
    store.getState().dismissNotice();
    expect(store.getState().notice).toBeNull();
  });

  it('exorcises like a cancellation, with undo', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().exorcise('id-1', NOW);
    expect(store.getState().graves[0]).toMatchObject({ status: 'cancelled' });
    expect(store.getState().graves[0]?.cancelledAt).toBeDefined();
    expect(store.getState().undo(at(1000))).toBe(true);
    expect(store.getState().graves[0]?.status).toBe('active');
  });

  it('loads a demo covering every stage, one cancelled and one kept', () => {
    const store = newStore();
    store.getState().loadDemo(NOW);
    const graves = store.getState().graves;
    expect(graves).toHaveLength(8);
    const stages = new Set(graves.filter((g) => g.status === 'active').map((g) => getStage(g, NOW)));
    expect([...stages].sort()).toEqual(['churning', 'cracked', 'overdue', 'sealed', 'zombie']);
    expect(graves.filter((g) => g.status === 'cancelled')).toHaveLength(1);
    expect(graves.filter((g) => g.status === 'kept')).toHaveLength(1);
  });

  it('seeds a demo tombstone that was really cancelled before its charge', () => {
    const store = newStore();
    store.getState().loadDemo(NOW);
    const banshee = store.getState().graves.find((g) => g.id === 'demo-banshee-box')!;
    expect(isDodged(banshee)).toBe(true);
    expect(totalSavedByCurrency(store.getState().graves)).toEqual([{ currency: 'USD', cents: 1199 }]);
  });

  it('records a cancel after the charge as stopped, not saved, down to the millisecond', () => {
    const store = newStore();
    store.getState().addGrave({ ...TRIAL, chargeAt: new Date(NOW.getTime() + 200).toISOString() }, NOW);
    const id = store.getState().graves[0]!.id;
    store.getState().cancelGrave(id, new Date(NOW.getTime() + 400));
    const g = store.getState().graves[0]!;
    expect(g.status).toBe('cancelled');
    expect(isDodged(g)).toBe(false);
    expect(totalSavedByCurrency(store.getState().graves)).toEqual([]);
  });

  it('seeds the demo idempotently with stable ids', () => {
    const store = newStore();
    store.getState().loadDemo(NOW);
    const ids = store.getState().graves.map((g) => g.id);
    store.getState().loadDemo(at(DAY_MS));
    expect(store.getState().graves.map((g) => g.id)).toEqual(ids);
    expect(new Set(ids).size).toBe(8);
  });

  it('only adds the missing demo graves after one is deleted', () => {
    const store = newStore();
    store.getState().loadDemo(NOW);
    store.getState().deleteGrave('demo-phantomflix', NOW);
    store.getState().loadDemo(NOW);
    expect(store.getState().graves).toHaveLength(8);
  });

  it('undoes a delete within 10 s and restores the position', () => {
    const store = newStore();
    store.getState().loadDemo(NOW);
    const before = store.getState().graves;
    store.getState().deleteGrave('demo-cryptic-cloud', NOW);
    expect(store.getState().graves).toHaveLength(7);
    expect(store.getState().undoDelete(at(UNDO_WINDOW_MS))).toBe(true);
    expect(store.getState().graves).toEqual(before);
    expect(store.getState().lastDelete).toBeNull();
  });

  it('does not undo a delete after the window', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().deleteGrave('id-1', NOW);
    expect(store.getState().undoDelete(at(UNDO_WINDOW_MS + 1))).toBe(false);
    expect(store.getState().graves).toHaveLength(0);
  });

  it('clearAll empties graves and progress but keeps settings', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().toggleDaylight();
    store.getState().clearAll();
    expect(store.getState().graves).toEqual([]);
    expect(store.getState().progress.ledger).toEqual([]);
    expect(store.getState().settings.daylight).toBe(true);
  });
});

describe('persistence', () => {
  it('round trips graves and settings through IndexedDB', async () => {
    const a = newStore();
    a.getState().loadDemo(NOW);
    a.getState().toggleDaylight();
    await new Promise((r) => setTimeout(r, 50));
    expect(await get(STORAGE_KEY)).toContain('"version":1');

    const b = newStore();
    await b.persist.rehydrate();
    expect(b.getState().graves).toEqual(a.getState().graves);
    expect(b.getState().settings.daylight).toBe(true);
    expect(b.getState().persistenceAvailable).toBe(true);
    expect(b.getState().notice).toBeNull();

    b.persist.clearStorage();
    await new Promise((r) => setTimeout(r, 20));
    expect(await get(STORAGE_KEY)).toBeUndefined();
  });

  it('migrates a version 0 record', async () => {
    await set(STORAGE_KEY, JSON.stringify({ graves: [graveWith()] }));
    const store = newStore();
    await store.persist.rehydrate();
    expect(store.getState().graves).toEqual([graveWith()]);
    expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
    expect(store.getState().notice).toBeNull();
  });

  for (const [label, raw] of [
    ['invalid JSON', '{not json'],
    ['wrong shape', JSON.stringify({ version: 1, graves: 'nope', settings: {} })],
    ['a bad grave', JSON.stringify({ version: 1, graves: [{ id: 'x' }], settings: DEFAULT_SETTINGS })],
    ['a future version', JSON.stringify({ version: 2, graves: [], settings: DEFAULT_SETTINGS })],
    ['a non-object', '42'],
  ] as const) {
    it(`resets with a notice on ${label}`, async () => {
      await set(STORAGE_KEY, raw);
      const store = newStore();
      await store.persist.rehydrate();
      expect(store.getState().graves).toEqual([]);
      expect(store.getState().notice).toBe(NOTICE_CORRUPT);
      // The bad record is replaced by the fresh default state.
      await new Promise((r) => setTimeout(r, 20));
      expect(deserialize((await get<string>(STORAGE_KEY)) ?? '')).toMatchObject({ ok: true, state: { graves: [] } });
      // The app keeps working after a reset.
      store.getState().addGrave(TRIAL, NOW);
      expect(store.getState().graves).toHaveLength(1);
    });
  }
});

describe('migrate and validation', () => {
  it('upgrades version 0 and passes through everything else', () => {
    expect(migrate({ graves: [] })).toEqual({ version: 1, graves: [], settings: DEFAULT_SETTINGS });
    expect(migrate({ version: 1, graves: [] })).toEqual({ version: 1, graves: [] });
    expect(migrate('x')).toBe('x');
    expect(migrate(null)).toBeNull();
  });

  it('rejects subtly invalid graves', () => {
    const bad = [
      graveWith({ priceCents: -1 }),
      graveWith({ priceCents: 1.5 }),
      graveWith({ currency: 'usd' }),
      graveWith({ chargeAt: 'tomorrow' }),
      graveWith({ cancelUrl: 'javascript:alert(1)' }),
      graveWith({ id: '' }),
      { ...graveWith(), status: 'dead' },
      { ...graveWith(), cadence: 'daily' },
      { ...graveWith(), cancelledAt: 5 },
    ];
    for (const g of bad) {
      const raw = JSON.stringify({ version: 1, graves: [g], settings: DEFAULT_SETTINGS });
      expect(deserialize(raw).ok).toBe(false);
    }
    expect(deserialize(JSON.stringify({ version: 1, graves: [], settings: { daylight: 1 } })).ok).toBe(false);
    expect(deserialize(JSON.stringify([]))).toEqual({ ok: false });
  });
});

describe('P-X1 persistence round trip', () => {
  const arbSettings = fc.record({ daylight: fc.boolean(), soundOn: fc.boolean(), calm: fc.boolean(), llmFallback: fc.boolean() });
  const arbState: fc.Arbitrary<PersistedState> = fc.record({
    version: fc.constant(1 as const),
    graves: arbGraves,
    settings: arbSettings,
  });

  it('serialize then deserialize returns an equal state', () => {
    fc.assert(
      fc.property(arbState, (state) => {
        const result = deserialize(serialize(state));
        expect(result).toEqual({ ok: true, state });
      }),
    );
  });
});

describe('cosmetic progress', () => {
  it('earns XP once for adding, reviewing and confirming a cancellation', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().reviewGrave('id-1', NOW);
    store.getState().reviewGrave('id-1', NOW);
    store.getState().reviewGrave('missing', NOW);
    store.getState().exorcise('id-1', NOW);
    store.getState().cancelGrave('id-1', NOW);
    store.getState().cancelGrave('missing', NOW);
    expect(store.getState().progress.ledger.map((e) => e.kind)).toEqual(['add', 'review', 'cancel']);
  });

  it('removes the cancellation XP when the cancellation is undone', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().cancelGrave('id-1', NOW);
    expect(store.getState().undo(at(1000))).toBe(true);
    expect(store.getState().progress.ledger.map((e) => e.kind)).toEqual(['add']);

    store.getState().keepGrave('id-1', NOW);
    expect(store.getState().undo(at(1000))).toBe(true);
    expect(store.getState().progress.ledger.map((e) => e.kind)).toEqual(['add']);
  });

  it('keeps the cancellation XP when the undo window has passed', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    store.getState().cancelGrave('id-1', NOW);
    expect(store.getState().undo(at(UNDO_WINDOW_MS + 1))).toBe(false);
    expect(store.getState().progress.ledger.map((e) => e.kind)).toEqual(['add', 'cancel']);
  });

  it('only selects unlocked gravestone styles', () => {
    const store = newStore();
    expect(store.getState().selectStyle('mossy')).toBe(false);
    expect(store.getState().progress.styleId).toBe('classic');
    store.setState({
      progress: {
        styleId: 'classic',
        ledger: Array.from({ length: 12 }, (_, i) => `g${i}`).map((graveId) => ({ kind: 'cancel' as const, graveId, at: NOW.toISOString() })),
      },
    });
    expect(store.getState().selectStyle('mossy')).toBe(true);
    expect(store.getState().progress.styleId).toBe('mossy');
  });

  it('does not change graves or settings behaviour', () => {
    const store = newStore();
    store.getState().addGrave(TRIAL, NOW);
    const before = JSON.stringify(store.getState().graves);
    store.getState().reviewGrave('id-1', NOW);
    expect(JSON.stringify(store.getState().graves)).toBe(before);
  });

  it('persists progress and loads old records with defaults', async () => {
    const a = newStore();
    a.getState().addGrave(TRIAL, NOW);
    a.getState().reviewGrave('id-1', NOW);
    await new Promise((r) => setTimeout(r, 50));
    const b = newStore();
    await b.persist.rehydrate();
    expect(b.getState().progress).toEqual(a.getState().progress);

    await set(STORAGE_KEY, JSON.stringify({ version: 1, graves: [graveWith()], settings: DEFAULT_SETTINGS }));
    const c = newStore();
    await c.persist.rehydrate();
    expect(c.getState().progress).toEqual({ ledger: [], styleId: 'classic' });
    expect(c.getState().notice).toBeNull();
  });

  it('rejects malformed progress', () => {
    const base = { version: 1, graves: [], settings: DEFAULT_SETTINGS };
    const bad = [
      'x',
      { styleId: 1, ledger: [] },
      { styleId: 'classic', ledger: 'no' },
      { styleId: 'classic', ledger: [null] },
      { styleId: 'classic', ledger: [{ kind: 'nope', graveId: 'a', at: 'x' }] },
      { styleId: 'classic', ledger: [{ kind: 'add', graveId: 1, at: 'x' }] },
      { styleId: 'classic', ledger: [{ kind: 'add', graveId: 'a', at: 2 }] },
    ];
    for (const progress of bad) expect(deserialize(JSON.stringify({ ...base, progress })).ok).toBe(false);
    const good = { styleId: 'classic', ledger: [{ kind: 'add', graveId: 'a', at: 'x' }] };
    expect(deserialize(JSON.stringify({ ...base, progress: good })).ok).toBe(true);
  });
});
