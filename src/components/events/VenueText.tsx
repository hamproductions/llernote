import { join } from 'path-browserify';
import { HStack, Stack } from 'styled-system/jsx';
import { FaLocationDot } from 'react-icons/fa6';
import { Link } from '~/components/ui/link';
import { Text } from '~/components/ui/text';
import { useDetail } from '~/components/detail/DetailStack';
import { useVenueById } from '~/hooks/useData';
import { displayVenueLocation } from '~/utils/venues';
import type { Performance } from '~/types';

const href = (path: string) => join(import.meta.env.BASE_URL, path);

export function VenueText({
  performance,
  compact = false
}: {
  performance: Performance;
  compact?: boolean;
}) {
  const venueById = useVenueById();
  const { openVenue } = useDetail();
  const { venueId } = performance;
  const venue = venueId ? venueById.get(venueId) : undefined;
  const location = displayVenueLocation(venue);
  if (!performance.venue) return null;

  const name = venueId ? (
    <Link
      href={href(`/venues?venue=${encodeURIComponent(venueId)}`)}
      onClick={(event) => {
        event.stopPropagation();
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        openVenue(venueId);
      }}
      zIndex="1"
      position="relative"
      py="3px"
      lineHeight="24px"
    >
      {performance.venue}
    </Link>
  ) : (
    performance.venue
  );

  if (compact || !location) {
    return <>{name}</>;
  }

  return (
    <Stack gap="0.5">
      <Text>{name}</Text>
      <HStack gap="1.5" color="fg.muted" fontSize="xs">
        <FaLocationDot />
        <Text>{location}</Text>
      </HStack>
    </Stack>
  );
}
