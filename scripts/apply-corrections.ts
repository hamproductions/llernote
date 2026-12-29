import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

type Fields = Record<string, unknown>;
type Correction = { set: Fields; was: Fields };
type Performance = Fields & { id: string; eventId?: string; date: string };
type SetlistItem = Fields & { type: string; customSongName?: string };
type Setlist = Fields & {
  items: SetlistItem[];
  sections: { startIndex: number; endIndex: number }[];
};

export interface Corrections {
  songs: Record<string, Correction>;
  performances: Record<string, Correction>;
  setlists: Record<
    string,
    { insert: { position: number; item: SetlistItem & { id: string } }[]; was: string[] }
  >;
  addPerformances: { info: Performance; extra: Fields }[];
}

export interface CorrectedData {
  songs: (Fields & { id: string })[];
  performances: Performance[];
  extra: Record<string, Fields>;
  setlists: Record<string, Setlist>;
}

const FIRST_ADDED_ID = 100001;

const songNames = (setlist: Setlist) =>
  setlist.items.filter((item) => item.type === 'song').map((item) => item.customSongName);

export const applyCorrections = (data: CorrectedData, corrections: Corrections) => {
  const applied: string[] = [];
  const stale: string[] = [];

  const correctFields = (label: string, target: Fields | undefined, { set, was }: Correction) => {
    for (const key of Object.keys(set)) {
      const now = target?.[key] ?? null;
      if (isDeepStrictEqual(now, set[key])) continue;
      if (!target || !isDeepStrictEqual(now, was[key])) {
        stale.push(`${label} ${key}: was ${JSON.stringify(was[key])}, now ${JSON.stringify(now)}`);
        continue;
      }
      target[key] = set[key];
      applied.push(`${label} ${key}`);
    }
  };

  const songById = new Map(data.songs.map((song) => [song.id, song]));
  for (const [id, correction] of Object.entries(corrections.songs)) {
    correctFields(`song ${id}`, songById.get(id), correction);
  }
  for (const [id, correction] of Object.entries(corrections.performances)) {
    correctFields(`performance ${id}`, data.extra[id], correction);
  }

  for (const [id, { insert, was }] of Object.entries(corrections.setlists)) {
    const setlist = data.setlists[id];
    if (setlist && insert.every(({ item }) => setlist.items.some(({ id }) => id === item.id))) {
      continue;
    }
    if (!setlist || !isDeepStrictEqual(songNames(setlist), was)) {
      const now = setlist ? songNames(setlist).join(' / ') : 'no setlist';
      stale.push(`setlist ${id}: was ${was.join(' / ')}, now ${now}`);
      continue;
    }
    for (const { position, item } of insert) {
      setlist.items.splice(position, 0, item);
      for (const section of setlist.sections) {
        if (section.startIndex > position) section.startIndex += 1;
        if (section.endIndex >= position) section.endIndex += 1;
      }
    }
    setlist.items = setlist.items.map((item, position) => ({ ...item, position }));
    applied.push(`setlist ${id}`);
  }

  const addedIds = new Set(corrections.addPerformances.map(({ info }) => info.id));
  const isKept = (id: string) => Number(id) < FIRST_ADDED_ID || addedIds.has(id);
  const dropped = data.performances.filter(({ id }) => !isKept(id));
  applied.push(...dropped.map(({ id }) => `performance ${id} removed`));
  data.performances = data.performances.filter(({ id }) => isKept(id));
  data.extra = Object.fromEntries(Object.entries(data.extra).filter(([id]) => isKept(id)));

  for (const { info, extra } of corrections.addPerformances) {
    const listed = data.performances.find(
      ({ id, eventId, date }) => id !== info.id && eventId === info.eventId && date === info.date
    );
    if (listed) stale.push(`performance ${info.id}: LLFans lists the day as ${listed.id}`);

    const index = data.performances.findIndex(({ id }) => id === info.id);
    if (
      isDeepStrictEqual(data.performances[index], info) &&
      isDeepStrictEqual(data.extra[info.id], extra)
    ) {
      continue;
    }
    if (index < 0) data.performances.push(info);
    else data.performances[index] = info;
    data.extra[info.id] = extra;
    applied.push(`performance ${info.id}`);
  }

  return { applied, stale };
};

const main = () => {
  const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
  const read = <T>(file: string) => JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as T;
  const write = (file: string, value: unknown) =>
    writeFileSync(join(dataDir, file), JSON.stringify(value));

  const data: CorrectedData = {
    songs: read('song-info.json'),
    performances: read('performance-info.json'),
    extra: read('event-extra.json'),
    setlists: read('performance-setlists.json')
  };
  const { applied, stale } = applyCorrections(data, read('llfans-corrections.json'));

  for (const entry of stale) console.log(`apply-corrections: no longer fits: ${entry}`);

  if (process.argv.includes('--check')) {
    for (const entry of applied) console.log(`apply-corrections: not in the data yet: ${entry}`);
    if (stale.length + applied.length > 0) process.exit(1);
    console.log('apply-corrections: every correction is in the data');
    return;
  }

  if (applied.length > 0) {
    write('song-info.json', data.songs);
    write('performance-info.json', data.performances);
    write('event-extra.json', data.extra);
    write('performance-setlists.json', data.setlists);
  }
  console.log(`apply-corrections: ${applied.length} applied, ${stale.length} no longer fit`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
