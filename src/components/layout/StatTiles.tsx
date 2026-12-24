import type { ReactNode } from 'react';
import { Grid, Stack } from 'styled-system/jsx';
import { Link } from '~/components/ui/link';
import { Text } from '~/components/ui/text';

export interface Stat {
  key: string;
  label: string;
  value: ReactNode;
}

function StatTile({ label, value, linked }: Omit<Stat, 'key'> & { linked: boolean }) {
  return (
    <Stack
      gap="0.5"
      alignItems="center"
      borderColor="accent.a5"
      borderRadius="l3"
      borderWidth="1px"
      w="full"
      h="full"
      p={{ base: '3', md: '4' }}
      textAlign="center"
      bgColor="accent.a2"
      transition="colors"
      _hover={linked ? { borderColor: 'accent.8' } : undefined}
    >
      <Text
        textStyle="display"
        color="accent.default"
        fontSize="3xl"
        fontWeight="bold"
        lineHeight="1.2"
      >
        {value}
      </Text>
      <Text color="fg.muted" fontSize="xs">
        {label}
      </Text>
    </Stack>
  );
}

export function StatTiles({ stats, href }: { stats: Stat[]; href?: string }) {
  return (
    <Grid gap="2" gridTemplateColumns={{ base: 'repeat(6, 1fr)', md: 'repeat(5, 1fr)' }}>
      {stats.map(({ key, label, value }, index) => (
        <Stack
          key={key}
          gridColumn={index < 3 ? { base: 'span 2', md: 'auto' } : { base: 'span 3', md: 'auto' }}
        >
          {href ? (
            <Link href={href} display="block" h="full" _hover={{ textDecoration: 'none' }}>
              <StatTile label={label} value={value} linked />
            </Link>
          ) : (
            <StatTile label={label} value={value} linked={false} />
          )}
        </Stack>
      ))}
    </Grid>
  );
}
