import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa6';
import { Box, Grid, HStack, Stack } from 'styled-system/jsx';
import { AttendanceButtons } from '~/components/events/AttendanceButtons';
import { NativeSelect } from '~/components/events/NativeSelect';
import { SeriesBadge } from '~/components/events/SeriesBadge';
import { VenueText } from '~/components/events/VenueText';
import { CardButton } from '~/components/layout/CardButton';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { IconButton } from '~/components/ui/icon-button';
import { Text } from '~/components/ui/text';
import { useAttendance } from '~/hooks/useAttendance';
import { useToday } from '~/hooks/useToday';
import { usePerformances, useSeriesById } from '~/hooks/useData';
import { isWatched, isWitnessed } from '~/utils/attendance/witness';
import { clickable } from '~/utils/clickable';
import { isFutureEvent } from '~/utils/event-filter';
import { getSeriesShortName } from '~/utils/series-short';
import { legLabel } from '~/utils/performance-label';
import { matchesSeriesFilter, type CalendarViewProps } from './series-filter';
import type { Performance } from '~/types';

const pad = (n: number) => String(n).padStart(2, '0');

export function MonthView({ onSelect, seriesFilter }: CalendarViewProps) {
  const { t, i18n } = useTranslation();
  const performances = usePerformances();
  const seriesById = useSeriesById();
  const { get } = useAttendance();
  const today = useToday();
  const [selectedMonth, setSelectedMonth] = useState<string>();
  const [selectedDay, setSelectedDay] = useState<string>();

  const monthPrefix = selectedMonth ?? today.slice(0, 7);
  const year = Number(monthPrefix.slice(0, 4));
  const month = Number(monthPrefix.slice(5)) - 1;
  const monthEvents = useMemo(
    () =>
      performances
        .filter((p) => p.date.startsWith(monthPrefix))
        .filter((p) => matchesSeriesFilter(p, seriesFilter))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [performances, monthPrefix, seriesFilter]
  );
  const eventsByDay = useMemo(() => {
    const map = new Map<string, Performance[]>();
    for (const p of monthEvents) {
      map.set(p.date, [...(map.get(p.date) ?? []), p]);
    }
    return map;
  }, [monthEvents]);

  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${monthPrefix}-${pad(i + 1)}`)
  ];
  const weekdays = [0, 1, 2, 3, 4, 5, 6].map((d) =>
    new Date(2024, 8, 1 + d).toLocaleDateString(i18n.language, { weekday: 'short' })
  );
  const monthLabel = new Date(year, month, 1).toLocaleDateString(i18n.language, {
    year: 'numeric',
    month: 'long'
  });

  const changeMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    goTo(next.getFullYear(), next.getMonth());
  };

  const agendaEvents = selectedDay ? (eventsByDay.get(selectedDay) ?? []) : monthEvents;
  const yearFirst = i18n.language.startsWith('ja');
  const yearOptions = useMemo(() => {
    const years = new Set([String(year), ...performances.map((p) => p.date.slice(0, 4))]);
    return [...years].sort().map((y) => ({ value: y, label: yearFirst ? `${y}年` : y }));
  }, [performances, year, yearFirst]);
  const monthOptions = Array.from({ length: 12 }, (_, index) => ({
    value: String(index),
    label: new Date(2024, index, 1).toLocaleDateString(i18n.language, { month: 'short' })
  }));
  const goTo = (nextYear: number, nextMonth: number) => {
    setSelectedMonth(`${nextYear}-${pad(nextMonth + 1)}`);
    setSelectedDay(undefined);
  };
  const yearSelect = (
    <NativeSelect
      key="year"
      aria-label={t('events.year')}
      value={String(year)}
      options={yearOptions}
      onChange={(value) => goTo(Number(value), month)}
    />
  );
  const monthSelect = (
    <NativeSelect
      key="month"
      aria-label={t('calendar.month')}
      value={String(month)}
      options={monthOptions}
      onChange={(value) => goTo(year, Number(value))}
    />
  );

  return (
    <Grid gap="4" alignItems="start" gridTemplateColumns={{ base: '1fr', lg: '3fr 2fr' }}>
      <Stack gap="2">
        <HStack justifyContent="space-between">
          <IconButton
            aria-label={t('calendar.prev_month')}
            variant="ghost"
            size="sm"
            onClick={() => changeMonth(-1)}
          >
            <FaChevronLeft />
          </IconButton>
          <HStack gap={{ base: '1', md: '2' }}>
            {yearFirst ? [yearSelect, monthSelect] : [monthSelect, yearSelect]}
            <Button
              size="sm"
              variant="outline"
              onClick={() => goTo(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1)}
              px={{ base: '2', md: '3.5' }}
            >
              {t('common.today')}
            </Button>
          </HStack>
          <IconButton
            aria-label={t('calendar.next_month')}
            variant="ghost"
            size="sm"
            onClick={() => changeMonth(1)}
          >
            <FaChevronRight />
          </IconButton>
        </HStack>
        <Grid gap="1" gridTemplateColumns="repeat(7, 1fr)">
          {weekdays.map((d) => (
            <Text key={d} color="fg.muted" fontSize="xs" textAlign="center">
              {d}
            </Text>
          ))}
          {cells.map((day, i) => {
            const events = day ? (eventsByDay.get(day) ?? []) : [];
            const isToday = day === today;
            const isSelected = day === selectedDay;
            return (
              <Box
                key={day ?? `empty-${i}`}
                {...(day && events.length > 0
                  ? {
                      ...clickable(
                        () => setSelectedDay(isSelected ? undefined : day),
                        `${day} ${t('events.results_count', { count: events.length })}`
                      ),
                      'aria-pressed': isSelected
                    }
                  : {})}
                cursor={day && events.length > 0 ? 'pointer' : undefined}
                borderColor={isSelected ? 'accent.default' : isToday ? 'accent.8' : 'border.subtle'}
                borderRadius="l1"
                borderWidth="1px"
                minH={{ base: '12', md: '20' }}
                p="1"
                bgColor={events.length > 0 ? 'bg.default' : 'transparent'}
                opacity={day ? 1 : 0}
                _hover={day && events.length > 0 ? { borderColor: 'accent.8' } : undefined}
              >
                {day && (
                  <Stack gap="0.5">
                    <Text
                      color={isToday ? 'accent.text' : 'fg.muted'}
                      fontSize="xs"
                      fontWeight={isToday ? 'bold' : undefined}
                    >
                      {Number(day.slice(8))}
                    </Text>
                    <HStack gap="1" alignItems="center" flexWrap="wrap">
                      {events.length > 1 && (
                        <Text color="accent.text" fontSize="2xs" fontWeight="bold">
                          {events.length}
                        </Text>
                      )}
                      {events.slice(0, 5).map((p) => (
                        <Box
                          key={p.id}
                          title={p.tourName}
                          style={{
                            backgroundColor:
                              seriesById.get(p.seriesIds[0] ?? '')?.color ?? '#e4007f'
                          }}
                          borderRadius="full"
                          w="2"
                          h="2"
                        />
                      ))}
                      {events.length > 5 && (
                        <Text color="fg.muted" fontSize="2xs" fontWeight="bold">
                          +{events.length - 5}
                        </Text>
                      )}
                    </HStack>
                  </Stack>
                )}
              </Box>
            );
          })}
        </Grid>
        <HStack gap="2.5" mt="1" flexWrap="wrap">
          {[...seriesById.values()].map((series) => (
            <HStack key={series.id} gap="1" alignItems="center">
              <Box style={{ backgroundColor: series.color }} borderRadius="full" w="2" h="2" />
              <Text color="fg.muted" fontSize="2xs">
                {getSeriesShortName(series.id, series.name)}
              </Text>
            </HStack>
          ))}
        </HStack>
      </Stack>

      <Stack gap="2">
        <HStack aria-live="polite" justifyContent="space-between" alignItems="baseline">
          <Text fontWeight="semibold">{selectedDay ?? monthLabel}</Text>
          <HStack gap="2">
            {selectedDay && (
              <Button size="xs" variant="ghost" onClick={() => setSelectedDay(undefined)}>
                {t('common.clear')}
              </Button>
            )}
            <Badge size="sm" variant="outline">
              {t('events.results_count', { count: agendaEvents.length })}
            </Badge>
          </HStack>
        </HStack>
        {agendaEvents.length === 0 && (
          <Text color="fg.muted" fontSize="sm">
            {t('calendar.no_events')}
          </Text>
        )}
        <Stack gap="1" maxH="70vh" overflowY="auto">
          {agendaEvents.map((p) => {
            const record = get(p.id);
            const label = legLabel(p);
            return (
              <HStack
                key={p.id}
                position="relative"
                gap="2"
                borderColor="border.subtle"
                borderRadius="l2"
                borderWidth="1px"
                p="2"
                bgColor={
                  isWitnessed(record, p)
                    ? 'accent.a2'
                    : isWatched(record, p)
                      ? 'blue.a2'
                      : record?.status === 'interested'
                        ? 'amber.a2'
                        : 'bg.default'
                }
                _hover={{ borderColor: 'accent.8' }}
              >
                <Text
                  flexShrink={0}
                  color="fg.muted"
                  fontSize="xs"
                  fontVariantNumeric="tabular-nums"
                >
                  {p.date.slice(5).replace('-', '/')}
                </Text>
                <Stack flex="1" gap="0" minW="0">
                  <Text fontSize="xs" fontWeight="medium">
                    <CardButton type="button" onClick={() => onSelect(p)}>
                      {p.tourName}
                      {label ? ` ${label}` : ''}
                    </CardButton>
                  </Text>
                  <Text color="fg.muted" fontSize="2xs" lineClamp={1}>
                    <VenueText performance={p} compact />
                  </Text>
                </Stack>
                <HStack gap="1" flexShrink={0}>
                  {p.seriesIds.slice(0, 1).map((id) => (
                    <SeriesBadge key={id} seriesId={id} />
                  ))}
                </HStack>
                <HStack zIndex="1" position="relative" gap="1" flexShrink={0}>
                  <AttendanceButtons
                    performanceId={p.id}
                    category={p.category}
                    future={isFutureEvent(p, today)}
                    iconOnly
                  />
                </HStack>
              </HStack>
            );
          })}
        </Stack>
      </Stack>
    </Grid>
  );
}
