import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Masonry from 'react-masonry-css';
import { css } from 'styled-system/css';
import { Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { TourCard } from '~/components/events/TourCard';
import { EventTable } from '~/components/events/EventTable';
import { EventFiltersBar } from '~/components/events/EventFiltersBar';
import { EmptyState } from '~/components/layout/EmptyState';
import { ListHeader } from '~/components/layout/ListHeader';
import { ListPagination } from '~/components/layout/ListPagination';
import { Metadata } from '~/components/layout/Metadata';
import { useDetail } from '~/components/detail/DetailStack';
import { useAppSettings } from '~/hooks/useAppSettings';
import { useAttendance } from '~/hooks/useAttendance';
import { useLocalStorage } from '~/hooks/useLocalStorage';
import { useColumnCount } from '~/hooks/useColumnCount';
import { useDerivedDataWorker } from '~/hooks/useDerivedDataWorker';
import { EMPTY_FILTERS, type EventFilters } from '~/utils/event-filter';

const PAGE_SIZE = 24;

export default function Page() {
  const { t } = useTranslation();
  const { scope } = useAppSettings();
  const { map } = useAttendance();
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setFilters((prev) => ({ ...prev, search: q }));
  }, []);
  const { openEvent } = useDetail();
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [scope]);
  const [view, setView] = useLocalStorage<'cards' | 'table'>('llernote-events-view', 'cards');
  const columns = useColumnCount();
  const derived = useDerivedDataWorker('events', { filters, attendanceMap: map, scope }, [
    filters,
    map,
    scope
  ]);
  const filtered = derived.result?.filtered ?? [];
  const tours = derived.result?.tours ?? [];

  const effectiveView = columns === 1 ? 'cards' : view;
  const totalCount = effectiveView === 'table' ? filtered.length : tours.length;
  const pageTours = tours.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const updateFilters = (next: EventFilters) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <>
      <Metadata title={`${t('events.title')} - LLerNote`} helmet />
      <Stack gap="3">
        <ListHeader
          title={t('events.title')}
          count={t('events.results_count', { count: filtered.length })}
          loading={derived.loading}
          view={effectiveView ?? 'cards'}
          onViewChange={(next) => {
            setView(next);
            setPage(1);
          }}
        />
        <EventFiltersBar filters={filters} onChange={updateFilters} />
        {derived.loading ? (
          <Stack gap="3">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} borderRadius="l2" h="24" />
            ))}
          </Stack>
        ) : totalCount === 0 ? (
          <EmptyState
            action={
              <Button variant="outline" onClick={() => updateFilters(EMPTY_FILTERS)}>
                {t('common.clear_filters')}
              </Button>
            }
          >
            {t('events.no_results')}
          </EmptyState>
        ) : effectiveView === 'table' ? (
          <EventTable
            performances={filtered}
            pageSize={PAGE_SIZE}
            onSelect={(p) => openEvent(p.id)}
            onSort={() => setPage(1)}
            page={page}
          />
        ) : (
          <Masonry
            className={css({ display: 'flex', w: 'auto', ml: '-3' })}
            breakpointCols={columns}
            columnClassName={css({
              flex: '1',
              minW: '0',
              pl: '3',
              bgClip: 'padding-box',
              '& > *': { mb: '3' }
            })}
          >
            {pageTours.map((tour) => (
              <TourCard
                key={`${tour.tourName}|${tour.startDate}`}
                tour={tour}
                onSelect={(p) => openEvent(p.id)}
              />
            ))}
          </Masonry>
        )}
        <ListPagination
          count={totalCount}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          page={page}
        />
      </Stack>
    </>
  );
}
