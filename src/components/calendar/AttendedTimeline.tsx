import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FaStar } from 'react-icons/fa6';
import { Box, HStack, Stack } from 'styled-system/jsx';
import { SeriesBadge } from '~/components/events/SeriesBadge';
import { VenueText } from '~/components/events/VenueText';
import { CardButton } from '~/components/layout/CardButton';
import { EmptyState } from '~/components/layout/EmptyState';
import { Button } from '~/components/ui/button';
import { Text } from '~/components/ui/text';
import { useAttendance } from '~/hooks/useAttendance';
import { usePerformances } from '~/hooks/useData';
import { isWatched } from '~/utils/attendance/witness';
import { toAppUrl } from '~/utils/url';
import { legLabel } from '~/utils/performance-label';
import { NoSeriesMatch } from './NoSeriesMatch';
import { matchesSeriesFilter, type CalendarViewProps } from './series-filter';
import type { Performance } from '~/types';

export function AttendedTimeline({ onSelect, onClearFilter, seriesFilter }: CalendarViewProps) {
  const { t } = useTranslation();
  const performances = usePerformances();
  const { records, map } = useAttendance();

  const attended = useMemo(() => {
    const ids = new Set(records.filter((r) => r.status === 'attended').map((r) => r.performanceId));
    return performances.filter((p) => ids.has(p.id) && matchesSeriesFilter(p, seriesFilter));
  }, [performances, records, seriesFilter]);

  if (attended.length === 0) {
    if (seriesFilter && records.length > 0) return <NoSeriesMatch onClear={onClearFilter} />;
    return (
      <EmptyState
        action={
          <Button asChild variant="outline">
            <a href={toAppUrl('/events')}>{t('home.browse_events')}</a>
          </Button>
        }
      >
        {t('timeline.empty')}
      </EmptyState>
    );
  }

  const byYear = new Map<string, Performance[]>();
  for (const p of attended) {
    const year = p.date.slice(0, 4);
    byYear.set(year, [...(byYear.get(year) ?? []), p]);
  }

  return (
    <Stack gap="6" w="full" maxW="3xl" mx="auto">
      {[...byYear.entries()].map(([year, events]) => (
        <Stack key={year} gap="0">
          <Text textStyle="display" color="accent.default" fontSize="2xl">
            {year}
          </Text>
          <Stack gap="0" borderColor="accent.a6" borderLeftWidth="2px" ml="2" pl="0">
            {events.map((p) => {
              const record = map[p.id];
              const label = legLabel(p);
              return (
                <HStack
                  key={p.id}
                  position="relative"
                  gap="3"
                  alignItems="flex-start"
                  py="2.5"
                  pl="5"
                  transition="colors"
                  _hover={{ bgColor: 'bg.subtle' }}
                >
                  <Box
                    position="absolute"
                    top="4"
                    left="-5px"
                    borderRadius="full"
                    w="2"
                    h="2"
                    bgColor={isWatched(record, p) ? 'blue.9' : 'accent.default'}
                  />
                  <Text
                    flexShrink={0}
                    minW="16"
                    color="fg.muted"
                    fontSize="sm"
                    fontVariantNumeric="tabular-nums"
                  >
                    {p.date.slice(5).replace('-', '/')}
                  </Text>
                  <Stack flex="1" gap="0.5" minW="0">
                    <Text fontSize="sm" fontWeight="medium">
                      <CardButton type="button" onClick={() => onSelect(p)}>
                        {p.tourName}
                        {label ? ` ${label}` : ''}
                      </CardButton>
                    </Text>
                    <HStack gap="2" alignItems="center" flexWrap="wrap">
                      {p.seriesIds.slice(0, 2).map((id) => (
                        <SeriesBadge key={id} seriesId={id} />
                      ))}
                      <Text color="fg.muted" fontSize="xs" lineClamp={1}>
                        <VenueText performance={p} compact />
                      </Text>
                      {record?.rating && (
                        <HStack gap="0.5" color="accent.default">
                          {Array.from({ length: record.rating }, (_, i) => (
                            <FaStar key={i} size={10} />
                          ))}
                        </HStack>
                      )}
                    </HStack>
                    {record?.memo && (
                      <Text color="fg.muted" fontSize="xs" lineClamp={1} fontStyle="italic">
                        {record.memo}
                      </Text>
                    )}
                  </Stack>
                </HStack>
              );
            })}
          </Stack>
        </Stack>
      ))}
    </Stack>
  );
}
