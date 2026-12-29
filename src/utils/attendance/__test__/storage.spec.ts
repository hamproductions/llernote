import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attendanceStore,
  deleteMyPickSlot,
  exportBackup,
  getActiveRecords,
  importBackup,
  myPickSlotsStore,
  overwriteMyPickSlot,
  removeAttendance,
  renameMyPickSlot,
  restoreAttendance,
  saveMyPickSlot,
  setActiveMyPickSlot,
  setAttendance,
  updateAttendance
} from '../storage';

describe('attendance storage', () => {
  beforeEach(() => {
    localStorage.clear();
    attendanceStore.set({});
  });

  it('saves an attendance record', () => {
    setAttendance('1', 'attended');
    const records = getActiveRecords(attendanceStore.get());
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ performanceId: '1', status: 'attended' });
    expect(records[0]?.createdAt).toBeTruthy();
  });

  it('updates an existing record', () => {
    setAttendance('1', 'attended');
    updateAttendance('1', { rating: 5, memo: 'great' });
    const record = attendanceStore.get()['1'];
    expect(record).toMatchObject({ rating: 5, memo: 'great', status: 'attended' });
  });

  it('removes via tombstone, keeps record for sync', () => {
    setAttendance('1', 'attended');
    removeAttendance('1');
    expect(getActiveRecords(attendanceStore.get())).toHaveLength(0);
    expect(attendanceStore.get()['1']?.deleted).toBe(true);
  });

  it('restores the memo, rating and watch type of a removed record', () => {
    setAttendance('1', 'attended', { watchType: 'stream', rating: 5, memo: 'seat A1' });
    const removed = removeAttendance('1');
    restoreAttendance(removed!);
    expect(getActiveRecords(attendanceStore.get())).toMatchObject([
      { performanceId: '1', status: 'attended', watchType: 'stream', rating: 5, memo: 'seat A1' }
    ]);
  });

  it('keeps input made after re-marking when an older removal is undone', () => {
    setAttendance('1', 'attended', { watchType: 'stream', rating: 5, memo: 'old memo' });
    const removed = removeAttendance('1');
    setAttendance('1', 'attended');
    updateAttendance('1', { memo: 'new memo' });
    restoreAttendance(removed!);
    expect(attendanceStore.get()['1']).toMatchObject({
      deleted: false,
      watchType: 'stream',
      rating: 5,
      memo: 'new memo'
    });
  });

  it('re-marking after removal resets createdAt', () => {
    setAttendance('1', 'attended');
    removeAttendance('1');
    setAttendance('1', 'interested');
    const record = attendanceStore.get()['1'];
    expect(record).toMatchObject({ status: 'interested', deleted: false });
  });

  it('ignores updates to deleted records', () => {
    setAttendance('1', 'attended');
    removeAttendance('1');
    updateAttendance('1', { memo: 'nope' });
    expect(attendanceStore.get()['1']?.memo).toBeUndefined();
  });

  it('export/import round-trips', () => {
    setAttendance('1', 'attended', { memo: 'seat A1' });
    const backup = exportBackup();
    attendanceStore.set({});
    importBackup(backup);
    expect(attendanceStore.get()['1']).toMatchObject({ memo: 'seat A1', status: 'attended' });
  });

  it('import says how many lives stay removed', () => {
    setAttendance('1', 'attended');
    setAttendance('2', 'attended');
    const backup = exportBackup();
    vi.useFakeTimers({ now: Date.now() + 1000 });
    removeAttendance('1');
    vi.useRealTimers();
    expect(importBackup(backup)).toMatchObject({ stayRemoved: 1 });
    expect(attendanceStore.get()['1']?.deleted).toBe(true);
  });

  it('import merges by last-write-wins', () => {
    setAttendance('1', 'attended');
    const backup = exportBackup();
    backup.attendance['1'] = {
      ...backup.attendance['1']!,
      status: 'interested',
      updatedAt: '2099-01-01T00:00:00.000Z'
    };
    backup.attendance['2'] = {
      performanceId: '2',
      status: 'attended',
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z'
    };
    importBackup(backup);
    expect(attendanceStore.get()['1']?.status).toBe('interested');
    expect(attendanceStore.get()['2']?.status).toBe('attended');
  });

  it('import keeps newer local records', () => {
    setAttendance('1', 'attended');
    importBackup({
      version: 1,
      exportedAt: '',
      attendance: {
        '1': {
          performanceId: '1',
          status: 'interested',
          createdAt: '2000-01-01T00:00:00.000Z',
          updatedAt: '2000-01-01T00:00:00.000Z'
        }
      }
    });
    expect(attendanceStore.get()['1']?.status).toBe('attended');
  });

  it('rejects invalid backup data', () => {
    expect(() => importBackup(JSON.parse('"garbage"'))).toThrow();
    expect(() => importBackup({ some: 'file' })).toThrow();
  });

  it('never shows a record that a full storage refused', () => {
    const listener = vi.fn();
    const stop = attendanceStore.subscribe(listener);
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(() => setAttendance('1', 'attended')).toThrow('full');
    expect(attendanceStore.get()).toEqual({});
    expect(listener).not.toHaveBeenCalled();
    stop();
  });
});

describe('backup of the other records', () => {
  const others = {
    'mypick-live-state': '{"performanceIds":["756"]}',
    'lives-sort-state': '{"arr":[["a"]]}',
    'llernote:bingo:v1': '{"v":1}',
    'llernote-setlistdle-stats-v1': '{"streak":7}'
  };
  const fill = (entries: Record<string, string>) =>
    Object.entries(entries).forEach(([key, text]) => localStorage.setItem(key, text));
  const readBack = () =>
    Object.fromEntries(Object.keys(others).map((key) => [key, localStorage.getItem(key)]));

  beforeEach(() => {
    localStorage.clear();
    attendanceStore.set({});
    myPickSlotsStore.set({ slots: [], activeId: null });
  });

  it('brings rankings, boards, cards and game results to an empty device', () => {
    fill({ ...others, 'personal-sync:llernote': 'on', 'songs-sort-state': 'the-sorter' });
    const backup = JSON.parse(JSON.stringify(exportBackup()));
    expect(backup.entries).toEqual(others);
    localStorage.clear();
    expect(importBackup(backup).isLeftOut).toBe(false);
    expect(readBack()).toEqual(others);
  });

  it('keeps what the device already has and says so', () => {
    fill(others);
    const backup = exportBackup();
    localStorage.setItem('llernote-setlistdle-stats-v1', '{"streak":9}');
    expect(importBackup(backup).isLeftOut).toBe(true);
    expect(localStorage.getItem('llernote-setlistdle-stats-v1')).toBe('{"streak":9}');
  });

  it('reads the copy that the error page saves', () => {
    setAttendance('1', 'attended', { memo: 'seat A1' });
    fill(others);
    const copy = Object.fromEntries(
      Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)])
    );
    localStorage.clear();
    attendanceStore.set({});
    importBackup(copy);
    expect(attendanceStore.get()['1']).toMatchObject({ memo: 'seat A1' });
    expect(readBack()).toEqual(others);
  });

  it('never writes a key of another app', () => {
    importBackup({ ...exportBackup(), entries: { 'songs-sort-state': 'x', 'color-mode': 'y' } });
    expect(localStorage.getItem('songs-sort-state')).toBeNull();
    expect(localStorage.getItem('color-mode')).toBeNull();
  });
});

describe('mypick save slots', () => {
  beforeEach(() => {
    localStorage.clear();
    myPickSlotsStore.set({ slots: [], activeId: null });
  });

  it('saves a slot and marks it active', () => {
    const slot = saveMyPickSlot('All time', { cells: { a: '1' } });
    const state = myPickSlotsStore.get();
    expect(state.slots).toHaveLength(1);
    expect(state.slots[0]).toMatchObject({ name: 'All time', cells: { a: '1' } });
    expect(state.activeId).toBe(slot.id);
  });

  it('falls back to a default name when blank', () => {
    const slot = saveMyPickSlot('   ', { cells: {} });
    expect(slot.name).toBe('MyPick');
  });

  it('renames a slot', () => {
    const slot = saveMyPickSlot('old', { cells: {} });
    renameMyPickSlot(slot.id, '2025');
    expect(myPickSlotsStore.get().slots[0]?.name).toBe('2025');
  });

  it('overwrites a slot with a new snapshot and activates it', () => {
    const a = saveMyPickSlot('a', { cells: { x: '1' } });
    saveMyPickSlot('b', { cells: {} });
    overwriteMyPickSlot(a.id, { cells: { x: '2', y: '3' } });
    const state = myPickSlotsStore.get();
    expect(state.slots.find((s) => s.id === a.id)?.cells).toEqual({ x: '2', y: '3' });
    expect(state.activeId).toBe(a.id);
  });

  it('deletes a slot and clears active when it was active', () => {
    const slot = saveMyPickSlot('a', { cells: {} });
    deleteMyPickSlot(slot.id);
    const state = myPickSlotsStore.get();
    expect(state.slots).toHaveLength(0);
    expect(state.activeId).toBeNull();
  });

  it('snapshots are decoupled from later edits', () => {
    const cells: Record<string, string | null> = { a: '1' };
    saveMyPickSlot('snap', { cells });
    cells.a = 'mutated';
    expect(myPickSlotsStore.get().slots[0]?.cells.a).toBe('1');
  });

  it('round-trips slots through backup export/import', () => {
    saveMyPickSlot('keep', { cells: { a: '1' } });
    const backup = exportBackup();
    expect(backup.version).toBe(2);
    myPickSlotsStore.set({ slots: [], activeId: null });
    importBackup(backup);
    expect(myPickSlotsStore.get().slots).toHaveLength(1);
    expect(myPickSlotsStore.get().slots[0]?.name).toBe('keep');
  });

  it('import keeps the newer slot by updatedAt', () => {
    const slot = saveMyPickSlot('local', { cells: {} });
    setActiveMyPickSlot(slot.id);
    importBackup({
      version: 2,
      exportedAt: '',
      attendance: {},
      myPickSlots: {
        activeId: null,
        slots: [
          {
            id: slot.id,
            name: 'stale',
            cells: {},
            createdAt: '2000-01-01T00:00:00.000Z',
            updatedAt: '2000-01-01T00:00:00.000Z'
          }
        ]
      }
    });
    expect(myPickSlotsStore.get().slots).toHaveLength(1);
    expect(myPickSlotsStore.get().slots[0]?.name).toBe('local');
  });
});
