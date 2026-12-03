import { PixelIcon, Skull } from '../../design/pixel';
import type { IconName } from '../../design/pixel';
import styles from './topnav.module.css';

export type View = 'graveyard' | 'quests' | 'collection' | 'add' | 'savings' | 'settings';

export const NAV_ITEMS: ReadonlyArray<{ view: View; label: string; icon: IconName }> = [
  { view: 'graveyard', label: 'Graveyard', icon: 'grave' },
  { view: 'quests', label: 'Quests', icon: 'quest' },
  { view: 'collection', label: 'Collection', icon: 'chest' },
  { view: 'add', label: 'Add trial', icon: 'plus' },
  { view: 'savings', label: 'Savings', icon: 'coin' },
  { view: 'settings', label: 'Settings', icon: 'gear' },
];

export interface TopNavProps {
  view: View;
  onView: (view: View) => void;
  daylight: boolean;
  soundOn: boolean;
  onToggleDaylight: () => void;
  onToggleSound: () => void;
}

/**
 * Logo, tabs and the Daylight and Sound toggles. Each tab has an icon and a label; the current one is
 * underlined with a green bar. On phones the tabs move to a bar fixed at the bottom of the screen.
 * The toggles are hidden on the Settings tab, which has its own copies.
 */
export function TopNav({ view, onView, daylight, soundOn, onToggleDaylight, onToggleSound }: TopNavProps) {
  return (
    <header className={styles.header}>
      <h1 className={styles.logo}>
        <Skull scale={3} />
        <span>Trial Graveyard</span>
      </h1>
      <nav className={styles.nav} aria-label="Main">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.view}
            type="button"
            className={styles.tab}
            aria-current={view === item.view ? 'page' : undefined}
            onClick={() => onView(item.view)}
          >
            <PixelIcon name={item.icon} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      {view !== 'settings' && (
        <div className={styles.toggles}>
          <button type="button" aria-pressed={daylight} onClick={onToggleDaylight}>
            Daylight mode: {daylight ? 'ON' : 'OFF'}
          </button>
          <button type="button" aria-pressed={soundOn} onClick={onToggleSound}>
            Sound: {soundOn ? 'ON' : 'OFF'}
          </button>
        </div>
      )}
    </header>
  );
}
