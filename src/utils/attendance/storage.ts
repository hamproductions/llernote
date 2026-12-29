import { LocalStorage } from '~/hooks/useLocalStorage';
import type {
  AttendanceRecord,
  AttendanceStatus,
  BackupData,
  MyPick,
  MyPickConfig,
  MyPickSaveSlot,
  MyPickSaveSlots
} from '~/types/attendance';
import { columnKey, rowKey } from '~/types/attendance';
import { getBackupEntries, isRawCopy, restoreEntries } from '~/utils/local-data';

const BACKUP_VERSION = 2;

type Listener = () => void;

export class SyncedStore<T> {
  private storage: LocalStorage<T>;
  private listeners = new Set<Listener>();
  private cache: T | null = null;
  private loaded = false;

  constructor(
    public key: string,
    private empty: T
  ) {
    this.storage = new LocalStorage<T>(key);
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (event.key !== key) return;
        this.cache = this.storage.value ?? this.empty;
        this.loaded = true;
        this.notify();
      });
    }
  }

  get(): T {
    if (typeof window === 'undefined') return this.empty;
    if (!this.loaded) {
      this.cache = this.storage.value ?? this.empty;
      this.loaded = true;
    }
    return this.cache ?? this.empty;
  }

  set(value: T) {
    this.storage.value = value;
    this.cache = value;
    this.loaded = true;
    this.notify();
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export type AttendanceMap = Record<string, AttendanceRecord>;

export const attendanceStore = new SyncedStore<AttendanceMap>('llernote-attendance', {});
export const myPickStore = new SyncedStore<MyPick | null>('llernote-mypick', null);

export const setAttendance = (
  performanceId: string,
  status: AttendanceStatus,
  extra: Partial<Pick<AttendanceRecord, 'watchType' | 'rating' | 'memo'>> = {}
) => {
  const map = attendanceStore.get();
  const now = new Date().toISOString();
  const prev = map[performanceId];
  const base = prev && !prev.deleted ? prev : undefined;
  attendanceStore.set({
    ...map,
    [performanceId]: {
      ...base,
      watchType: status === 'attended' ? (base?.watchType ?? 'live') : base?.watchType,
      ...extra,
      performanceId,
      status,
      deleted: false,
      createdAt: base?.createdAt ?? now,
      updatedAt: now
    }
  });
};

export const updateAttendance = (
  performanceId: string,
  patch: Partial<Pick<AttendanceRecord, 'status' | 'watchType' | 'rating' | 'memo'>>
) => {
  const map = attendanceStore.get();
  const prev = map[performanceId];
  if (!prev || prev.deleted) return;
  if (typeof patch.memo === 'string') {
    patch = { ...patch, memo: patch.memo.trim() || undefined };
  }
  attendanceStore.set({
    ...map,
    [performanceId]: { ...prev, ...patch, updatedAt: new Date().toISOString() }
  });
};

export const removeAttendance = (performanceId: string): AttendanceRecord | undefined => {
  const map = attendanceStore.get();
  const prev = map[performanceId];
  if (!prev || prev.deleted) return;
  attendanceStore.set({
    ...map,
    [performanceId]: {
      performanceId,
      status: prev.status,
      deleted: true,
      createdAt: prev.createdAt,
      updatedAt: new Date().toISOString()
    }
  });
  return prev;
};

export const restoreAttendance = (record: AttendanceRecord) => {
  const map = attendanceStore.get();
  const current = map[record.performanceId];
  const newer = current && !current.deleted ? current : undefined;
  attendanceStore.set({
    ...map,
    [record.performanceId]: {
      ...record,
      rating: newer?.rating ?? record.rating,
      memo: newer?.memo ?? record.memo,
      updatedAt: new Date().toISOString()
    }
  });
};

export const getActiveRecords = (map: AttendanceMap): AttendanceRecord[] =>
  Object.values(map).filter((r) => !r.deleted);

export const setMyPick = (patch: Partial<Omit<MyPick, 'updatedAt'>>) => {
  const prev = myPickStore.get();
  myPickStore.set({
    cells: {},
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString()
  });
};

export const setMyPickConfig = (config: MyPickConfig) => {
  const prev = myPickStore.get();
  const validKeys = new Set(
    config.rows.flatMap((row) => config.columns.map((col) => `${rowKey(row)}|${columnKey(col)}`))
  );
  const cells = Object.fromEntries(
    Object.entries(prev?.cells ?? {}).filter(([key, value]) => value != null && validKeys.has(key))
  );
  setMyPick({ config, cells });
};

export const setMyPickCell = (key: string, id: string | null) => {
  const prev = myPickStore.get();
  const cells = { ...prev?.cells };
  if (id == null) delete cells[key];
  else cells[key] = id;
  setMyPick({ cells });
};

const EMPTY_SLOTS: MyPickSaveSlots = { slots: [], activeId: null };

export const myPickSlotsStore = new SyncedStore<MyPickSaveSlots>(
  'llernote-mypick-slots',
  EMPTY_SLOTS
);

export type MyPickSnapshot = Pick<MyPickSaveSlot, 'config' | 'cells'>;

const newSlotId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const saveMyPickSlot = (name: string, snapshot: MyPickSnapshot): MyPickSaveSlot => {
  const prev = myPickSlotsStore.get();
  const now = new Date().toISOString();
  const slot: MyPickSaveSlot = {
    id: newSlotId(),
    name: name.trim() || 'MyPick',
    config: snapshot.config,
    cells: { ...snapshot.cells },
    createdAt: now,
    updatedAt: now
  };
  myPickSlotsStore.set({ slots: [...prev.slots, slot], activeId: slot.id });
  return slot;
};

const contentOf = ({ config, cells }: MyPickSnapshot) =>
  JSON.stringify([
    config?.rows.map(rowKey),
    config?.columns.map(columnKey),
    Object.entries(cells)
      .filter(([, value]) => value != null)
      .toSorted(([a], [b]) => a.localeCompare(b))
  ]);

export const sameMyPick = (a: MyPickSnapshot, b: MyPickSnapshot) => contentOf(a) === contentOf(b);

export const isMyPickSaved = (snapshot: MyPickSnapshot) =>
  myPickSlotsStore.get().slots.some((slot) => sameMyPick(slot, snapshot));

/** Returns whether a new slot was needed. */
export const keepMyPickInSlot = (name: string) => {
  const own = myPickStore.get();
  const isNew = own !== null && !isMyPickSaved(own);
  if (isNew) saveMyPickSlot(name, own);
  setActiveMyPickSlot(null);
  return isNew;
};

export const renameMyPickSlot = (id: string, name: string) => {
  const prev = myPickSlotsStore.get();
  myPickSlotsStore.set({
    ...prev,
    slots: prev.slots.map((slot) =>
      slot.id === id
        ? { ...slot, name: name.trim() || slot.name, updatedAt: new Date().toISOString() }
        : slot
    )
  });
};

export const overwriteMyPickSlot = (id: string, snapshot: MyPickSnapshot) => {
  const prev = myPickSlotsStore.get();
  myPickSlotsStore.set({
    ...prev,
    activeId: id,
    slots: prev.slots.map((slot) =>
      slot.id === id
        ? {
            ...slot,
            config: snapshot.config,
            cells: { ...snapshot.cells },
            updatedAt: new Date().toISOString()
          }
        : slot
    )
  });
};

export const deleteMyPickSlot = (id: string) => {
  const prev = myPickSlotsStore.get();
  myPickSlotsStore.set({
    activeId: prev.activeId === id ? null : prev.activeId,
    slots: prev.slots.filter((slot) => slot.id !== id)
  });
};

export const setActiveMyPickSlot = (id: string | null) => {
  const prev = myPickSlotsStore.get();
  myPickSlotsStore.set({ ...prev, activeId: id });
};

const VALID_STATUS = new Set<AttendanceStatus>(['attended', 'interested']);

const isValidRecord = (record: unknown): record is AttendanceRecord => {
  if (typeof record !== 'object' || record === null) return false;
  const r = record as AttendanceRecord;
  return (
    typeof r.performanceId === 'string' &&
    VALID_STATUS.has(r.status) &&
    typeof r.updatedAt === 'string' &&
    typeof r.createdAt === 'string'
  );
};

const MERGED_KEYS = [attendanceStore.key, myPickStore.key, myPickSlotsStore.key];

export const exportBackup = (): BackupData => ({
  version: BACKUP_VERSION,
  exportedAt: new Date().toISOString(),
  attendance: attendanceStore.get(),
  myPick: myPickStore.get(),
  myPickSlots: myPickSlotsStore.get(),
  entries: getBackupEntries(MERGED_KEYS)
});

const parseEntry = (text: unknown) => {
  try {
    return typeof text === 'string' ? JSON.parse(text) : null;
  } catch {
    return null;
  }
};

/** The copy the error page saves holds the browser entries as they are. */
const fromRawCopy = (raw: Record<string, unknown>): BackupData => ({
  version: BACKUP_VERSION,
  exportedAt: '',
  attendance: parseEntry(raw[attendanceStore.key]) ?? {},
  myPick: parseEntry(raw[myPickStore.key]),
  myPickSlots: parseEntry(raw[myPickSlotsStore.key]),
  entries: Object.fromEntries(
    Object.entries(raw).filter(
      (entry): entry is [string, string] =>
        !MERGED_KEYS.includes(entry[0]) && typeof entry[1] === 'string'
    )
  )
});

/**
 * `isLeftOut` says whether something in the backup was left out because this device already has its own.
 * `stayRemoved` counts the lives that were removed here after the backup was made.
 */
export const importBackup = (
  backup: BackupData | Record<string, unknown>
): { isLeftOut: boolean; stayRemoved: number } => {
  const data = (
    isRawCopy(backup) ? fromRawCopy(backup as Record<string, unknown>) : backup
  ) as BackupData;
  if (
    typeof data !== 'object' ||
    data === null ||
    typeof data.attendance !== 'object' ||
    data.attendance === null ||
    typeof data.version !== 'number' ||
    data.version > BACKUP_VERSION
  ) {
    throw new Error('Invalid backup data');
  }
  const current = attendanceStore.get();
  const merged: AttendanceMap = { ...current };
  let stayRemoved = 0;
  for (const [id, record] of Object.entries(data.attendance)) {
    if (!isValidRecord(record)) continue;
    const existing = merged[id];
    if (!existing || record.updatedAt > existing.updatedAt) {
      merged[id] = record;
    } else if (existing.deleted && !record.deleted) {
      stayRemoved++;
    }
  }
  attendanceStore.set(merged);

  const incomingPick = data.myPick;
  const currentPick = myPickStore.get();
  if (
    incomingPick &&
    typeof incomingPick === 'object' &&
    typeof incomingPick.cells === 'object' &&
    incomingPick.cells !== null
  ) {
    if (!currentPick) {
      myPickStore.set(incomingPick);
    } else {
      const newer = incomingPick.updatedAt > currentPick.updatedAt ? incomingPick : currentPick;
      const older = newer === incomingPick ? currentPick : incomingPick;
      myPickStore.set({
        ...newer,
        cells: { ...older.cells, ...newer.cells }
      });
    }
  }

  const incomingSlots = data.myPickSlots;
  if (incomingSlots && typeof incomingSlots === 'object' && Array.isArray(incomingSlots.slots)) {
    const current = myPickSlotsStore.get();
    const byId = new Map(current.slots.map((slot) => [slot.id, slot]));
    for (const slot of incomingSlots.slots) {
      if (typeof slot?.id !== 'string' || typeof slot.cells !== 'object' || slot.cells === null) {
        continue;
      }
      const existing = byId.get(slot.id);
      if (!existing || slot.updatedAt > existing.updatedAt) byId.set(slot.id, slot);
    }
    myPickSlotsStore.set({
      slots: [...byId.values()],
      activeId: current.activeId ?? incomingSlots.activeId ?? null
    });
  }

  return { isLeftOut: restoreEntries(data.entries ?? {}), stayRemoved };
};
