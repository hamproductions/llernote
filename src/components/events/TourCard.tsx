import { useTranslation } from 'react-i18next';
import { FaArrowUpRightFromSquare, FaListUl } from 'react-icons/fa6';
import { Box, HStack, Stack, Wrap } from 'styled-system/jsx';
import { Card } from '~/components/ui/card';
import { Text } from '~/components/ui/text';
import { IconButton } from '~/components/ui/icon-button';
import { SeriesBadge } from './SeriesBadge';
import { CategoryBadge } from './CategoryBadge';
import { AttendanceButtons } from './AttendanceButtons';
import { EventThumb } from './EventThumb';
import { VenueText } from './VenueText';
import { CardButton } from '~/components/layout/CardButton';
import { useAttendance } from '~/hooks/useAttendance';
import { useToday } from '~/hooks/useToday';
import { isFutureEvent } from '~/utils/event-filter';
import { isWatched, isWitnessed } from '~/utils/attendance/witness';
import { eventernoteSearchUrl } from '~/utils/share';
import { legLabel } from '~/utils/performance-label';
import type { TourGroup } from '~/utils/tour';
import type { Performance } from '~/types';

function LegRow({
  performance,
  onSelect
}: {
  performance: Performance;
  onSelect: (p: Performance) => void;
}) {
  const { t } = useTranslation();
  const { get } = useAttendance();
  const today = useToday();
  const record = get(performance.id);
  const witnessed = isWitnessed(record, performance);
  const watched = isWatched(record, performance);
  const label = legLabel(performance);

  return (
    <HStack
      gap="2"
      justifyContent="space-between"
      borderLeftWidth="3px"
      borderLeftColor={
        witnessed
          ? 'accent.default'
          : watched
            ? 'blue.9'
            : record?.status === 'interested'
              ? 'amber.9'
              : 'border.subtle'
      }
      py="0.5"
      pl="2.5"
      _hover={{ bgColor: 'bg.subtle' }}
    >
      <Stack position="relative" flex="1" gap="0.5" minW="0">
        <CardButton
          type="button"
          onClick={() => onSelect(performance)}
          display="flex"
          gap="1.5"
          alignItems="flex-start"
        >
          <Text
            flexShrink={0}
            color="fg.muted"
            textDecoration={performance.canceled ? 'line-through' : undefined}
            fontSize="xs"
            fontVariantNumeric="tabular-nums"
          >
            {performance.date.slice(5).replace('-', '/')}
          </Text>
          <Stack gap="0" minW="0">
            {label && (
              <Text fontSize="xs" fontWeight="medium" lineClamp={1}>
                {label}
              </Text>
            )}
            {performance.startTime && (
              <Text flexShrink={0} color="fg.subtle" fontSize="xs">
                {performance.startTime}〜
              </Text>
            )}
          </Stack>
        </CardButton>
        <Text color="fg.muted" fontSize="xs" lineClamp={1}>
          <VenueText performance={performance} compact />
        </Text>
      </Stack>
      <HStack gap="0.5" flexShrink={0} alignSelf="flex-start">
        <AttendanceButtons
          performanceId={performance.id}
          category={performance.category}
          future={isFutureEvent(performance, today)}
          iconOnly
        />
        {performance.hasSetlist && (
          <IconButton
            aria-label={t('events.setlist')}
            title={t('events.setlist')}
            variant="ghost"
            size="xs"
            onClick={() => onSelect(performance)}
          >
            <FaListUl />
          </IconButton>
        )}
      </HStack>
    </HStack>
  );
}

function CardHeader({ tour, onSelect }: { tour: TourGroup; onSelect: () => void }) {
  const { t } = useTranslation();
  const first = tour.legs[0]!;
  const dateRange =
    tour.startDate === tour.endDate ? tour.startDate : `${tour.startDate} 〜 ${tour.endDate}`;

  return (
    <HStack gap="2" alignItems="flex-start">
      <Stack flex="1" gap="1" minW="0">
        <HStack gap="1.5" justifyContent="space-between">
          <Text color="fg.muted" fontSize="xs" fontVariantNumeric="tabular-nums">
            {dateRange}
          </Text>
          <IconButton
            asChild
            aria-label={t('share.eventernote')}
            title={t('share.eventernote')}
            variant="ghost"
            size="xs"
            zIndex="1"
            position="relative"
            color="fg.muted"
          >
            <a href={eventernoteSearchUrl(first)} target="_blank" rel="noreferrer">
              <FaArrowUpRightFromSquare />
            </a>
          </IconButton>
        </HStack>
        <Text fontSize="sm" fontWeight="semibold" lineHeight="tight">
          <CardButton type="button" onClick={onSelect}>
            {tour.tourName}
          </CardButton>
        </Text>
        <Wrap gap="1">
          {tour.seriesIds.map((id) => (
            <SeriesBadge key={id} seriesId={id} />
          ))}
          <CategoryBadge category={first.category} tourType={first.tourType} />
        </Wrap>
      </Stack>
      <EventThumb performance={first} tourOnly={tour.legs.length > 1} />
    </HStack>
  );
}

export function TourCard({
  tour,
  onSelect
}: {
  tour: TourGroup;
  onSelect: (p: Performance) => void;
}) {
  const { get } = useAttendance();
  const today = useToday();
  const single = tour.legs.length === 1;
  const first = tour.legs[0]!;

  if (single) {
    const record = get(first.id);
    const witnessed = isWitnessed(record, first);
    const watched = isWatched(record, first);
    return (
      <Card.Root
        position="relative"
        borderLeftWidth="3px"
        borderLeftColor={
          witnessed
            ? 'accent.default'
            : watched
              ? 'blue.9'
              : record?.status === 'interested'
                ? 'amber.9'
                : 'transparent'
        }
        transition="colors"
        _hover={{ borderColor: 'accent.8' }}
      >
        <Card.Body gap="2" p="3">
          <CardHeader tour={tour} onSelect={() => onSelect(first)} />
          <HStack gap="2" justifyContent="space-between">
            <Text color="fg.muted" fontSize="xs" lineClamp={1}>
              <VenueText performance={first} compact />
              {first.startTime ? `・${first.startTime}〜` : ''}
            </Text>
            <HStack zIndex="1" position="relative" gap="1" flexShrink={0}>
              <AttendanceButtons
                performanceId={first.id}
                category={first.category}
                future={isFutureEvent(first, today)}
              />
            </HStack>
          </HStack>
        </Card.Body>
      </Card.Root>
    );
  }

  return (
    <Card.Root>
      <Card.Body gap="2" p="3">
        <Box position="relative">
          <CardHeader tour={tour} onSelect={() => onSelect(first)} />
        </Box>
        <Stack gap="1">
          {tour.legs.map((leg) => (
            <LegRow key={leg.id} performance={leg} onSelect={onSelect} />
          ))}
        </Stack>
      </Card.Body>
    </Card.Root>
  );
}
