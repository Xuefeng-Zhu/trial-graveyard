import { createStore, type StoreApi } from 'zustand/vanilla';
import { persist } from 'zustand/middleware';
import { useStore } from 'zustand';
import type { Mutate } from 'zustand';
import { createGrave, toLocalIso } from '../domain/trial';
import type { Grave, ValidTrial } from '../domain/trial';
import { applyBackup } from './backup';
import type { ImportMode } from './backup';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  NOTICE_CORRUPT,
  NOTICE_UNAVAILABLE,
  SCHEMA_VERSION,
  STORAGE_KEY,
  createIdbStorage,
  createPersistStorage,
} from './storage';
import type { PersistedSlice, Settings } from './storage';
import { isStyleUnlocked, progressFor } from '../domain/xp';
import type { XpKind } from '../domain/xp';
import type { StateStorage } from 'zustand/middleware';

export const UNDO_WINDOW_MS = 10_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface LastChange {
  id: string;
  /** Status fields before the change. */
  previous: Pick<Grave, 'status' | 'cancelledAt' | 'keptAt'>;
  atMs: number;
}

interface LastDelete {
  grave: Grave;
  /** Position in the list, so an undo puts the grave back where it was. */
  index: number;
  atMs: number;
}

export interface GraveState extends PersistedSlice {
  persistenceAvailable: boolean;
  notice: string | null;
  lastChange: LastChange | null;
  lastDelete: LastDelete | null;

  addGrave: (trial: ValidTrial, now: Date) => Grave;
  /** Editing moves a cancelled or kept grave back to active. */
  updateGrave: (id: string, trial: ValidTrial) => void;
  deleteGrave: (id: string, now: Date) => void;
  /** Restores the last deleted grave if it was deleted within 10 s of `now`. Returns whether it did. */
  undoDelete: (now: Date) => boolean;
  /** Replaces or merges validated backup data. Merge skips graves whose ids already exist. */
  importData: (data: PersistedSlice, mode: ImportMode) => void;
  /** Removes every grave and all progress. Settings are kept. */
  clearAll: () => void;
  cancelGrave: (id: string, now: Date) => void;
  /** Confirms an exorcism: buries the trial like a cancellation, so it counts as souls saved and can be undone. */
  exorcise: (id: string, now: Date) => void;
  keepGrave: (id: string, now: Date) => void;
  /** Reverts the last status change if it happened within 10 s of `now`. Returns whether it did. */
  undo: (now: Date) => boolean;
  /** Records that the user looked at a trial. Earns XP once per trial. Cosmetic only. */
  reviewGrave: (id: string, now: Date) => void;
  /** Picks a gravestone style if it is unlocked at the current level. Returns whether it was applied. */
  selectStyle: (styleId: string) => boolean;
  toggleDaylight: () => void;
  toggleSound: () => void;
  toggleCalm: () => void;
  dismissNotice: () => void;
  /** Appends about 8 sample graves covering every stage, one cancelled and one kept. Demo ids are stable, so graves already present are skipped. */
  loadDemo: (now: Date) => void;
}

export type GraveStore = Mutate<StoreApi<GraveState>, [['zustand/persist', PersistedSlice]]>;

export interface StoreOptions {
  backend?: StateStorage;
  newId?: () => string;
}

type Mutable = Pick<Grave, 'status' | 'cancelledAt' | 'keptAt'>;

function statusOf(g: Grave): Mutable {
  const s: Mutable = { status: g.status };
  if (g.cancelledAt !== undefined) s.cancelledAt = g.cancelledAt;
  if (g.keptAt !== undefined) s.keptAt = g.keptAt;
  return s;
}

function withStatus(g: Grave, status: Mutable): Grave {
  const { cancelledAt: _c, keptAt: _k, status: _s, ...rest } = g;
  return { ...rest, ...status };
}

const demoId = (name: string): string => `demo-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** [trial, status, for cancelled graves: when it was cancelled, relative to now]. */
const demoTrials = (now: Date): Array<[ValidTrial, 'active' | 'cancelled' | 'kept', number?]> => {
  const at = (offsetMs: number): string => toLocalIso(new Date(now.getTime() + offsetMs));
  const t = (
    name: string,
    offsetMs: number,
    priceCents: number,
    cadence: ValidTrial['cadence'],
    cancelUrl?: string,
  ): ValidTrial => ({
    name,
    chargeAt: at(offsetMs),
    priceCents,
    currency: 'USD',
    cadence,
    ...(cancelUrl ? { cancelUrl } : {}),
  });
  return [
    [t('Phantomflix', 20 * DAY, 1549, 'monthly', 'https://www.phantomflix.example/cancelplan'), 'active'],
    [t('Necro Audiobooks', 5 * DAY, 1495, 'monthly', 'https://www.necroaudiobooks.example/account/membership'), 'active'],
    [t('Cryptic Cloud', 60 * HOUR, 5999, 'monthly'), 'active'],
    [t('Moonnotes Plus', 20 * HOUR, 9600, 'yearly', 'https://www.moonnotes.example/billing'), 'active'],
    [t('Wraithwave Premium', 3 * HOUR, 1199, 'monthly', 'https://www.wraithwave.example/account/subscription/'), 'active'],
    [t('Hollowtv', -2 * HOUR, 799, 'monthly'), 'active'],
    // Cancelled two days before its charge date, so it is a real "$11.99 saved" tombstone.
    [t('Banshee Box', -3 * DAY, 1199, 'monthly'), 'cancelled', -5 * DAY],
    [t('Grimoire+', 10 * DAY, 6999, 'yearly'), 'kept'],
  ];
};

/** Builds a store. Tests pass their own backend; the app uses the default IndexedDB one. */
export function createGraveStore(options: StoreOptions = {}): GraveStore {
  const newId = options.newId ?? (() => crypto.randomUUID());
  // Storage callbacks can fire while `createStore` is still running (hydration starts
  // immediately), so patches made before `store` exists are applied right after.
  let store: GraveStore | undefined;
  let pending: Partial<GraveState> = {};
  const patch = (p: Partial<GraveState>): void => {
    if (store) store.setState(p);
    else pending = { ...pending, ...p };
  };
  const backend =
    options.backend ??
    createIdbStorage(() => patch({ persistenceAvailable: false, notice: NOTICE_UNAVAILABLE }));
  const storage = createPersistStorage(backend, () => patch({ notice: NOTICE_CORRUPT }));

  const created: GraveStore = createStore<GraveState>()(
    persist(
      (set, get) => ({
        graves: [],
        settings: { ...DEFAULT_SETTINGS },
        progress: { ...DEFAULT_PROGRESS, ledger: [] },
        persistenceAvailable: true,
        notice: null,
        lastChange: null,
        lastDelete: null,

        addGrave: (trial, now) => {
          const grave = createGrave(trial, newId(), now);
          set((s) => ({ graves: [...s.graves, grave] }));
          earn('add', grave.id, now);
          return grave;
        },
        updateGrave: (id, trial) =>
          set((s) => ({
            graves: s.graves.map((g) => {
              if (g.id !== id) return g;
              const { cancelUrl: _u, ...rest } = withStatus(g, { status: 'active' });
              return { ...rest, ...trial };
            }),
          })),
        deleteGrave: (id, now) =>
          set((s) => {
            const index = s.graves.findIndex((g) => g.id === id);
            const grave = s.graves[index];
            if (!grave) return s;
            return {
              graves: s.graves.filter((g) => g.id !== id),
              lastChange: s.lastChange?.id === id ? null : s.lastChange,
              lastDelete: { grave, index, atMs: now.getTime() },
            };
          }),
        undoDelete: (now) => {
          const del = get().lastDelete;
          if (!del) return false;
          const ok = now.getTime() - del.atMs <= UNDO_WINDOW_MS && !get().graves.some((g) => g.id === del.grave.id);
          set((s) => {
            if (!ok) return { lastDelete: null };
            const graves = [...s.graves];
            graves.splice(Math.min(del.index, graves.length), 0, del.grave);
            return { graves, lastDelete: null };
          });
          return ok;
        },
        importData: (data, mode) => {
          set((s) => ({
            ...applyBackup({ graves: s.graves, settings: s.settings, progress: s.progress }, data, mode),
            lastChange: null,
            lastDelete: null,
          }));
        },
        clearAll: () =>
          set((s) => ({
            graves: [],
            progress: { ...DEFAULT_PROGRESS, ledger: [] },
            settings: s.settings,
            lastChange: null,
            lastDelete: null,
          })),
        cancelGrave: (id, now) => {
          // Milliseconds are kept so a cancel a moment after the charge never rounds down to "before" it.
          if (changeStatus(id, now, { status: 'cancelled', cancelledAt: toLocalIso(now, true) })) earn('cancel', id, now);
        },
        reviewGrave: (id, now) => {
          if (created.getState().graves.some((g) => g.id === id)) earn('review', id, now);
        },
        selectStyle: (styleId) => {
          const level = progressFor(get().progress.ledger).level;
          if (!isStyleUnlocked(styleId, level)) return false;
          set((s) => ({ progress: { ...s.progress, styleId } }));
          return true;
        },
        exorcise: (id, now) => get().cancelGrave(id, now),
        keepGrave: (id, now) => changeStatus(id, now, { status: 'kept', keptAt: toLocalIso(now) }),
        undo: (now) => {
          const change = get().lastChange;
          if (!change) return false;
          const withinWindow = now.getTime() - change.atMs <= UNDO_WINDOW_MS;
          const target = get().graves.find((g) => g.id === change.id);
          const reverted = withinWindow && target !== undefined;
          set((s) => ({
            lastChange: null,
            graves: reverted
              ? s.graves.map((g) => (g.id === change.id ? withStatus(g, change.previous) : g))
              : s.graves,
            // An undone cancellation is no longer confirmed, so its XP goes too.
            progress:
              reverted && target.status === 'cancelled'
                ? {
                    ...s.progress,
                    ledger: s.progress.ledger.filter((e) => !(e.kind === 'cancel' && e.graveId === change.id)),
                  }
                : s.progress,
          }));
          return withinWindow && target !== undefined;
        },
        toggleDaylight: () => set((s) => ({ settings: { ...s.settings, daylight: !s.settings.daylight } })),
        toggleSound: () => set((s) => ({ settings: { ...s.settings, soundOn: !s.settings.soundOn } })),
        toggleCalm: () => set((s) => ({ settings: { ...s.settings, calm: !s.settings.calm } })),
        dismissNotice: () => set({ notice: null }),
        loadDemo: (now) => {
          const added = demoTrials(now).map(([trial, status, cancelOffsetMs = 0]) => {
            const grave = createGrave(trial, demoId(trial.name), now);
            if (status === 'cancelled') {
              const cancelledMs = now.getTime() + cancelOffsetMs;
              // It was a 7-day trial, so "average days used" reads sensibly too.
              const createdAt = toLocalIso(new Date(cancelledMs - 7 * DAY));
              return { ...grave, status, createdAt, cancelledAt: toLocalIso(new Date(cancelledMs)) };
            }
            if (status === 'kept') return { ...grave, status, keptAt: toLocalIso(now) };
            return grave;
          });
          set((s) => {
            const have = new Set(s.graves.map((g) => g.id));
            return { graves: [...s.graves, ...added.filter((g) => !have.has(g.id))] };
          });
        },
      }),
      {
        name: STORAGE_KEY,
        version: SCHEMA_VERSION,
        storage,
        partialize: (s): PersistedSlice => ({ graves: s.graves, settings: s.settings, progress: s.progress }),
      },
    ),
  );

  store = created;
  if (Object.keys(pending).length > 0) created.setState(pending);

  /** Appends a ledger entry unless this kind already exists for the grave. */
  function earn(kind: XpKind, graveId: string, now: Date): void {
    created.setState((s) =>
      s.progress.ledger.some((e) => e.kind === kind && e.graveId === graveId)
        ? s
        : { progress: { ...s.progress, ledger: [...s.progress.ledger, { kind, graveId, at: toLocalIso(now) }] } },
    );
  }

  function changeStatus(id: string, now: Date, next: Mutable): boolean {
    const target = created.getState().graves.find((g) => g.id === id);
    if (!target) return false;
    created.setState((s) => ({
      graves: s.graves.map((g) => (g.id === id ? withStatus(g, next) : g)),
      lastChange: { id, previous: statusOf(target), atMs: now.getTime() },
      lastDelete: null,
    }));
    return true;
  }

  return created;
}

/** App-wide store backed by IndexedDB. */
export const graveStore = createGraveStore();

export function useGraveStore<T>(selector: (s: GraveState) => T): T {
  return useStore(graveStore, selector);
}

export type { Settings };
