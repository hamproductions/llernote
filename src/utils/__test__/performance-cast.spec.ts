import { describe, expect, it } from 'vitest';
import type { Artist, Setlist, Song } from '~/types';
import { buildPerformanceCharacterMap } from '../performance-cast';

describe('buildPerformanceCharacterMap', () => {
  it('uses loaded data after an initial empty or incomplete call', () => {
    const setlists = {
      p2: {
        id: 'setlist-2',
        performanceId: 'p2',
        items: [{ id: 'item-2', type: 'song', position: 0, songId: 'song-2' }],
        sections: [],
        isActual: true
      } as Setlist
    };
    const songs = new Map([
      ['song-2', { id: 'song-2', name: 'Song', artists: [{ id: 'artist-2' }], seriesIds: [1] }]
    ]);
    const artists = new Map([
      ['artist-2', { id: 'artist-2', name: 'Artist', characters: ['2'], seriesIds: [1] }]
    ]);

    expect(buildPerformanceCharacterMap({}, new Map(), artists).size).toBe(0);
    expect([...buildPerformanceCharacterMap(setlists, new Map(), artists).get('p2')!]).toEqual([]);
    expect([...buildPerformanceCharacterMap(setlists, songs, artists).get('p2')!]).toEqual(['2']);
    expect(buildPerformanceCharacterMap({}, songs, artists).has('p2')).toBe(false);
  });

  it('ignores missing character ids from artist data', () => {
    const map = buildPerformanceCharacterMap(
      {
        p1: {
          id: 'setlist-1',
          performanceId: 'p1',
          items: [{ id: 'item-1', type: 'song', position: 0, songId: 'song-1' }],
          sections: [],
          isActual: true
        } as Setlist
      },
      new Map([
        [
          'song-1',
          {
            id: 'song-1',
            name: 'Song',
            artists: [{ id: 'artist-1' }],
            seriesIds: [1]
          } as Song
        ]
      ]),
      new Map([
        [
          'artist-1',
          {
            id: 'artist-1',
            name: 'Unknown',
            characters: [null as unknown as string, '1'],
            seriesIds: [1]
          } as Artist
        ]
      ])
    );

    expect([...map.get('p1')!]).toEqual(['1']);
  });
});
