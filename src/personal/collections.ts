import { merge, type Json } from '~/lib/personal-sync';
import { liveStorage, quietStorage } from '~/lib/personal-sync/browser';
import { entryCollection, groupCollection, valueOf, whole } from '~/lib/personal-sync/stored';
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

/** Names under which "Delete all data" removes them too, also in versions without the sync. */
const mark = (name: string) => `llernote-synced-${name}`;

type Attendance = { updatedAt?: string; deleted?: boolean };

/**
 * A note here and a rating there both stay. When both devices changed the same field, or one removed the live,
 * the later change counts.
 */
const joinAttendance = (base: Json, mine: Json, theirs: Json) => {
  const [here, there] = [mine as Attendance, theirs as Attendance];
  const isTheirsLater = (there.updatedAt ?? '') > (here.updatedAt ?? '');
  if (here.deleted || there.deleted) return isTheirsLater ? theirs : mine;
  return merge(base, mine, theirs, isTheirsLater ? 'theirs' : 'mine').value;
};

/** Picks for the same live are joined, picks for another live are another board. */
const joinLivePicks = (base: Json, mine: Json, theirs: Json) => {
  const livesOf = (board: Json) =>
    JSON.stringify((board as { performanceIds?: string[] } | undefined)?.performanceIds);
  return livesOf(mine) === livesOf(theirs)
    ? merge(base, mine, theirs, base === undefined ? 'theirs' : 'mine').value
    : whole(base, mine, theirs);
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
  records: entryCollection({
    mark: mark('records'),
    live: true,
    storage: liveStorage,
    includes: (key) => RECORDS.includes(key),
    titles: {
      'llernote-attendance': 'Attended lives',
      'llernote-mypick': 'MyPick',
      'llernote-mypick-slots': 'Saved MyPick boards'
    },
    rules: {
      'llernote-attendance': (path) => (path.length === 1 ? joinAttendance : undefined),
      'llernote-mypick': (path) => (path.length === 1 && path[0] === 'config' ? whole : undefined),
      'llernote-mypick-slots': (path) =>
        path.length === 3 && path[2] === 'config' ? whole : undefined,
      'mypick-live-state': (path) => (path.length === 0 ? joinLivePicks : undefined),
      'llernote-setlistdle-v2': wholeAt(0),
      'llernote-setlistdle-stats-v1': highest,
      'llernote-nickname-quiz-v1': highest,
      ...Object.fromEntries(rankings.map((prefix) => [`${prefix}-retired`, () => 'set' as const]))
    }
  }),
  rankings: groupCollection({
    mark: mark('rankings'),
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
  bingo: entryCollection({
    mark: mark('bingo'),
    storage: quietStorage,
    includes: (key) => BINGO.includes(key),
    titles: { 'llernote:bingo:v1': 'Bingo card', 'llernote:bingo:v1:grids': 'Bingo cards by size' },
    rules: { 'llernote:bingo:v1': wholeAt(0), 'llernote:bingo:v1:grids': wholeAt(1) }
  })
};
