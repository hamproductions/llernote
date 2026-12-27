import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Grid, HStack, Stack } from 'styled-system/jsx';
import { AttendanceButtons } from '~/components/events/AttendanceButtons';
import { SeriesBadge } from '~/components/events/SeriesBadge';
import { VenueText } from '~/components/events/VenueText';
import { CardButton } from '~/components/layout/CardButton';
import { EmptyState } from '~/components/layout/EmptyState';
import { Text } from '~/components/ui/text';
import { usePerformances } from '~/hooks/useData';
import { useToday } from '~/hooks/useToday';
import { daysFromToday, isFutureEvent } from '~/utils/event-filter';
import { legLabel } from '~/utils/performance-label';
import { NoSeriesMatch } from './NoSeriesMatch';
import { matchesSeriesFilter, type CalendarViewProps } from './series-filter';

export function UpcomingList({ onSelect, onClearFilter, seriesFilter }: CalendarViewProps) {
  const { t } = useTranslation();
  const performances = usePerformances();
  const today = useToday();

  const upcoming = useMemo(
    () =>
      performances
        .filter((p) => daysFromToday(p.date, today) >= 0)
        .filter((p) => matchesSeriesFilter(p, seriesFilter))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [performances, seriesFilter, today]
  );

  if (upcoming.length === 0) {
    if (seriesFilter) return <NoSeriesMatch onClear={onClearFilter} />;
    return <EmptyState>{t('upcoming.empty')}</EmptyState>;
  }

  return (
    <Grid gap="2" alignItems="start" gridTemplateColumns={{ base: '1fr', lg: 'repeat(2, 1fr)' }}>
      {upcoming.map((p) => {
        const days = daysFromToday(p.date, today);
        const label = legLabel(p);
        return (
          <HStack
            key={p.id}
            position="relative"
            gap="3"
            borderColor="border.subtle"
            borderRadius="l2"
            borderWidth="1px"
            p="3"
            bgColor="bg.default"
            transition="colors"
            _hover={{ borderColor: 'accent.8' }}
          >
            <Stack
              gap="0"
              flexShrink={0}
              justifyContent="center"
              alignItems="center"
              minW={{ base: '16', md: '20' }}
            >
              <Text
                textStyle="display"
                color="red.9"
                fontSize={{ base: '3xl', md: '4xl' }}
                fontWeight="bold"
                fontVariantNumeric="tabular-nums"
                lineHeight="1"
              >
                {days}
              </Text>
              <Text color="red.10" fontSize="2xs" fontWeight="bold">
                {t(days === 0 ? 'upcoming.today_short' : 'upcoming.days')}
              </Text>
            </Stack>
            <Stack flex="1" gap="0.5" minW="0">
              <Text color="fg.muted" fontSize="xs" fontVariantNumeric="tabular-nums">
                {p.date}
                {p.startTime ? ` ${t('events.start')} ${p.startTime}` : ''}
              </Text>
              <Text fontSize="sm" fontWeight="medium">
                <CardButton type="button" onClick={() => onSelect(p)}>
                  {p.tourName}
                  {label ? ` ${label}` : ''}
                </CardButton>
              </Text>
              <HStack gap="1.5">
                {p.seriesIds.slice(0, 2).map((id) => (
                  <SeriesBadge key={id} seriesId={id} />
                ))}
                <Text color="fg.muted" fontSize="xs" lineClamp={1}>
                  <VenueText performance={p} compact />
                </Text>
              </HStack>
            </Stack>
            <Stack zIndex="1" position="relative" gap="1" flexShrink={0} alignItems="flex-end">
              <AttendanceButtons
                performanceId={p.id}
                category={p.category}
                future={isFutureEvent(p, today)}
                iconOnly
              />
            </Stack>
          </HStack>
        );
      })}
    </Grid>
  );
}
