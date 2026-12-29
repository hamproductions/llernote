import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSorter } from './useSorter';
import { useSortTimer } from './useSortTimer';
import { useLocalStorage } from './useLocalStorage';
import { useAttendance } from './useAttendance';
import { usePerformances } from './useData';
import { useAllSetlists } from './useSetlists';
import { useAbbreviations } from './useAbbreviations';
import { sortedPerformances } from '~/data/core';
import { useToaster } from '~/context/ToasterContext';
import { getCurrentItem } from '~/utils/sort';
import { buildSongPerformanceOrdinals } from '~/utils/setlist-insights';
import { isFutureEvent } from '~/utils/event-filter';
import { getAliasScore, type EventAliases } from '~/utils/abbreviations';
import {
  LIVE_SORT_PREFIX,
  buildSortCandidates,
  findCandidate,
  type SortCandidate,
  type SortUnit
} from '~/utils/live-sort';
import type { Performance } from '~/types';

export interface LiveSortFilters {
  attendedOnly: boolean;
  seriesIds: string[];
  categories: string[];
  yearFrom?: number;
  yearTo?: number;
  search: string;
}

export const EMPTY_LIVE_SORT_FILTERS: LiveSortFilters = {
  attendedOnly: true,
  seriesIds: [],
  categories: [],
  search: ''
};

/**
 * Someone else's festival that a LoveLive act guested at — not a LoveLive live, so it
 * does not belong in a ranking of them.
 *
 * Deliberately not `外部イベント内のライブ`, which despite the similar name covers real
 * standalone lives that happened to sit inside a larger event (Aqours World LoveLive!
 * in LA, for one).
 */
const EXCLUDED_TOUR_TYPE = '外部のフェス';

const matchesFilters = (
  performance: Performance,
  filters: LiveSortFilters,
  attendedIds: Set<string>,
  aliasesOf: EventAliases
) => {
  if (performance.tourType === EXCLUDED_TOUR_TYPE) return false;
  // A live you have not seen yet cannot be ranked, and imported attendance covers
  // tickets for future shows, so those would otherwise land in the default pool.
  // Filtered per-performance, so a tour in progress keeps only the legs already played.
  if (isFutureEvent(performance)) return false;
  if (filters.attendedOnly && !attendedIds.has(performance.id)) return false;
  if (
    filters.seriesIds.length > 0 &&
    !performance.seriesIds.some((id) => filters.seriesIds.includes(id))
  )
    return false;
  if (filters.categories.length > 0 && !filters.categories.includes(performance.category))
    return false;
  const year = Number(performance.date.slice(0, 4));
  if (filters.yearFrom !== undefined && year < filters.yearFrom) return false;
  if (filters.yearTo !== undefined && year > filters.yearTo) return false;
  if (filters.search.trim()) {
    const needle = filters.search.trim().toLowerCase();
    const haystack = [performance.tourName, performance.performanceName, performance.venue]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(needle) && !getAliasScore(aliasesOf(performance.eventId), needle))
      return false;
  }
  return true;
};

export const useLiveSortData = (filters: LiveSortFilters, unit: SortUnit) => {
  const { t } = useTranslation();
  const { toast } = useToaster();
  const performances = usePerformances();
  const allSetlists = useAllSetlists();
  const { eventAliases } = useAbbreviations();
  const { map: attendanceMap } = useAttendance();

  const attendedIds = useMemo(
    () =>
      new Set(
        Object.values(attendanceMap)
          .filter((record) => record && !record.deleted && record.status === 'attended')
          .map((record) => record.performanceId)
      ),
    [attendanceMap]
  );

  const prefix = LIVE_SORT_PREFIX[unit];

  // Retired candidates sit out every ranking until restored, the way a suspended Anki card
  // sits out reviews. Kept per unit: a tour and one of its shows are different candidates.
  const [storedRetired, setRetired] = useLocalStorage<string[]>(`${prefix}-retired`, []);
  const catalogCandidates = useMemo(() => buildSortCandidates(sortedPerformances, unit), [unit]);

  const candidateById = useMemo(
    () => new Map(catalogCandidates.map((candidate) => [candidate.id, candidate])),
    [catalogCandidates]
  );

  const retiredIds = useMemo(
    () => new Set((storedRetired ?? []).map((id) => findCandidate(candidateById, id)?.id ?? id)),
    [storedRetired, candidateById]
  );

  const candidates = useMemo(
    () =>
      buildSortCandidates(
        performances.filter((performance) =>
          matchesFilters(performance, filters, attendedIds, eventAliases)
        ),
        unit,
        sortedPerformances
      ).filter((candidate) => !retiredIds.has(candidate.id)),
    [performances, filters, attendedIds, unit, retiredIds, eventAliases]
  );

  const candidateIds = useMemo(() => candidates.map((candidate) => candidate.id), [candidates]);

  // "Performed before" is a property of the live, not of the viewer, so it counts every
  // performance — including the TV and online ones that `inPersonOnly` hides.
  const songOrdinals = useMemo(
    () => buildSongPerformanceOrdinals(sortedPerformances, allSetlists),
    [allSetlists]
  );

  const sorter = useSorter<string>(candidateIds, prefix);
  const timer = useSortTimer(prefix);

  const { state, isEnded, left, right, tie, undo, remove, init, clear } = sorter;
  const { startTimer, clearTimer, recordTick, removeLastTick, markEnded } = timer;

  const currentPair = useMemo(() => {
    if (!state || isEnded) return undefined;
    const current = getCurrentItem(state);
    const leftId = current?.left?.[0];
    const rightId = current?.right?.[0];
    if (!leftId || !rightId) return undefined;
    const leftCandidate = findCandidate(candidateById, leftId);
    const rightCandidate = findCandidate(candidateById, rightId);
    if (!leftCandidate || !rightCandidate) return undefined;
    return { left: leftCandidate, right: rightCandidate };
  }, [state, isEnded, candidateById]);

  const pickLeft = useCallback(() => {
    recordTick();
    left();
  }, [recordTick, left]);

  const pickRight = useCallback(() => {
    recordTick();
    right();
  }, [recordTick, right]);

  const pickTie = useCallback(() => {
    recordTick();
    tie();
    toast({ title: t('sort.tie_toast'), duration: 1500 });
  }, [recordTick, tie, toast, t]);

  const pickUndo = useCallback(() => {
    const restored = undo();
    if (restored.length > 0) {
      // Undid a retirement, not a comparison: bring it back for future rankings too, and
      // leave the timing alone since no comparison tick was recorded for it.
      const nameNow = (id: string) => findCandidate(candidateById, id)?.id ?? id;
      const back = new Set(restored.map(nameNow));
      setRetired((prev) => (prev ?? []).filter((id) => !back.has(nameNow(id))));
    } else {
      removeLastTick();
    }
  }, [removeLastTick, undo, setRetired, candidateById]);

  const retire = useCallback(
    (candidate: SortCandidate) => {
      setRetired((prev) => [...new Set([...(prev ?? []), candidate.id])]);
      remove((id) => findCandidate(candidateById, id)?.id === candidate.id);
      toast({ title: t('sort.retired_toast', { title: candidate.title }), duration: 2500 });
    },
    [setRetired, remove, candidateById, toast, t]
  );

  const restore = useCallback(
    (id: string) =>
      setRetired((prev) =>
        (prev ?? []).filter(
          (retiredId) => (findCandidate(candidateById, retiredId)?.id ?? retiredId) !== id
        )
      ),
    [setRetired, candidateById]
  );

  const restoreAll = useCallback(() => setRetired([]), [setRetired]);

  /** Retired candidates still in the catalogue, newest retirement first. */
  const retired = useMemo(
    () =>
      [...retiredIds]
        .reverse()
        .map((id) => findCandidate(candidateById, id))
        .filter((candidate): candidate is SortCandidate => candidate !== undefined),
    [retiredIds, candidateById]
  );

  const start = useCallback(() => {
    startTimer();
    init();
  }, [startTimer, init]);

  const reset = useCallback(() => {
    clearTimer();
    clear();
  }, [clearTimer, clear]);

  useEffect(() => {
    if (isEnded) markEnded();
  }, [isEnded, markEnded]);

  useEffect(() => {
    if (!currentPair) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      // Don't hijack arrows while a dialog (e.g. the song detail modal) is focused,
      // or while the user is typing in the filter bar.
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [role="dialog"]')) return;
      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          pickLeft();
          break;
        case 'ArrowRight':
          event.preventDefault();
          pickRight();
          break;
        case 'ArrowDown':
          event.preventDefault();
          pickTie();
          break;
        case 'ArrowUp':
          event.preventDefault();
          pickUndo();
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPair, pickLeft, pickRight, pickTie, pickUndo]);

  /** Rank buckets, tie sentinels removed, resolved back to candidates. */
  const ranking = useMemo((): SortCandidate[][] => {
    if (!state || !isEnded) return [];
    return state.arr
      .filter((bucket) => bucket.length > 0)
      .map((bucket) =>
        bucket
          .map((id) => findCandidate(candidateById, id))
          .filter((candidate): candidate is SortCandidate => candidate !== undefined)
      )
      .filter((bucket) => bucket.length > 0);
  }, [state, isEnded, candidateById]);

  return {
    ...sorter,
    attendedCount: attendedIds.size,
    candidates,
    candidateById,
    songOrdinals,
    currentPair,
    ranking,
    timer,
    pickLeft,
    pickRight,
    pickTie,
    pickUndo,
    retire,
    retired,
    restore,
    restoreAll,
    start,
    reset
  };
};
