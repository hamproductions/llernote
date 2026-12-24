import { useEffect, useMemo, useState } from 'react';
import { FaArrowDownLong, FaArrowUpLong } from 'react-icons/fa6';
import { useTranslation } from 'react-i18next';
import type { SortingState } from '@tanstack/react-table';
import { Grid, HStack, Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { IconButton } from '~/components/ui/icon-button';
import { Skeleton } from '~/components/ui/skeleton';
import { NativeSelect } from '~/components/events/NativeSelect';
import { SongCard } from '~/components/songs/SongCard';
import { SongTable } from '~/components/songs/SongTable';
import { SongFiltersBar } from '~/components/songs/SongFiltersBar';
import { CollectionProgress } from '~/components/layout/CollectionProgress';
import { EmptyState } from '~/components/layout/EmptyState';
import { ListHeader } from '~/components/layout/ListHeader';
import { ListPagination } from '~/components/layout/ListPagination';
import { Metadata } from '~/components/layout/Metadata';
import { useAttendance } from '~/hooks/useAttendance';
import { useAppSettings } from '~/hooks/useAppSettings';
import { useSongs } from '~/hooks/useSongData';
import { useDerivedDataWorker } from '~/hooks/useDerivedDataWorker';
import { useColumnCount } from '~/hooks/useColumnCount';
import { useLocalStorage } from '~/hooks/useLocalStorage';
import { useDetail } from '~/components/detail/DetailStack';
import { EMPTY_SONG_FILTERS, type SongFilters } from '~/utils/song-filter';

const PAGE_SIZE = 48;

export default function Page() {
  const { t } = useTranslation();
  const { records } = useAttendance();
  const { scope } = useAppSettings();
  const songs = useSongs();
  const { openSong } = useDetail();
  const [filters, setFilters] = useState<SongFilters>(EMPTY_SONG_FILTERS);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [scope]);
  const columns = useColumnCount();
  const [view, setView] = useLocalStorage<'cards' | 'table'>('llernote-songs-view', 'cards');
  const effectiveView = columns === 1 ? 'cards' : view;
  const [sorting, setSorting] = useState<SortingState>([{ id: 'performed', desc: true }]);
  const sort = sorting[0] ?? { id: 'performed', desc: true };

  const derived = useDerivedDataWorker('songs', { records, filters, scope }, [
    records,
    filters,
    scope
  ]);
  const tally = useMemo(() => derived.result?.tally ?? [], [derived.result]);
  const tallyById = useMemo(() => new Map(tally.map((e) => [e.songId, e])), [tally]);
  const watchedTally = useMemo(() => derived.result?.watchedTally ?? [], [derived.result]);
  const watchedById = useMemo(
    () => new Map(watchedTally.map((e) => [e.songId, e])),
    [watchedTally]
  );
  const allPerformanceTally = useMemo(
    () => derived.result?.allPerformanceTally ?? [],
    [derived.result]
  );
  const allPerformanceTallyById = useMemo(
    () => new Map(allPerformanceTally.map((e) => [e.songId, e])),
    [allPerformanceTally]
  );
  const filtered = derived.result?.filtered ?? [];
  const scopeTotal = derived.result?.scopeTotal ?? songs.length;
  const heardInScope = derived.result?.heardInScope ?? 0;
  const percent = derived.result?.percent ?? 0;

  const heardCount = (id: string) => tallyById.get(id)?.count ?? 0;
  const watchedCount = (id: string) => watchedById.get(id)?.count ?? 0;
  const performedCount = (id: string) => allPerformanceTallyById.get(id)?.count ?? 0;
  const lastPerformed = (id: string) => allPerformanceTallyById.get(id)?.performances[0]?.date;
  const sorted = useMemo(() => {
    const dir = sort.desc ? -1 : 1;
    return [...filtered].sort((a, b) => {
      if (sort.id === 'performed') {
        return (
          ((allPerformanceTallyById.get(a.id)?.count ?? 0) -
            (allPerformanceTallyById.get(b.id)?.count ?? 0)) *
          dir
        );
      }
      if (sort.id === 'last_performed') {
        const aDate = allPerformanceTallyById.get(a.id)?.performances[0]?.date;
        const bDate = allPerformanceTallyById.get(b.id)?.performances[0]?.date;
        if (!aDate || !bDate) return Number(!aDate) - Number(!bDate);
        return aDate.localeCompare(bDate) * dir;
      }
      if (sort.id === 'heard') {
        return ((tallyById.get(a.id)?.count ?? 0) - (tallyById.get(b.id)?.count ?? 0)) * dir;
      }
      if (sort.id === 'release') {
        return (a.releasedOn ?? '').localeCompare(b.releasedOn ?? '') * dir;
      }
      return (a.phoneticName ?? a.name).localeCompare(b.phoneticName ?? b.name, 'ja') * dir;
    });
  }, [filtered, sort.id, sort.desc, tallyById, allPerformanceTallyById]);
  const pageItems = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const updateFilters = (next: SongFilters) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <>
      <Metadata title={`${t('songs.title')} - LLerNote`} helmet />
      <Stack gap="3">
        <ListHeader
          title={t('songs.title')}
          count={t('songs.results_count', { count: filtered.length })}
          loading={derived.loading}
          view={effectiveView ?? 'cards'}
          onViewChange={setView}
        >
          {effectiveView === 'cards' && (
            <HStack gap="1" alignItems="center">
              <NativeSelect
                aria-label={t('songs.sort_by')}
                value={sort.id}
                options={[
                  { value: 'performed', label: t('songs.performed') },
                  { value: 'last_performed', label: t('songs.last_performed') },
                  { value: 'heard', label: t('songs.sort_heard') },
                  { value: 'release', label: t('songs.sort_release') },
                  { value: 'name', label: t('songs.sort_name') }
                ]}
                onChange={(id) => {
                  setSorting([{ id, desc: id !== 'release' && id !== 'name' }]);
                  setPage(1);
                }}
              />
              <IconButton
                aria-label={t(sort.desc ? 'songs.sort_descending' : 'songs.sort_ascending')}
                title={t(sort.desc ? 'songs.sort_descending' : 'songs.sort_ascending')}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSorting([{ id: sort.id, desc: !sort.desc }]);
                  setPage(1);
                }}
              >
                {sort.desc ? <FaArrowDownLong /> : <FaArrowUpLong />}
              </IconButton>
            </HStack>
          )}
        </ListHeader>
        <CollectionProgress
          percent={percent}
          label={t('songs.progress', { heard: heardInScope, total: scopeTotal, percent })}
        />
        <SongFiltersBar filters={filters} onChange={updateFilters} />
        {derived.loading ? (
          <Grid
            gap="2"
            gridTemplateColumns={{
              base: '1fr',
              md: 'repeat(2, 1fr)',
              xl: 'repeat(3, 1fr)',
              '2xl': 'repeat(4, 1fr)'
            }}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} borderRadius="l2" h="18" />
            ))}
          </Grid>
        ) : filtered.length === 0 ? (
          <EmptyState
            action={
              <Button variant="outline" onClick={() => updateFilters(EMPTY_SONG_FILTERS)}>
                {t('common.clear_filters')}
              </Button>
            }
          >
            {t('songs.no_results')}
          </EmptyState>
        ) : effectiveView === 'table' ? (
          <SongTable
            songs={filtered}
            pageSize={PAGE_SIZE}
            heardCount={heardCount}
            watchedCount={watchedCount}
            performedCount={performedCount}
            lastPerformed={lastPerformed}
            onSelect={(s) => openSong(s.id)}
            sorting={sorting}
            onSortingChange={(updater) => {
              setSorting(updater);
              setPage(1);
            }}
            page={page}
          />
        ) : (
          <Grid
            gap="2"
            gridTemplateColumns={{
              base: '1fr',
              md: 'repeat(2, 1fr)',
              xl: 'repeat(3, 1fr)',
              '2xl': 'repeat(4, 1fr)'
            }}
          >
            {pageItems.map((song) => (
              <SongCard
                key={song.id}
                song={song}
                scope={scope}
                heardCount={heardCount(song.id)}
                watchedCount={watchedCount(song.id)}
                performedCount={performedCount(song.id)}
                lastPerformed={sort.id === 'last_performed' ? lastPerformed(song.id) : undefined}
                onClick={() => openSong(song.id)}
              />
            ))}
          </Grid>
        )}
        <ListPagination
          count={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          page={page}
        />
      </Stack>
    </>
  );
}
