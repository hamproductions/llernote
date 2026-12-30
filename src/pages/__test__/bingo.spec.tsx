import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '~/i18n';
import { Page } from '../bingo/+Page';
import setlistJson from '../../../data/performance-setlists.json';
import songJson from '../../../data/song-info.json';
import { encodeBingo, parseBingo, type BingoCard } from '~/utils/bingo';
import type { Setlist, Song } from '~/types';

const songs = songJson as unknown as Song[];
vi.mock('~/data/songs', () => ({
  loadSongData: async () => ({
    songs,
    songById: new Map(songs.map((song) => [song.id, song])),
    songByName: new Map()
  })
}));
vi.mock('~/data/setlists', () => ({
  loadSetlists: async () => ({ all: setlistJson as unknown as Record<string, Setlist> })
}));
vi.mock('~/data/abbreviations', () => ({ loadAbbreviations: () => new Promise(() => {}) }));
vi.mock('~/components/layout/Metadata', () => ({ Metadata: () => null }));

const KEY = 'llernote:bingo:v1';
const GRIDS = `${KEY}:grids`;
const FESTIVAL_NOVEMBER = '756';
const FESTIVAL_FEBRUARY = '819';

const card = (size: number, first: number, performanceId = ''): BingoCard => {
  const freeIndex = size % 2 ? Math.floor((size * size) / 2) : null;
  const cells = Array.from({ length: size * size }, (_, i) =>
    i === freeIndex ? null : songs[first + i]!.id
  );
  return { v: 1, performanceId, freeIndex, cells };
};
const store = (own: BingoCard, grids: BingoCard[] = [own]) => {
  localStorage.setItem(KEY, JSON.stringify(own));
  localStorage.setItem(
    GRIDS,
    JSON.stringify(Object.fromEntries(grids.map((g) => [Math.sqrt(g.cells.length), g])))
  );
};
const stored = () => parseBingo(JSON.parse(localStorage.getItem(KEY)!));
const storedGrid = (size: number) => JSON.parse(localStorage.getItem(GRIDS)!)[size];
const open = async (hash = '') => {
  // @ts-expect-error matching the vitest-setup.ts idiom
  window.location = new URL(`http://localhost/bingo${hash}`);
  Object.defineProperty(document, 'fonts', { value: { load: async () => [] }, configurable: true });
  render(<Page />);
  await screen.findByRole('button', { name: /^1: / });
};

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollTo = () => {};
});
afterEach(() => vi.useRealTimers());

describe('setlist bingo keeps my cards', () => {
  it('ends a swap when the grid size changes', async () => {
    store(card(5, 0));
    await open();
    await userEvent.click(screen.getByRole('button', { name: /^21: / }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Swap' })[0]!);
    await userEvent.click(screen.getByRole('button', { name: '3×3' }));
    await userEvent.click(screen.getByRole('button', { name: /^1: / }));
    expect(stored()?.cells).toHaveLength(9);
    await userEvent.click(screen.getByRole('button', { name: '5×5' }));
    expect(stored()).toEqual(card(5, 0));
  });

  it('asks before a shared card replaces mine of the same size', async () => {
    store(card(5, 0));
    await open(`#b=${encodeBingo(card(5, 100))}`);
    await userEvent.click(screen.getByRole('button', { name: 'Copy and edit' }));
    expect(stored()).toEqual(card(5, 0));
    await userEvent.click(screen.getByRole('button', { name: 'Replace your own card?' }));
    expect(stored()).toEqual(card(5, 100));
  });

  it('copies a shared card at once when I have none of that size', async () => {
    store(card(4, 0));
    await open(`#b=${encodeBingo(card(5, 100))}`);
    await userEvent.click(screen.getByRole('button', { name: 'Copy and edit' }));
    expect(stored()).toEqual(card(5, 100));
    expect(storedGrid(4)).toEqual(card(4, 0));
  });

  it('keeps what another tab changed', async () => {
    store(card(5, 0));
    await open();
    localStorage.setItem(GRIDS, JSON.stringify({ 5: card(5, 100) }));
    await userEvent.click(screen.getByRole('button', { name: '4×4' }));
    expect(storedGrid(5)).toEqual(card(5, 100));
  });

  it('shows what another tab changed', async () => {
    store(card(5, 0));
    await open();
    localStorage.setItem(GRIDS, JSON.stringify({ 5: card(5, 100) }));
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: GRIDS })));
    await userEvent.click(screen.getByRole('button', { name: 'Shuffle songs' }));
    expect([...stored()!.cells].sort()).toEqual([...card(5, 100).cells].sort());
  });

  it('brings back a saved grid when the current card cannot be read', async () => {
    store(card(5, 0));
    localStorage.setItem(KEY, JSON.stringify({ ...card(5, 0), cells: ['1', '2'] }));
    await open();
    expect(screen.getByText('24 of 24 songs picked')).not.toBeNull();
  });
});

describe('setlist bingo for a festival held twice', () => {
  const novemberSongs = (performanceId: string) => {
    const own = card(5, 0, performanceId);
    const played = (setlistJson as unknown as Record<string, Setlist>)
      [FESTIVAL_NOVEMBER]!.items.map((item) => item.songId)
      .filter((id): id is string => !!id && songs.some((song) => song.id === id));
    const ids = [...new Set(played)];
    own.cells = own.cells.map((id) => (id === null ? null : ids.shift()!));
    return own;
  };

  it('does not score the February card with the November setlist', async () => {
    store(novemberSongs(`-${FESTIVAL_FEBRUARY}`));
    await open();
    expect(screen.queryByText(/songs played/)).toBeNull();
  });

  it('still scores the November card', async () => {
    store(novemberSongs(`-${FESTIVAL_NOVEMBER}`));
    await open();
    expect(screen.getByText(/24 of 24 songs played/)).not.toBeNull();
  });

  it('keeps a day in the list after it has passed', async () => {
    vi.useFakeTimers({ now: new Date('2027-02-14T09:00:00+09:00'), toFake: ['Date'] });
    store(card(5, 0, FESTIVAL_FEBRUARY));
    await open();
    const days = screen.getByRole<HTMLSelectElement>('combobox', { name: /specific day/ });
    expect(days.value).toBe(FESTIVAL_FEBRUARY);
  });
});
