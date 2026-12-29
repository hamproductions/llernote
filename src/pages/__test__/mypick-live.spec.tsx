import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '~/i18n';
import Page from '../mypick/live/+Page';
import SharePage from '../mypick/live/share/+Page';
import { encodeMyPickLive } from '~/utils/mypick-live-share';
import type { MyPickLiveState } from '~/types/mypick-live';

const KEY = 'mypick-live-state';
const picker = vi.hoisted(() => ({ ids: [] as string[] }));

vi.mock('~/data/songs', () => ({
  loadSongData: async () => ({ songs: [], songById: new Map(), songByName: new Map() })
}));
vi.mock('~/data/setlists', () => ({
  loadSetlists: async () => ({ all: {}, live: {}, remote: {} })
}));
vi.mock('~/data/abbreviations', () => ({ loadAbbreviations: () => new Promise(() => {}) }));
vi.mock('~/context/ToasterContext', () => ({ useToaster: () => ({ toast: vi.fn() }) }));
vi.mock('~/components/layout/Metadata', () => ({ Metadata: () => null }));
vi.mock('~/components/mypick/LivePickerDialog', () => ({
  LivePickerDialog: ({ onConfirm }: { onConfirm: (ids: string[]) => void }) => (
    <button type="button" onClick={() => onConfirm(picker.ids)}>
      confirm lives
    </button>
  )
}));

const mine: MyPickLiveState = {
  performanceIds: ['756'],
  awards: { best_song: { type: 'song', id: '1' }, c_1: { type: 'song', id: '2' } },
  unitPicks: { '1': '1' },
  customAwards: [{ id: 'c_1', label: 'Best MC' }]
};
const friend: MyPickLiveState = {
  performanceIds: ['753'],
  awards: { best_song: { type: 'song', id: '9' } },
  unitPicks: {},
  customAwards: []
};
const stored = () => JSON.parse(localStorage.getItem(KEY)!);
const choose = async (...ids: string[]) => {
  picker.ids = ids;
  await userEvent.click(screen.getByRole('button', { name: 'confirm lives' }));
};

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(KEY, JSON.stringify(mine));
});

describe('changing the live of my board', () => {
  it('keeps every pick when a day is added', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    render(<Page />);
    await choose('756', '757');
    expect(stored()).toEqual({ ...mine, performanceIds: ['756', '757'] });
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks before another live clears the picks', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<Page />);
    await choose('753');
    expect(stored()).toEqual(mine);
    confirm.mockReturnValue(true);
    await choose('753');
    expect(stored()).toMatchObject({ performanceIds: ['753'], awards: {}, customAwards: [] });
  });
});

describe('a shared board', () => {
  it('asks before it replaces mine', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    // @ts-expect-error the page leaves by setting `href`, which a URL refuses
    window.location = { search: `?d=${encodeMyPickLive(friend)}`, href: '' };
    render(<SharePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Make your own' }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(stored()).toEqual(mine);
    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole('button', { name: 'Make your own' }));
    expect(stored()).toEqual(friend);
  });
});
