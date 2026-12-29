import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '~/i18n';
import { SetlistdleGame } from '../SetlistdleGame';
import setlistJson from '../../../../data/performance-setlists.json';
import type { Setlist } from '~/types';

const setlists = setlistJson as unknown as Record<string, Setlist>;
vi.mock('~/hooks/useSetlists', () => ({ useAllSetlists: () => setlists }));
vi.mock('~/hooks/useSongData', () => ({ useSongById: () => new Map() }));
vi.mock('~/hooks/useAbbreviations', () => ({
  useAbbreviations: () => ({ eventAliases: () => [] })
}));
vi.mock('~/components/detail/DetailStack', () => ({ useDetail: () => ({ openEvent: vi.fn() }) }));
vi.mock('~/components/game/GuessInput', () => ({
  GuessInput: ({ onGuess }: { onGuess: (id: string) => void }) => (
    <>
      <button type="button" onClick={() => onGuess(round().targetId)}>
        guess right
      </button>
      <button type="button" onClick={() => onGuess(round().targetId === '756' ? '757' : '756')}>
        guess wrong
      </button>
    </>
  )
}));

const STATS = 'llernote-setlistdle-stats-v1';
const round = () => JSON.parse(localStorage.getItem('llernote-setlistdle-v2')!);
const stats = () => JSON.parse(localStorage.getItem(STATS)!);
const guess = (kind: 'right' | 'wrong') => fireEvent.click(screen.getByText(`guess ${kind}`));
const comeBackAt = (time: string) => {
  vi.setSystemTime(new Date(time));
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: new Date('2026-12-31T21:00:00+09:00') });
  localStorage.setItem(
    STATS,
    JSON.stringify({ streak: 6, max: 6, played: 6, wins: 6, lastPlayedDate: '2026-12-30' })
  );
});
afterEach(() => vi.useRealTimers());

describe('SetlistDle over New Year', () => {
  it('shows the new puzzle in a tab left open, and the streak goes on', () => {
    render(<SetlistdleGame />);
    expect(screen.getByText('#214')).not.toBeNull();
    guess('right');
    expect(stats()).toMatchObject({ streak: 7, lastPlayedDate: '2026-12-31' });

    comeBackAt('2027-01-01T09:00:00+09:00');
    expect(screen.getByText('#215')).not.toBeNull();
    expect(round()).toMatchObject({ status: 'playing', guesses: [] });
    guess('right');
    expect(stats()).toMatchObject({ streak: 8, lastPlayedDate: '2027-01-01' });
  });

  it('turns at midnight by itself', () => {
    render(<SetlistdleGame />);
    act(() => void vi.advanceTimersByTime(3 * 3_600_000));
    expect(screen.getByText('#215')).not.toBeNull();
  });

  it('lets a puzzle that was started before midnight be finished', () => {
    vi.setSystemTime(new Date('2026-12-31T23:58:00+09:00'));
    render(<SetlistdleGame />);
    guess('wrong');
    act(() => void vi.advanceTimersByTime(5 * 60_000));
    expect(screen.getByText('#214')).not.toBeNull();
    expect(round().guesses).toHaveLength(1);

    guess('right');
    expect(stats()).toMatchObject({ streak: 7, lastPlayedDate: '2026-12-31' });
    fireEvent.click(screen.getByRole('button', { name: 'Back to today' }));
    expect(screen.getByText('#215')).not.toBeNull();
    guess('right');
    expect(stats()).toMatchObject({ streak: 8, lastPlayedDate: '2027-01-01' });
  });

  it('offers the new puzzle beside an unfinished one', () => {
    render(<SetlistdleGame />);
    guess('wrong');
    comeBackAt('2027-01-01T09:00:00+09:00');
    fireEvent.click(screen.getByRole('button', { name: 'Back to today' }));
    expect(screen.getByText('#215')).not.toBeNull();
    expect(round().guesses).toEqual([]);
  });
});
