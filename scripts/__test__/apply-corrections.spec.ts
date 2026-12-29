import { describe, expect, test } from 'vitest';
import { applyCorrections, type CorrectedData, type Corrections } from '../apply-corrections';

const day = {
  id: '100001',
  eventId: '327',
  tourName: 'Anniversary',
  date: '2027-06-12',
  seriesIds: ['6']
};

const corrections: Corrections = {
  songs: { '452': { set: { releasedOn: '2022-07-27' }, was: { releasedOn: '2022-07-13' } } },
  performances: { '1': { set: { startTime: '16:00' }, was: { startTime: null } } },
  setlists: {
    '139': {
      insert: [
        { position: 1, item: { id: 'correction-139-1', type: 'song', customSongName: 'Jingle' } }
      ],
      was: ['A', 'B']
    }
  },
  addPerformances: [{ info: day, extra: { venueId: '5' } }]
};

const llfansData = (): CorrectedData => ({
  songs: [{ id: '452', releasedOn: '2022-07-13' }],
  performances: [{ id: '139', eventId: '1', date: '2019-12-04' }],
  extra: { '1': {} },
  setlists: {
    '139': {
      items: [
        { id: '1', type: 'song', position: 0, customSongName: 'A' },
        { id: '2', type: 'mc', position: 1 },
        { id: '3', type: 'song', position: 2, customSongName: 'B' }
      ],
      sections: [
        { startIndex: 0, endIndex: 1 },
        { startIndex: 2, endIndex: 2 }
      ]
    }
  }
});

describe('applyCorrections', () => {
  test('corrects fresh LLFans data once', () => {
    const data = llfansData();
    const first = applyCorrections(data, corrections);

    expect(first.stale).toEqual([]);
    expect(first.applied).toHaveLength(4);
    expect(data.songs[0].releasedOn).toBe('2022-07-27');
    expect(data.extra['1'].startTime).toBe('16:00');
    expect(data.setlists['139'].items.map((item) => [item.customSongName, item.position])).toEqual([
      ['A', 0],
      ['Jingle', 1],
      [undefined, 2],
      ['B', 3]
    ]);
    expect(data.setlists['139'].sections).toEqual([
      { startIndex: 0, endIndex: 2 },
      { startIndex: 3, endIndex: 3 }
    ]);
    expect(data.performances).toContainEqual(day);
    expect(data.extra['100001']).toEqual({ venueId: '5' });

    expect(applyCorrections(data, corrections)).toEqual({ applied: [], stale: [] });
  });

  test('leaves a value LLFans has changed and reports it', () => {
    const data = llfansData();
    data.songs[0].releasedOn = '2022-08-01';
    data.setlists['139'].items.pop();
    data.extra = {};

    const { stale } = applyCorrections(data, corrections);

    expect(stale).toHaveLength(3);
    expect(data.songs[0].releasedOn).toBe('2022-08-01');
    expect(data.setlists['139'].items).toHaveLength(2);
  });

  test('reports an added show once LLFans lists the day, and keeps it', () => {
    const data = llfansData();
    data.performances.push({ id: '840', eventId: '327', date: '2027-06-12' });

    expect(applyCorrections(data, corrections).stale).toEqual([
      'performance 100001: LLFans lists the day as 840'
    ]);
    expect(data.performances.map(({ id }) => id)).toEqual(['139', '840', '100001']);
  });

  test('removes an added show whose entry is gone', () => {
    const data = llfansData();
    applyCorrections(data, corrections);
    applyCorrections(data, { ...corrections, addPerformances: [] });

    expect(data.performances.map(({ id }) => id)).toEqual(['139']);
    expect(data.extra['100001']).toBeUndefined();
  });
});
