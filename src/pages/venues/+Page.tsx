import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ColumnDef, SortingState } from '@tanstack/react-table';
import { Grid, HStack, Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { DataTable } from '~/components/ui/data-table';
import { Text } from '~/components/ui/text';
import { NativeSelect } from '~/components/events/NativeSelect';
import { CollectionProgress } from '~/components/layout/CollectionProgress';
import { EmptyState } from '~/components/layout/EmptyState';
import { ListHeader } from '~/components/layout/ListHeader';
import { ListPagination } from '~/components/layout/ListPagination';
import { Metadata } from '~/components/layout/Metadata';
import { VenueCard } from '~/components/venues/VenueCard';
import {
  EMPTY_VENUE_FILTERS,
  VenueFiltersBar,
  type VenueFilters
} from '~/components/venues/VenueFiltersBar';
import { useVenueById } from '~/hooks/useData';
import { useAppSettings } from '~/hooks/useAppSettings';
import { performanceById, sortedPerformances } from '~/data/core';
import { useAttendance } from '~/hooks/useAttendance';
import { buildVenueSummaries, venueKey } from '~/utils/venues';
import { partitionAttendance, scopeMatches } from '~/utils/attendance/witness';
import { foldKana } from '~/utils/event-filter';
import { useColumnCount } from '~/hooks/useColumnCount';
import { useLocalStorage } from '~/hooks/useLocalStorage';
import { useDetail } from '~/components/detail/DetailStack';
import type { VenueSummary } from '~/types';

const PAGE_SIZE = 48;
type SortKey = 'performances' | 'attended' | 'name' | 'first' | 'latest';

const regionOf = (venue: VenueSummary) => venue.region ?? venue.locality;

export default function Page() {
  const { t } = useTranslation();
  const venueById = useVenueById();
  const { records } = useAttendance();
  const { scope } = useAppSettings();
  const [filters, setFilters] = useState<VenueFilters>(EMPTY_VENUE_FILTERS);
  const [sort, setSort] = useState<SortKey>('performances');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [scope]);
  const [selectedVenueId, setSelectedVenueId] = useState<string>();
  const { openVenue } = useDetail();
  const [tableSorting, setTableSorting] = useState<SortingState>([
    { id: 'performances', desc: true }
  ]);
  const columns = useColumnCount();
  const [view, setView] = useLocalStorage<'cards' | 'table'>('llernote-venues-view', 'cards');
  const effectiveView = columns === 1 ? 'cards' : view;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q) setFilters((prev) => ({ ...prev, search: q }));
    const venueParam = params.get('venue') ?? undefined;
    setSelectedVenueId(venueParam);
    if (venueParam) openVenue(venueParam);
  }, []);

  const { witnessed, watched } = useMemo(
    () => partitionAttendance(records, performanceById),
    [records]
  );

  const scopedPerformances = useMemo(
    () => sortedPerformances.filter((performance) => scopeMatches(scope, performance.category)),
    [scope]
  );

  const venues = useMemo(
    () => buildVenueSummaries(scopedPerformances, venueById, witnessed, watched),
    [scopedPerformances, venueById, witnessed, watched]
  );

  const visitedIds = useMemo(
    () => new Set(sortedPerformances.filter(({ id }) => witnessed.has(id)).map(venueKey)),
    [witnessed]
  );

  const filtered = useMemo(() => {
    const { seriesIds, regions, visit } = filters;
    const q = foldKana(filters.search.trim());
    const list = venues.filter((venue) => {
      if (selectedVenueId && venue.id !== selectedVenueId) return false;
      if (seriesIds.length > 0 && !seriesIds.some((id) => venue.seriesIds.includes(id))) {
        return false;
      }
      if (regions.length > 0 && !regions.includes(regionOf(venue) ?? '')) return false;
      if (visit && (visit === 'visited') !== visitedIds.has(venue.id)) return false;
      if (!q) return true;
      const haystack = foldKana(
        [venue.name, venue.location, venue.address, venue.locality, venue.region, venue.country]
          .filter(Boolean)
          .join(' ')
      );
      return haystack.includes(q);
    });
    if (sort === 'attended') {
      list.sort(
        (a, b) => b.attendedCount - a.attendedCount || b.performanceCount - a.performanceCount
      );
    } else if (sort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    } else if (sort === 'first') {
      list.sort((a, b) => a.firstDate.localeCompare(b.firstDate));
    } else if (sort === 'latest') {
      list.sort((a, b) => b.lastDate.localeCompare(a.lastDate));
    } else {
      list.sort(
        (a, b) => b.performanceCount - a.performanceCount || a.name.localeCompare(b.name, 'ja')
      );
    }
    return list;
  }, [venues, visitedIds, filters, selectedVenueId, sort]);

  const regions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const venue of venues) {
      const region = regionOf(venue);
      if (region) counts.set(region, (counts.get(region) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count || a.region.localeCompare(b.region, 'ja'));
  }, [venues]);

  const tableColumns = useMemo<ColumnDef<VenueSummary, unknown>[]>(
    () => [
      {
        id: 'name',
        accessorKey: 'name',
        header: t('venues.col_venue'),
        sortingFn: (a, b) => a.original.name.localeCompare(b.original.name, 'ja'),
        cell: ({ row }) => (
          <Stack gap="0.5" minW="0">
            <Text fontSize="sm" fontWeight="medium" lineClamp={1}>
              {row.original.name}
            </Text>
            {row.original.address && (
              <Text color="fg.muted" fontSize="2xs" lineClamp={1}>
                {row.original.address}
              </Text>
            )}
          </Stack>
        )
      },
      {
        id: 'region',
        accessorFn: (venue) => venue.location ?? venue.locality,
        header: t('venues.col_region'),
        sortUndefined: 'last',
        cell: ({ getValue }) => (
          <Text color="fg.muted" fontSize="sm" whiteSpace="nowrap">
            {(getValue() as string | undefined) ?? '—'}
          </Text>
        ),
        meta: { width: '40' }
      },
      {
        id: 'performances',
        accessorKey: 'performanceCount',
        header: t('venues.col_performances'),
        sortDescFirst: true,
        cell: ({ row }) => (
          <Text fontSize="sm" fontVariantNumeric="tabular-nums">
            {row.original.performanceCount}
          </Text>
        ),
        meta: { textAlign: 'right', width: '24' }
      },
      {
        id: 'attended',
        accessorKey: 'attendedCount',
        header: t('venues.col_attended'),
        sortDescFirst: true,
        cell: ({ row }) => (
          <HStack gap="1.5" justifyContent="flex-end" fontVariantNumeric="tabular-nums">
            <Text
              title={t('common.scope_inperson')}
              color={row.original.witnessedCount > 0 ? 'accent.default' : 'fg.subtle'}
              fontSize="sm"
              fontWeight={row.original.witnessedCount > 0 ? 'semibold' : undefined}
            >
              {row.original.witnessedCount}
            </Text>
            <Text color="fg.subtle" fontSize="xs">
              ·
            </Text>
            <Text
              title={t('common.scope_remote')}
              color={row.original.watchedCount > 0 ? 'blue.9' : 'fg.subtle'}
              fontSize="sm"
            >
              {row.original.watchedCount}
            </Text>
          </HStack>
        ),
        meta: { textAlign: 'right', width: '24' }
      }
    ],
    [t]
  );

  const visitedCount = venues.filter((venue) => visitedIds.has(venue.id)).length;
  const percent = venues.length ? Math.round((visitedCount / venues.length) * 100) : 0;
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const updateFilters = (next: VenueFilters) => {
    setFilters(next);
    setPage(1);
  };

  const showAll = () => {
    setSelectedVenueId(undefined);
    updateFilters(EMPTY_VENUE_FILTERS);
  };

  return (
    <>
      <Metadata title={`${t('venues.title')} - LLerNote`} helmet />
      <Stack gap="4">
        <ListHeader
          title={t('venues.title')}
          count={t('venues.results_count', { count: filtered.length })}
          view={effectiveView ?? 'cards'}
          onViewChange={setView}
        >
          {effectiveView !== 'table' && (
            <NativeSelect
              aria-label={t('venues.sort')}
              value={sort}
              options={[
                { value: 'performances', label: t('venues.sort_performances') },
                { value: 'attended', label: t('venues.sort_attended') },
                { value: 'latest', label: t('venues.sort_latest') },
                { value: 'first', label: t('venues.sort_first') },
                { value: 'name', label: t('venues.sort_name') }
              ]}
              onChange={(value) => {
                setSort(value as SortKey);
                setPage(1);
              }}
            />
          )}
          {selectedVenueId && (
            <Button variant="outline" size="sm" onClick={showAll}>
              {t('venues.show_all')}
            </Button>
          )}
        </ListHeader>

        <CollectionProgress
          percent={percent}
          label={t('venues.progress', { visited: visitedCount, total: venues.length, percent })}
        />

        <VenueFiltersBar filters={filters} regions={regions} onChange={updateFilters} />

        {filtered.length === 0 ? (
          <EmptyState
            action={
              <Button variant="outline" onClick={showAll}>
                {t('common.clear_filters')}
              </Button>
            }
          >
            {t('venues.no_results')}
          </EmptyState>
        ) : effectiveView === 'table' ? (
          <DataTable
            data={filtered}
            sorting={tableSorting}
            onSortingChange={(next) => {
              setTableSorting(next);
              setPage(1);
            }}
            pageSize={PAGE_SIZE}
            onRowClick={(venue) => openVenue(venue.id)}
            minW="2xl"
            columns={tableColumns}
            page={page}
          />
        ) : (
          <Grid gap="3" gridTemplateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }}>
            {pageItems.map((venue) => (
              <VenueCard key={venue.id} venue={venue} onClick={() => openVenue(venue.id)} />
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
