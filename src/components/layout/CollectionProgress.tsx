import { Box, HStack } from 'styled-system/jsx';
import { Text } from '~/components/ui/text';

export function CollectionProgress({ percent, label }: { percent: number; label: string }) {
  return (
    <HStack gap="3" alignItems="center">
      <Box
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        flex="1"
        borderRadius="full"
        h="2"
        bgColor="bg.emphasized"
        overflow="hidden"
      >
        <Box
          style={{ width: `${percent}%` }}
          borderRadius="full"
          h="full"
          bgColor="accent.default"
        />
      </Box>
      <Text color="fg.muted" fontSize="sm" fontVariantNumeric="tabular-nums" whiteSpace="nowrap">
        {label}
      </Text>
    </HStack>
  );
}
