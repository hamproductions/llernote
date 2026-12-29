import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '~/i18n';
import Page from '../sort/+Page';
import type { AttendanceRecord } from '~/types/attendance';
import type { Performance, Setlist } from '~/types';

const mockData = vi.hoisted(() => ({ performances: [] as Performance[] }));

const makePerformance = (
  overrides: Partial<Performance> & { id: string; date: string }
): Performance => ({
  tourName: overrides.tourName ?? overrides.id,
  performanceName: '',
  venue: 'Venue',
  seriesIds: [],
  status: 'completed',
  hasSetlist: true,
  category: 'live',
  ...overrides
});

const performances: Performance[] = [
  makePerformance({ id: '1', tourName: 'Tour Alpha', date: '2026-03-01' }),
  makePerformance({ id: '2', tourName: 'Tour Bravo', date: '2026-02-01' }),
  makePerformance({ id: '3', tourName: 'Tour Charlie', date: '2026-01-01' })
];
mockData.performances.push(...performances);

const setlists: Record<string, Setlist> = {
  '1': {
    id: 'setlist-1',
    performanceId: '1',
    items: [{ id: 'i1', type: 'song', position: 0, songId: 'song-1' }],
    sections: [],
    isActual: true
  }
};

let attendanceMap: Record<string, AttendanceRecord> = {};

vi.mock('~/hooks/useData', () => ({
  usePerformances: () => performances,
  usePerformanceById: () => new Map(performances.map((p) => [p.id, p])),
  useArtistById: () => new Map(),
  useSeries: () => [],
  useSeriesById: () => new Map(),
  useEventYears: () => ['2026'],
  useLiveThumb: () => undefined
}));

vi.mock('~/hooks/useAttendance', () => ({
  useAttendance: () => ({
    map: attendanceMap,
    records: Object.values(attendanceMap).filter((r) => !r.deleted)
  })
}));
vi.mock('~/hooks/useSetlists', () => ({
  useAllSetlists: () => setlists
}));
vi.mock('~/hooks/useSongData', () => ({ useSongById: () => new Map() }));
vi.mock('~/data/core', async (importOriginal) => ({
  ...(await importOriginal()),
  sortedPerformances: mockData.performances
}));
vi.mock('~/context/ToasterContext', () => ({ useToaster: () => ({ toast: vi.fn() }) }));
vi.mock('~/components/detail/DetailStack', () => ({
  useDetail: () => ({ openSong: vi.fn(), openEvent: vi.fn(), openVenue: vi.fn() })
}));
vi.mock('~/components/layout/Metadata', () => ({ Metadata: () => null }));

const attended = (performanceId: string): AttendanceRecord => ({
  performanceId,
  status: 'attended',
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01'
});

// The shared vitest setup replaces window.location with a plain URL, so navigation is
// simulated by reassigning it rather than through the history API.
const setUrl = (url: string) => {
  // @ts-expect-error matching the vitest-setup.ts idiom
  window.location = new URL(url);
};

beforeEach(() => {
  localStorage.clear();
  attendanceMap = { '1': attended('1'), '2': attended('2'), '3': attended('3') };
  setUrl('http://localhost/sort');
});

const startSort = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: /Start ranking/i }));
};

describe('/sort', () => {
  it('shows the setup screen with the attended pool before starting', () => {
    render(<Page />);

    expect(screen.getByText(/3 lives to rank/i)).not.toBeNull();
    expect(screen.getByRole('button', { name: /Start ranking/i })).not.toBeNull();
  });

  it('persists the comparison unit across reloads', async () => {
    const user = userEvent.setup();
    const first = render(<Page />);
    const unitSelect = screen.getByRole('combobox', { name: /Compare/i });

    await user.selectOptions(unitSelect, 'performance');
    expect(JSON.parse(localStorage.getItem('llernote-sort-unit') ?? 'null')).toBe('performance');

    first.unmount();
    render(<Page />);

    await waitFor(() =>
      expect((screen.getByRole('combobox', { name: /Compare/i }) as HTMLSelectElement).value).toBe(
        'performance'
      )
    );
  });

  it('writes a switched performance mode to its own storage keys', async () => {
    const user = userEvent.setup();
    const first = render(<Page />);

    await user.selectOptions(screen.getByRole('combobox', { name: /Compare/i }), 'performance');
    await startSort(user);

    const saved = localStorage.getItem('live-perfs-sort-state');
    expect(saved).not.toBeNull();
    expect(localStorage.getItem('lives-sort-state')).toBeNull();
    expect(localStorage.getItem('live-perfs-sort-timing')).not.toBeNull();
    expect(localStorage.getItem('lives-sort-timing')).toBeNull();

    first.unmount();
    render(<Page />);

    await waitFor(() => expect(screen.getByText(/Which live do you prefer/i)).not.toBeNull());
    expect(localStorage.getItem('live-perfs-sort-state')).toBe(saved);
    expect(localStorage.getItem('lives-sort-state')).toBeNull();
  });

  it('blocks starting when fewer than two lives are in the pool', () => {
    attendanceMap = { '1': attended('1') };
    render(<Page />);

    expect(screen.getByRole('button', { name: /Start ranking/i }).hasAttribute('disabled')).toBe(
      true
    );
    expect(screen.getByText(/at least two lives/i)).not.toBeNull();
  });

  it('presents two lives to compare once started', async () => {
    const user = userEvent.setup();
    render(<Page />);
    await startSort(user);

    expect(screen.getByText(/Which live do you prefer/i)).not.toBeNull();
    const titles = ['Tour Alpha', 'Tour Bravo', 'Tour Charlie'].filter(
      (title) => screen.queryByText(title) !== null
    );
    expect(titles).toHaveLength(2);
  });

  it('runs to a complete ranking and shows every live exactly once', async () => {
    const user = userEvent.setup();
    render(<Page />);
    await startSort(user);

    let guard = 0;
    while (screen.queryByText(/Which live do you prefer/i) && guard++ < 50) {
      await user.keyboard('{ArrowLeft}');
    }

    expect(screen.getByText(/Your ranking/i)).not.toBeNull();
    for (const title of ['Tour Alpha', 'Tour Bravo', 'Tour Charlie']) {
      expect(screen.getAllByText(title)).toHaveLength(1);
    }
  });

  it('expands the setlist on both cards together', async () => {
    const user = userEvent.setup();
    render(<Page />);
    await startSort(user);

    const toggles = screen.getAllByRole('button', { name: /Show setlist/i });
    expect(toggles).toHaveLength(2);

    await user.click(toggles[0]!);

    expect(screen.getAllByRole('button', { name: /Hide setlist/i })).toHaveLength(2);
  });

  it('renders a shared ranking read-only from the ?d= parameter', async () => {
    const { encodeLiveSortResults } = await import('~/utils/live-sort-share');
    const encoded = encodeLiveSortResults({
      unit: 'live',
      results: [['live:2026-03-01:Tour Alpha'], ['live:2026-02-01:Tour Bravo']]
    });
    setUrl(`http://localhost/sort?d=${encodeURIComponent(encoded)}`);

    render(<Page />);

    const heading = await screen.findByText(/Your ranking/i);
    expect(heading).not.toBeNull();
    // Read-only: no share controls, and a way back to sorting.
    expect(screen.queryByRole('button', { name: /Copy link/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Back to ranking/i })).not.toBeNull();
  });

  it('marks tied lives as sharing a rank', async () => {
    const user = userEvent.setup();
    render(<Page />);
    await startSort(user);

    let guard = 0;
    while (screen.queryByText(/Which live do you prefer/i) && guard++ < 50) {
      await user.keyboard('{ArrowDown}');
    }

    // All three tied into one bucket: one rank number, two "Tied" markers.
    expect(screen.getAllByText(/^Tied$/)).toHaveLength(2);
    expect(screen.getAllByText(/^1$/)).toHaveLength(1);
  });

  describe('retiring', () => {
    const titles = ['Tour Alpha', 'Tour Bravo', 'Tour Charlie'];
    const onScreen = () => titles.filter((title) => screen.queryByText(title) !== null);
    const finishSort = async (user: ReturnType<typeof userEvent.setup>) => {
      let guard = 0;
      while (screen.queryByText(/Which live do you prefer/i) && guard++ < 50) {
        await user.keyboard('{ArrowLeft}');
      }
    };

    it('drops a retired live from the ranking and from later sorts', async () => {
      const user = userEvent.setup();
      const first = render(<Page />);
      await startSort(user);

      const [victim] = onScreen();
      await user.click(screen.getByRole('button', { name: `Leave out: ${victim}` }));
      await finishSort(user);

      expect(screen.getByText(/Your ranking/i)).not.toBeNull();
      expect(screen.queryByText(victim!)).toBeNull();
      expect(onScreen()).toHaveLength(2);

      // Still retired after starting over and reloading.
      await user.click(screen.getByRole('button', { name: /Start over/i }));
      first.unmount();
      render(<Page />);
      await waitFor(() => expect(screen.getByText(/2 lives to rank/i)).not.toBeNull());
      expect(screen.getByRole('button', { name: /1 left out/i })).not.toBeNull();
    });

    it('brings a retired live back on undo without un-retiring anything else', async () => {
      const user = userEvent.setup();
      render(<Page />);
      await startSort(user);

      const [victim] = onScreen();
      await user.click(screen.getByRole('button', { name: `Leave out: ${victim}` }));
      expect(JSON.parse(localStorage.getItem('lives-retired') ?? '[]')).toHaveLength(1);

      await user.click(screen.getByRole('button', { name: /^Undo$/i }));

      expect(screen.getByText(victim!)).not.toBeNull();
      expect(JSON.parse(localStorage.getItem('lives-retired') ?? '[]')).toEqual([]);
    });

    it('restores retired lives from the setup screen', async () => {
      localStorage.setItem(
        'lives-retired',
        JSON.stringify(['live:2026-03-01:Tour Alpha', 'live:2026-02-01:Tour Bravo'])
      );
      const user = userEvent.setup();
      render(<Page />);

      await waitFor(() => expect(screen.getByText(/at least two lives/i)).not.toBeNull());
      await user.click(screen.getByRole('button', { name: /2 left out/i }));
      await user.click(screen.getByRole('button', { name: 'Bring back: Tour Alpha' }));
      expect(screen.getByText(/2 lives to rank/i)).not.toBeNull();

      await user.click(screen.getByRole('button', { name: /Bring them all back/i }));
      expect(screen.getByText(/3 lives to rank/i)).not.toBeNull();
      expect(screen.queryByRole('button', { name: /left out/i })).toBeNull();
    });
  });
});
