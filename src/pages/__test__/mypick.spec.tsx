import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '~/i18n';
import Page from '../mypick/+Page';
import { myPickSlotsStore, myPickStore, saveMyPickSlot } from '~/utils/attendance/storage';
import { encodeMyPick } from '~/utils/mypick-share';
import type { MyPickConfig } from '~/types/attendance';

const toast = vi.hoisted(() => vi.fn());
vi.mock('~/data/songs', () => ({
  loadSongData: async () => ({ songs: [], songById: new Map(), songByName: new Map() })
}));
vi.mock('~/data/setlists', () => ({
  loadSetlists: async () => ({ all: {}, live: {}, remote: {} })
}));
vi.mock('~/data/abbreviations', () => ({ loadAbbreviations: () => new Promise(() => {}) }));
vi.mock('~/context/ToasterContext', () => ({ useToaster: () => ({ toast }) }));
vi.mock('~/components/layout/Metadata', () => ({ Metadata: () => null }));

const picks = { 'series:1|member': '1', 'series:2|slot:song': '100' };
const friend: MyPickConfig = {
  rows: [{ type: 'artist', id: '133' }],
  columns: [{ type: 'year', year: 2026, slot: 'song' }]
};

const openLink = (config = friend) => {
  const d = encodeMyPick({ cells: {}, updatedAt: '' }, config.rows, config.columns);
  // @ts-expect-error matching the vitest-setup.ts idiom
  window.location = new URL(`http://localhost/mypick?d=${d}`);
};

beforeEach(() => {
  toast.mockClear();
  myPickSlotsStore.set({ slots: [], activeId: null });
  myPickStore.set({ cells: picks, updatedAt: '2026-12-01T00:00:00Z' });
});

describe('opening a shared MyPick grid', () => {
  it('leaves my picks alone until I choose', async () => {
    openLink();
    render(<Page />);
    expect(await screen.findByText(/viewing a shared MyPick/i)).not.toBeNull();
    expect(myPickStore.get()?.cells).toEqual(picks);
    expect(myPickStore.get()?.config).toBeUndefined();

    await userEvent.click(screen.getByRole('button', { name: 'Back to my picks' }));
    expect(screen.queryByText(/viewing a shared MyPick/i)).toBeNull();
    expect(myPickStore.get()?.cells).toEqual(picks);
  });

  it('keeps my picks in a slot when I take the shared grid', async () => {
    openLink();
    render(<Page />);
    await userEvent.click(await screen.findByRole('button', { name: 'Make your own' }));
    expect(myPickStore.get()?.config).toEqual(friend);
    const { slots, activeId } = myPickSlotsStore.get();
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({ name: 'My picks (before the shared grid)', cells: picks });
    expect(activeId).toBeNull();
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it('uses the shared grid at once when I have nothing yet', async () => {
    myPickStore.set(null);
    openLink();
    render(<Page />);
    await waitFor(() => expect(myPickStore.get()?.config).toEqual(friend));
    expect(screen.queryByText(/viewing a shared MyPick/i)).toBeNull();
  });
});

describe('replacing my picks', () => {
  it('asks before Preset clears them', async () => {
    const config: MyPickConfig = { rows: [{ type: 'series', id: '1' }], columns: friend.columns };
    const cells = { 'series:1|year:2026:song': '100' };
    myPickStore.set({ config, cells, updatedAt: '' });
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit grid' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reset to default' }));
    expect(myPickStore.get()?.cells).toEqual(cells);

    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset to default' }));
    expect(myPickStore.get()?.cells).toEqual({});
  });

  it('asks before a slot replaces a grid that is saved nowhere', async () => {
    saveMyPickSlot('Old', { cells: { 'series:3|member': '7' } });
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Saved picks' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Load' }));
    expect(myPickStore.get()?.cells).toEqual(picks);
    expect(screen.getByText(/current grid isn't saved/i)).not.toBeNull();

    await userEvent.click(screen.getAllByRole('button', { name: 'Load' }).at(-1)!);
    expect(myPickStore.get()?.cells).toEqual({ 'series:3|member': '7' });
  });

  it('loads a slot without a question when my grid is saved', async () => {
    saveMyPickSlot('Mine', { cells: picks });
    saveMyPickSlot('Old', { cells: { 'series:3|member': '7' } });
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Saved picks' }));
    await userEvent.click((await screen.findAllByRole('button', { name: 'Load' }))[1]!);
    expect(myPickStore.get()?.cells).toEqual({ 'series:3|member': '7' });
  });

  it('asks before the current grid replaces a saved one', async () => {
    saveMyPickSlot('Old', { cells: { 'series:3|member': '7' } });
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Saved picks' }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'Overwrite with current grid' })
    );
    expect(myPickSlotsStore.get().slots[0]?.cells).toEqual({ 'series:3|member': '7' });
  });
});
