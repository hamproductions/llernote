import { useTranslation } from 'react-i18next';
import { FaArrowUpRightFromSquare, FaLocationDot } from 'react-icons/fa6';
import { HStack, Stack, Wrap } from 'styled-system/jsx';
import { SeriesBadge } from '~/components/events/SeriesBadge';
import { CardButton } from '~/components/layout/CardButton';
import { Badge } from '~/components/ui/badge';
import { Card } from '~/components/ui/card';
import { Link } from '~/components/ui/link';
import { Text } from '~/components/ui/text';
import type { VenueSummary } from '~/types';

export function VenueCard({ venue, onClick }: { venue: VenueSummary; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Card.Root position="relative" transition="colors" _hover={{ borderColor: 'accent.8' }}>
      <Card.Body gap="3" p="4">
        <HStack gap="3" justifyContent="space-between" alignItems="flex-start">
          <Stack gap="1" minW="0">
            <Text fontWeight="bold" lineHeight="1.35">
              <CardButton type="button" onClick={onClick}>
                {venue.name}
              </CardButton>
            </Text>
            {venue.location && (
              <HStack gap="1.5" color="fg.muted" fontSize="sm">
                <FaLocationDot />
                <Text>{venue.location}</Text>
              </HStack>
            )}
            {venue.address && (
              <Text color="fg.muted" fontSize="xs">
                {venue.address}
              </Text>
            )}
          </Stack>
          {venue.website && (
            <Link
              href={venue.website}
              target="_blank"
              rel="noreferrer"
              aria-label={t('venues.website')}
              title={t('venues.website')}
              zIndex="1"
              position="relative"
              p="1"
              color="accent.default"
            >
              <FaArrowUpRightFromSquare />
            </Link>
          )}
        </HStack>

        <HStack gap="2" flexWrap="wrap">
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
        </HStack>

        <Wrap gap="1.5">
          {venue.seriesIds.map((seriesId) => (
            <SeriesBadge key={seriesId} seriesId={seriesId} />
          ))}
        </Wrap>
      </Card.Body>
    </Card.Root>
  );
}
