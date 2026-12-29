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
  tours: { id: string; concerts?: { venue?: { id: string } | null }[] }[];
  performances: Performance[];
  extra: Record<string, Fields>;
  setlists: Record<string, Setlist>;
}

const songNames = (items: SetlistItem[]) =>
  items.filter((item) => item.type === 'song').map((item) => item.customSongName);

export const applyCorrections = (data: CorrectedData, corrections: Corrections) => {
  const applied: string[] = [];
  const stale: string[] = [];

  const correctFields = (label: string, target: Fields | undefined, { set, was }: Correction) => {
    if (!target || !Object.keys(set).length) {
      stale.push(`${label}: missing target or fields`);
      return;
    }
    for (const key of Object.keys(set)) {
      const now = target[key] ?? null;
      if (isDeepStrictEqual(now, set[key])) continue;
      if (!isDeepStrictEqual(now, was[key])) {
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
  const showIds = new Set(data.performances.map(({ id }) => id));
  for (const [id, correction] of Object.entries(corrections.performances)) {
    correctFields(`performance ${id}`, showIds.has(id) ? data.extra[id] : undefined, correction);
  }

  for (const [id, { insert, was }] of Object.entries(corrections.setlists)) {
    const setlist = data.setlists[id];
    if (!showIds.has(id) || !setlist || !insert.length) {
      stale.push(`setlist ${id}: missing performance, setlist or insertion`);
      continue;
    }
    const added = new Set(insert.map(({ item }) => item.id));
    const original = setlist.items.filter((item) => !added.has(String(item.id)));
    const names = songNames(original);
    if (!isDeepStrictEqual(names, was)) {
      stale.push(`setlist ${id}: was ${was.join(' / ')}, now ${names.join(' / ')}`);
      continue;
    }
    if (original.length !== setlist.items.length) {
      const matches = insert.every(({ position, item }) =>
        isDeepStrictEqual(setlist.items[position], { ...item, position })
      );
      if (!matches || original.length + insert.length !== setlist.items.length) {
        stale.push(`setlist ${id}: inserted songs no longer match`);
      }
      continue;
    }
    if (
      insert.some(
        ({ position }, i) =>
          !Number.isInteger(position) || position < 0 || position > original.length + i
      )
    ) {
      stale.push(`setlist ${id}: invalid insertion position`);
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
  data.performances = data.performances.filter(({ id, isLocalPerformance }) => {
    if (!isLocalPerformance || addedIds.has(id)) return true;
    delete data.extra[id];
    applied.push(`performance ${id} removed`);
    return false;
  });

  for (const { info, extra } of corrections.addPerformances) {
    const tour = data.tours.find(({ id }) => id === info.eventId);
    if (!tour?.concerts?.some(({ venue }) => venue && venue.id === extra.venueId)) {
      stale.push(`performance ${info.id}: tour or venue no longer matches`);
      continue;
    }
    const index = data.performances.findIndex(({ id }) => id === info.id);
    const existing = data.performances[index];
    if (existing && !existing.isLocalPerformance && !isDeepStrictEqual(existing, info)) {
      stale.push(`performance ${info.id}: id already in use`);
      continue;
    }
    const listed = data.performances.find(
      ({ id, eventId, date }) => id !== info.id && eventId === info.eventId && date === info.date
    );
    if (listed) stale.push(`performance ${info.id}: LLFans lists the day as ${listed.id}`);

    const local = { ...info, isLocalPerformance: true };
    if (isDeepStrictEqual(existing, local) && isDeepStrictEqual(data.extra[info.id], extra)) {
      continue;
    }
    if (index < 0) data.performances.push(local);
    else data.performances[index] = local;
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
    tours: read('raw/llfans-detailed-tours.json'),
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
