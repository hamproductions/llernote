import { describe, expect, it } from 'vitest';
import performanceJson from '../../../data/performance-info.json';
import setlistJson from '../../../data/performance-setlists.json';
import songJson from '../../../data/song-info.json';
import { flagOf } from '../live-cat';
import { makeAnalysis, populateSetlists, populateSongs } from '../setlistAnalysis';
import type { SongData } from '~/data/songs';
import type { Setlist, Song } from '~/types';

const TOUR = '6th Live Dream';
const shows = performanceJson
  .filter((p) => p.tourName.includes(TOUR))
  .sort((a, b) => a.date.localeCompare(b.date));
const setlists = { ...(setlistJson as unknown as Record<string, Setlist>) };
for (const { id } of shows.slice(4)) delete setlists[id];

populateSongs({ songs: songJson as unknown as Song[] } as SongData);
populateSetlists(setlists);

describe('a numbered tour that is still running', () => {
  it('counts only the shows that have a setlist', () => {
    const analysis = makeAnalysis(['numbered']);
    const tour = analysis.numberedTours.find((t: { tour: string }) => t.tour.includes(TOUR))!;
    expect(shows.length).toBeGreaterThan(4);
    expect(tour.nShows).toBe(4);
    expect(tour.avgLen).toBeGreaterThan(25);
    expect(tour.coreShare).toBeGreaterThan(0.2);
  });

  it('knows the numbered lives of 2027', () => {
    const labels = ['795', '803', '831'].map(
      (id) => flagOf(performanceJson.find((p) => p.id === id)!.tourName)?.label
    );
    expect(labels).toEqual(['8th', '3rd', '9th']);
  });
});
