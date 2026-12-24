import type { ComponentProps, ReactNode } from 'react';
import { Stack, Wrap } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Text } from '~/components/ui/text';
import { useColorModeContext } from '~/context/ColorModeContext';
import { useSeries } from '~/hooks/useData';
import { onSeriesColor, seriesTextColor } from '~/utils/series-contrast';
import { getSeriesShortName } from '~/utils/series-short';

export function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack role="group" aria-label={label} gap="1">
      <Text aria-hidden="true" color="fg.muted" fontSize="2xs" fontWeight="bold">
        {label}
      </Text>
      <Wrap gap={{ base: '1.5', md: '1' }}>{children}</Wrap>
    </Stack>
  );
}

export function FilterChip({
  active,
  ...props
}: { active: boolean } & Omit<ComponentProps<typeof Button>, 'size' | 'variant'>) {
  return (
    <Button
      size="xs"
      variant={active ? 'solid' : 'outline'}
      aria-pressed={active}
      borderRadius="full"
      h={{ base: '9', md: '8' }}
      {...props}
    />
  );
}

export function SeriesFilterChips({
  selectedIds,
  onToggle
}: {
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  const { colorMode } = useColorModeContext();
  return useSeries().map((s) => {
    const active = selectedIds.includes(s.id);
    return (
      <FilterChip
        key={s.id}
        active={active}
        style={
          active
            ? { backgroundColor: s.color, color: onSeriesColor(s.color), borderColor: s.color }
            : { color: seriesTextColor(s.color, colorMode) }
        }
        title={s.name}
        onClick={() => onToggle(s.id)}
      >
        {getSeriesShortName(s.id, s.name)}
      </FilterChip>
    );
  });
}
