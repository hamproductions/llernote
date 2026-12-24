import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaArrowUpRightFromSquare, FaLocationDot } from 'react-icons/fa6';
import { HStack, Stack, Wrap } from 'styled-system/jsx';
import { Badge } from '~/components/ui/badge';
import { Card } from '~/components/ui/card';
import { Dialog } from '~/components/ui/dialog';
import { Link } from '~/components/ui/link';
import { Text } from '~/components/ui/text';
import { DetailDialog } from '~/components/detail/DetailDialog';
import { SeriesBadge } from '~/components/events/SeriesBadge';
import { ScopeTabs } from '~/components/events/ScopeTabs';
import { useAttendance } from '~/hooks/useAttendance';
import { sortedPerformances } from '~/data/core';
import { isWatched, isWitnessed, scopeMatches, type Scope } from '~/utils/attendance/witness';
import { clickable } from '~/utils/clickable';
import { fullPerformanceLabel } from '~/utils/performance-label';
import { venueKey } from '~/utils/venues';
import type { VenueSummary } from '~/types';

export function VenueDetailDialog({
  venue,
  open,
  onClose,
  onBack,
  onOpenEvent
}: {
  venue: VenueSummary;
  open: boolean;
  onClose: () => void;
  onBack?: () => void;
  onOpenEvent?: (performanceId: string) => void;
}) {
  const { t } = useTranslation();
  const attendance = useAttendance();
  const [scope, setScope] = useState<Scope>('all');

  const venuePerformances = useMemo(
    () =>
      sortedPerformances.filter(
        (performance) =>
          venueKey(performance) === venue.id && scopeMatches(scope, performance.category)
      ),
    [venue.id, scope]
  );

  return (
    <DetailDialog
      open={open}
      onClose={onClose}
      onBack={onBack}
      heading={
        <HStack gap="2" alignItems="center">
          <Dialog.Title>{venue.name}</Dialog.Title>
          {venue.website && (
            <Link
              href={venue.website}
              target="_blank"
              rel="noreferrer"
              aria-label={t('venues.website')}
              title={t('venues.website')}
              flexShrink={0}
              color="accent.default"
            >
              <FaArrowUpRightFromSquare />
            </Link>
          )}
        </HStack>
      }
    >
      <Stack gap="4" p={{ base: '4', md: '6' }}>
        <Stack gap="1.5">
          {(venue.location ?? venue.address) && (
            <HStack gap="1.5" color="fg.muted" fontSize="sm">
              <FaLocationDot />
              <Text>{venue.location ?? venue.address}</Text>
            </HStack>
          )}
          <Wrap gap="2">
            <Badge variant="subtle">
              {t('venues.performance_count', { count: venue.performanceCount })}
            </Badge>
            {venue.witnessedCount > 0 && (
              <Badge variant="solid">
                {t('venues.witnessed_count', { count: venue.witnessedCount })}
              </Badge>
            )}
            {venue.watchedCount > 0 && (
              <Badge variant="solid" colorPalette="blue">
                {t('venues.watched_count', { count: venue.watchedCount })}
              </Badge>
            )}
            <Badge variant="outline">
              {venue.firstDate} - {venue.lastDate}
            </Badge>
          </Wrap>
          <ScopeTabs value={scope} onChange={setScope} size="xs" />
        </Stack>

        <Stack gap="2">
          {venuePerformances.map((performance) => {
            const record = attendance.get(performance.id);
            const label = fullPerformanceLabel(
              performance.concertName,
              performance.performanceName
            );
            return (
              <Card.Root
                key={performance.id}
                {...(onOpenEvent && clickable(() => onOpenEvent(performance.id)))}
                cursor={onOpenEvent ? 'pointer' : undefined}
                _hover={onOpenEvent ? { borderColor: 'accent.8' } : undefined}
              >
                <Card.Body p="3">
                  <HStack gap="3" justifyContent="space-between" alignItems="center">
                    <Stack flex="1" gap="0.5" minW="0">
                      <HStack gap="2" flexWrap="wrap">
                        <Text color="fg.muted" fontSize="xs">
                          {performance.date}
                        </Text>
                        {isWitnessed(record, performance) ? (
                          <Badge size="sm" variant="solid">
                            {t('events.status_attended')}
                          </Badge>
                        ) : isWatched(record, performance) ? (
                          <Badge size="sm" variant="solid" colorPalette="blue">
                            {t('events.status_watched')}
                          </Badge>
                        ) : null}
                      </HStack>
                      <Text fontSize="sm" fontWeight="bold">
                        {performance.tourName}
                        {label ? ` ${label}` : ''}
                      </Text>
                    </Stack>
                    <Wrap hideBelow="md" gap="1.5" flexShrink={0}>
                      {performance.seriesIds.slice(0, 2).map((id) => (
                        <SeriesBadge key={id} seriesId={id} />
                      ))}
                    </Wrap>
                  </HStack>
                </Card.Body>
              </Card.Root>
            );
          })}
        </Stack>
        {venuePerformances.length === 0 && <Text color="fg.muted">{t('common.no_results')}</Text>}
      </Stack>
    </DetailDialog>
  );
}
