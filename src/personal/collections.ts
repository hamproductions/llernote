import type { Json } from '~/lib/personal-sync';
import { liveStorage, localStorageCollection } from '~/lib/personal-sync/browser';
import { groupCollection, valueOf, whole } from '~/lib/personal-sync/stored';
import { LIVE_SORT_PREFIX } from '~/utils/live-sort';

const RECORDS = [
  'llernote-attendance',
  'llernote-mypick',
  'llernote-mypick-slots',
  'mypick-live-state',
  'llernote-settings',
  'llernote-eventernote-user',
  'llernote-use-abbreviations',
  'llernote-sort-unit',
  'llernote-nickname-quiz-v1',
  'llernote-setlistdle-v2',
  'llernote-setlistdle-date-v2',
  'llernote-setlistdle-stats-v1',
  ...Object.values(LIVE_SORT_PREFIX).map((prefix) => `${prefix}-retired`)
];
const BINGO = ['llernote:bingo:v1', 'llernote:bingo:v1:grids'];

/** A removed attendance stays as a dated record, so the later entry is always the right one. */
const later = (_base: Json, mine: Json, theirs: Json) => {
  const dateOf = (record: Json) => (record as { updatedAt?: string }).updatedAt ?? '';
  return dateOf(theirs) > dateOf(mine) ? theirs : mine;
};
const wholeAt = (depth: number) => (path: string[]) => (path.length === depth ? whole : undefined);
const highest = () => 'max' as const;

/** Two rankings cannot be mixed. The one with more comparisons goes on. */
const farther = (id: string) => (base: Json, mine: Json, theirs: Json) => {
  const count = (entries: Json) => Number(valueOf(entries, `${id}-comparisons-count`) ?? 0);
  const difference = count(theirs) - count(mine);
  return difference === 0 ? whole(base, mine, theirs) : difference > 0 ? theirs : mine;
};

const rankings = Object.values(LIVE_SORT_PREFIX);

export const collections = {
  records: localStorageCollection({
    mark: 'llernote-records',
    live: true,
    includes: (key) => RECORDS.includes(key),
    titles: {
      'llernote-attendance': 'Attended lives',
      'llernote-mypick': 'MyPick',
      'llernote-mypick-slots': 'Saved MyPick boards'
    },
    rules: {
      'llernote-attendance': (path) => (path.length === 1 ? later : undefined),
      'llernote-mypick': (path) => (path.length === 1 && path[0] === 'config' ? whole : undefined),
      'llernote-mypick-slots': (path) => (path[0] === 'slots' ? wholeAt(2)(path) : undefined),
      'mypick-live-state': wholeAt(0),
      'llernote-setlistdle-v2': wholeAt(0),
      'llernote-setlistdle-stats-v1': highest,
      'llernote-nickname-quiz-v1': highest,
      ...Object.fromEntries(rankings.map((prefix) => [`${prefix}-retired`, () => 'set' as const]))
    }
  }),
  rankings: groupCollection({
    mark: 'llernote-rankings',
    live: true,
    storage: liveStorage,
    groups: Object.fromEntries(
      rankings.map((prefix) => [
        prefix,
        {
          first: `${prefix}-sort-state`,
          others: [`${prefix}-comparisons-count`, `${prefix}-sort-timing`],
          local: [`${prefix}-sort-state-history`]
        }
      ])
    ),
    rule: farther,
    title: (id) => (id === LIVE_SORT_PREFIX.live ? 'Ranking of lives' : 'Ranking of shows')
  }),
  bingo: localStorageCollection({
    mark: 'llernote-bingo',
    includes: (key) => BINGO.includes(key),
    titles: { 'llernote:bingo:v1': 'Bingo card', 'llernote:bingo:v1:grids': 'Bingo cards by size' },
    rules: { 'llernote:bingo:v1': wholeAt(0), 'llernote:bingo:v1:grids': wholeAt(1) }
  })
};
