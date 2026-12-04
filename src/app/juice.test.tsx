import 'fake-indexeddb/auto';
import { clear } from 'idb-keyval';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GRAVE_FX_MS } from '../features/atmosphere';
import { createGraveStore } from '../state/store';
import { addTrial, stone } from '../test-utils/appActions';
import { App } from './App';

const NOW = new Date(2026, 9, 1, 12, 0, 0);

const originalMatchMedia = window.matchMedia;
function mockReduced(reduced: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

async function setup() {
  let n = 0;
  const store = createGraveStore({ newId: () => `id-${++n}` });
  render(<App store={store} clock={() => NOW} />);
  await act(async () => {
    await store.persist.rehydrate();
  });
  return store;
}

beforeEach(async () => {
  await clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.matchMedia = originalMatchMedia;
  delete document.documentElement.dataset.juice;
  delete document.documentElement.dataset.theme;
});

describe('interaction animations in the app', () => {
  it('burying a trial digs the new grave in and shakes the scene, then clears the effect', async () => {
    mockReduced(false);
    await setup();
    expect(document.documentElement.dataset.juice).toBe('on');
    vi.useFakeTimers();
    addTrial('Phantomflix', '2026-10-20', '15.49');
    expect(screen.getByTestId('grave-fx-bury')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Graveyard scene' })).toHaveAttribute('data-fx', 'bury');
    act(() => {
      vi.advanceTimersByTime(GRAVE_FX_MS + 10);
    });
    expect(screen.queryByTestId('grave-fx-bury')).not.toBeInTheDocument();
  });

  it('with prefers-reduced-motion every effect is off and the grave is still buried', async () => {
    mockReduced(true);
    await setup();
    expect(document.documentElement.dataset.juice).toBe('off');
    addTrial('Phantomflix', '2026-10-20', '15.49');
    expect(stone(/Phantomflix/)).toBeInTheDocument();
    expect(screen.queryByTestId('grave-fx-bury')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Graveyard scene' })).not.toHaveAttribute('data-fx');
  });

  it('Calm mode turns the effects off too', async () => {
    mockReduced(false);
    const store = await setup();
    await act(async () => {
      store.getState().toggleCalm();
    });
    expect(document.documentElement.dataset.juice).toBe('off');
  });
});
