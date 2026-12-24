import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Grid, HStack, Stack } from 'styled-system/jsx';
import { Text } from '~/components/ui/text';
import { Button } from '~/components/ui/button';
import { useDetail } from '~/components/detail/DetailStack';
import {
  AttendanceCoverageChart,
  BarList,
  ChartCard,
  MonthEventChart,
  MonthHeatmap,
  SeriesPie
} from '~/components/stats/charts';
import { StatsCard } from '~/components/stats/StatsCard';
import { StatsExportActions } from '~/components/stats/StatsExportActions';
import { NativeSelect } from '~/components/events/NativeSelect';
import { ScopeTabs } from '~/components/events/ScopeTabs';
import { EmptyState } from '~/components/layout/EmptyState';
import { Metadata } from '~/components/layout/Metadata';
import { SectionHeading } from '~/components/layout/SectionHeading';
import { StatTiles } from '~/components/layout/StatTiles';
import { useAppSettings } from '~/hooks/useAppSettings';
import { useAttendance } from '~/hooks/useAttendance';
import { useEventYears, useSeries, useSeriesById } from '~/hooks/useData';
import { useDerivedDataWorker } from '~/hooks/useDerivedDataWorker';
import { getSeriesShortName } from '~/utils/series-short';
import { useAbbreviatedExport } from '~/hooks/useAbbreviations';
import { toAppUrl } from '~/utils/url';

const MULTI_SERIES_FILTER = '__multi_series__';

export default function Page() {
  const { t } = useTranslation();
  const { records } = useAttendance();
  const { openEvent } = useDetail();
  const exportNames = useAbbreviatedExport();
  const series = useSeries();
  const seriesById = useSeriesById();
  const years = useEventYears();
  const cardRef = useRef<HTMLDivElement>(null);
  const [year, setYear] = useState('');
  const [seriesFilter, setSeriesFilter] = useState('');
  const [category, setCategory] = useState('');
  const { scope, setAppSettings } = useAppSettings();
  const multiSeries = seriesFilter === MULTI_SERIES_FILTER;
  const seriesId = multiSeries ? '' : seriesFilter;

  useEffect(() => {
    if (scope === 'inperson' && category) setCategory('');
  }, [scope, category]);

  const derived = useDerivedDataWorker(
    'stats',
    { records, year, seriesId, category, multiSeries, scope },
    [records, year, seriesId, category, multiSeries, scope]
  );
  const stats = derived.result;

  const attendedMonthEvents = useMemo(() => {
    const months = stats?.byMonthEvents ?? [];
    const active = (m: (typeof months)[number]) => m.attended > 0 || m.going > 0;
    const first = months.findIndex(active);
    if (first < 0) return [];
    return months.slice(first, months.findLastIndex(active) + 1);
  }, [stats]);

  const empty = !stats || (stats.attendedCount === 0 && stats.interestedCount === 0);
  const filtering = Boolean(year || seriesFilter || category || scope !== 'all');
  const tiles = (
    [
      ['witnessed', stats?.witnessedCount],
      ['watched', stats?.watchedCount],
      ['songs_witnessed', stats?.songsWitnessed],
      ['venues_visited', stats?.venuesVisited],
      ['total_interested', stats?.interestedCount]
    ] as const
  ).map(([key, value]) => ({ key, label: t(`stats.${key}`), value: value ?? '-' }));

  const clearFilters = () => {
    setYear('');
    setSeriesFilter('');
    setCategory('');
    setAppSettings({ scope: 'all' });
  };

  return (
    <>
      <Metadata title={`${t('stats.title')} - LLerNote`} helmet />
      <Stack gap="5">
        <HStack gap="3" justifyContent="space-between" alignItems="center" flexWrap="wrap">
          <SectionHeading size="2xl">{t('stats.title')}</SectionHeading>
          {!empty && (
            <StatsExportActions
              cardRef={cardRef}
              exportNames={exportNames}
              filters={{ year, seriesId, category, multiSeries }}
            />
          )}
        </HStack>

        <HStack gap="2" flexWrap="wrap">
          <ScopeTabs value={scope} onChange={(s) => setAppSettings({ scope: s })} />
          <NativeSelect
            aria-label={t('events.year')}
            value={year}
            placeholder={`${t('events.year')}: ${t('common.all')}`}
            options={years.map((y) => ({ value: y, label: y }))}
            onChange={setYear}
          />
          <NativeSelect
            aria-label={t('events.series')}
            value={seriesFilter}
            placeholder={`${t('events.series')}: ${t('common.all')}`}
            options={[
              { value: MULTI_SERIES_FILTER, label: t('events.multi_series') },
              ...series.map((s) => ({ value: s.id, label: getSeriesShortName(s.id, s.name) }))
            ]}
            onChange={setSeriesFilter}
          />
          {scope !== 'inperson' && (
            <NativeSelect
              aria-label={t('events.category')}
              value={category}
              placeholder={`${t('events.category')}: ${t('common.all')}`}
              options={[
                { value: 'live', label: t('events.category_live') },
                { value: 'online', label: t('events.category_online') },
                { value: 'tv', label: t('events.category_tv') }
              ]}
              onChange={setCategory}
            />
          )}
        </HStack>

        {derived.loading ? (
          <StatTiles stats={tiles} />
        ) : empty ? (
          <EmptyState
            action={
              filtering && records.length > 0 ? (
                <Button variant="outline" onClick={clearFilters}>
                  {t('common.clear_filters')}
                </Button>
              ) : (
                <Button asChild variant="outline">
                  <a href={toAppUrl('/events')}>{t('home.browse_events')}</a>
                </Button>
              )
            }
          >
            {t(filtering && records.length > 0 ? 'stats.no_match' : 'stats.empty')}
          </EmptyState>
        ) : stats ? (
          <>
            <StatTiles stats={tiles} />

            {(stats.firstEvent || stats.latestEvent) && (
              <Grid gap="2" gridTemplateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }}>
                {(
                  [
                    ['stats.first_event', stats.firstEvent],
                    ['stats.latest_event', stats.latestEvent]
                  ] as const
                )
                  .filter(([, event], index) =>
                    index === 1 ? event && event.id !== stats.firstEvent?.id : event
                  )
                  .map(([labelKey, event]) => (
                    <Button
                      key={labelKey}
                      variant="outline"
                      onClick={() => openEvent(event!.id)}
                      gap="3"
                      justifyContent="flex-start"
                      h="auto"
                      py="2"
                      px="3"
                      textAlign="left"
                      whiteSpace="normal"
                    >
                      <Stack gap="0.5" flexShrink={0}>
                        <Text color="fg.muted" fontSize="xs" fontWeight="medium">
                          {t(labelKey)}
                        </Text>
                        <Text fontSize="sm" fontVariantNumeric="tabular-nums">
                          {event!.date}
                        </Text>
                      </Stack>
                      <Text flex="1" minW="0" color="accent.text" fontSize="sm">
                        {event!.tourName}
                      </Text>
                    </Button>
                  ))}
              </Grid>
            )}

            <Grid
              gap="4"
              alignItems="start"
              gridTemplateColumns={{ base: '1fr', lg: 'repeat(2, 1fr)' }}
            >
              {!year && stats.byYear.length > 1 && (
                <ChartCard title={t('stats.heatmap')} span>
                  <MonthHeatmap byMonth={stats.byMonth} years={stats.byYear.map((y) => y.year)} />
                </ChartCard>
              )}
              {!year && stats.byYear.length > 1 && (
                <ChartCard title={t('stats.by_year')}>
                  <BarList
                    items={stats.byYear.map((y) => ({
                      key: y.year,
                      label: y.year,
                      count: y.count
                    }))}
                    max={Math.max(...stats.byYear.map((y) => y.count))}
                  />
                </ChartCard>
              )}
              {!seriesId && stats.bySeries.length > 1 && (
                <ChartCard title={t('stats.by_series')}>
                  <SeriesPie
                    items={stats.bySeries.map((s) => ({
                      key: s.seriesId,
                      label: getSeriesShortName(
                        s.seriesId,
                        seriesById.get(s.seriesId)?.name ?? s.seriesId
                      ),
                      count: s.count,
                      color: seriesById.get(s.seriesId)?.color
                    }))}
                  />
                  <BarList
                    items={stats.bySeries.map((s) => ({
                      key: s.seriesId,
                      label: getSeriesShortName(
                        s.seriesId,
                        seriesById.get(s.seriesId)?.name ?? s.seriesId
                      ),
                      count: s.count,
                      color: seriesById.get(s.seriesId)?.color
                    }))}
                    max={Math.max(...stats.bySeries.map((s) => s.count))}
                  />
                </ChartCard>
              )}
              {attendedMonthEvents.length > 0 && (
                <ChartCard title={t('stats.events_by_month')} span>
                  <MonthEventChart label={t('stats.events_by_month')} items={attendedMonthEvents} />
                </ChartCard>
              )}
              {stats.attendanceEligibleCount > 0 && (
                <ChartCard title={t('stats.attendance')} span>
                  <AttendanceCoverageChart
                    rate={stats.attendanceRate}
                    eligible={stats.attendanceEligibleCount}
                    attended={stats.attendedCount}
                    items={stats.attendanceBySeries}
                    seriesById={seriesById}
                  />
                </ChartCard>
              )}
              {stats.byVenue.length > 0 && (
                <ChartCard title={t('stats.by_venue')}>
                  <BarList
                    items={stats.byVenue.slice(0, 6).map((v) => ({
                      key: v.venueId ?? v.venue,
                      label: v.venue,
                      count: v.count
                    }))}
                    max={Math.max(...stats.byVenue.map((v) => v.count))}
                  />
                </ChartCard>
              )}
              {stats.byCity.length > 0 && (
                <ChartCard title={t('stats.by_city')}>
                  <BarList
                    items={stats.byCity.slice(0, 6).map((v) => ({
                      key: v.city,
                      label: v.city,
                      count: v.count
                    }))}
                    max={Math.max(...stats.byCity.map((v) => v.count))}
                  />
                </ChartCard>
              )}
              {stats.byCategory.length > 1 && (
                <ChartCard title={t('events.category')}>
                  <BarList
                    items={stats.byCategory.map((c) => ({
                      key: c.category,
                      label: t(`events.category_${c.category}` as 'events.category_live'),
                      count: c.count
                    }))}
                    max={Math.max(...stats.byCategory.map((c) => c.count))}
                  />
                </ChartCard>
              )}
            </Grid>

            <Box aria-hidden="true" position="absolute" top="0" left="-9999px">
              <StatsCard ref={cardRef} stats={stats} short={exportNames.exportShort} />
            </Box>
          </>
        ) : null}
      </Stack>
    </>
  );
}
