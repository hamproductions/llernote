import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa6';
import { Box, Grid, HStack, Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { Heading } from '~/components/ui/heading';
import { Text } from '~/components/ui/text';
import { getSeriesShortName } from '~/utils/series-short';

export function BarList({
  items,
  max
}: {
  items: { key: string; label: string; count: number; color?: string }[];
  max: number;
}) {
  return (
    <Stack gap="2">
      {items.map((item) => (
        <HStack key={item.key} gap="3">
          <Text title={item.label} minW="24" maxW="24" fontSize="sm" lineClamp={1}>
            {item.label}
          </Text>
          <Box flex="1" borderRadius="full" h="2.5" bgColor="bg.subtle" overflow="hidden">
            <Box
              style={{
                width: `${(item.count / max) * 100}%`,
                background: item.color ? item.color : 'linear-gradient(90deg, #e4007f, #ff7a00)'
              }}
              borderRadius="full"
              h="full"
            />
          </Box>
          <Text minW="8" fontSize="sm" fontVariantNumeric="tabular-nums" textAlign="right">
            {item.count}
          </Text>
        </HStack>
      ))}
    </Stack>
  );
}

export function MonthHeatmap({
  byMonth,
  years
}: {
  byMonth: Map<string, number>;
  years: string[];
}) {
  const max = Math.max(1, ...byMonth.values());
  const allYears = years;

  return (
    <Grid gap="1" alignItems="center" gridTemplateColumns="3rem repeat(12, 1fr)">
      <Box />
      {Array.from({ length: 12 }, (_, m) => (
        <Text key={m} color="fg.muted" fontSize="xs" textAlign="center">
          {m + 1}
        </Text>
      ))}
      {allYears.map((year) => [
        <Text key={year} color="fg.muted" fontSize="xs" fontVariantNumeric="tabular-nums">
          {year}
        </Text>,
        ...Array.from({ length: 12 }, (_, m) => {
          const key = `${year}-${String(m + 1).padStart(2, '0')}`;
          const count = byMonth.get(key) ?? 0;
          return (
            <Box
              key={key}
              role={count > 0 ? 'img' : undefined}
              aria-label={count > 0 ? `${key}: ${count}` : undefined}
              title={`${key}: ${count}`}
              style={{
                backgroundColor:
                  count > 0
                    ? `rgba(228, 0, 127, ${0.25 + 0.75 * (count / max)})`
                    : 'rgba(128, 128, 128, 0.12)'
              }}
              borderRadius="xs"
              h="5"
            />
          );
        })
      ])}
    </Grid>
  );
}

export function SeriesPie({
  items
}: {
  items: { key: string; label: string; count: number; color?: string }[];
}) {
  const { t } = useTranslation();
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const slices = items.reduce<
    { key: string; label: string; count: number; color?: string; value: number; offset: number }[]
  >((acc, item) => {
    const value = total > 0 ? (item.count / total) * 100 : 0;
    const offset = acc.length === 0 ? 25 : acc[acc.length - 1]!.offset + acc[acc.length - 1]!.value;
    return [...acc, { ...item, value, offset }];
  }, []);

  return (
    <Grid gap="4" alignItems="center" gridTemplateColumns={{ base: '1fr', md: 'auto 1fr' }}>
      <Box position="relative" w="44" h="44" mx="auto">
        <svg aria-hidden="true" viewBox="0 0 44 44" width="100%" height="100%">
          <circle
            cx="22"
            cy="22"
            r="15.9155"
            fill="none"
            stroke="var(--colors-bg-subtle)"
            strokeWidth="8"
          />
          {slices.map((item) => (
            <circle
              key={item.key}
              cx="22"
              cy="22"
              r="15.9155"
              fill="none"
              stroke={item.color ?? '#e4007f'}
              strokeDasharray={`${item.value} ${100 - item.value}`}
              strokeDashoffset={100 - item.offset}
              strokeWidth="8"
            />
          ))}
        </svg>
        <Stack
          inset="0"
          position="absolute"
          gap="0"
          justifyContent="center"
          alignItems="center"
          pointerEvents="none"
        >
          <Text textStyle="display" color="accent.default" fontSize="2xl" lineHeight="1">
            {total}
          </Text>
          <Text color="fg.muted" fontSize="2xs">
            {t('stats.events_total')}
          </Text>
        </Stack>
      </Box>
      <Stack gap="2">
        {slices.map((item) => (
          <HStack key={item.key} gap="2">
            <Box
              style={{ backgroundColor: item.color ?? '#e4007f' }}
              flexShrink={0}
              borderRadius="full"
              w="2.5"
              h="2.5"
            />
            <Text flex="1" minW="0" fontSize="sm" lineClamp={1}>
              {item.label}
            </Text>
            <Text color="fg.muted" fontSize="sm" fontVariantNumeric="tabular-nums">
              {Math.round(item.value)}%
            </Text>
          </HStack>
        ))}
      </Stack>
    </Grid>
  );
}

export function MonthEventChart({
  label,
  items
}: {
  label: string;
  items: {
    month: string;
    total: number;
    attended: number;
    going: number;
    attendanceRate: number;
  }[];
}) {
  const visible = items;
  const max = Math.max(1, ...visible.map((item) => item.attended));
  const chartWidth = 960;
  const chartHeight = 240;
  const padding = { top: 32, right: 28, bottom: 46, left: 44 };
  const plotWidth = chartWidth - padding.left - padding.right;
  const plotHeight = chartHeight - padding.top - padding.bottom;
  const step = visible.length > 1 ? plotWidth / (visible.length - 1) : 0;
  const ticks = [...new Set([0, Math.ceil(max / 2), max])];
  const points = visible.map((item, index) => ({
    item,
    x: padding.left + index * step,
    y: padding.top + plotHeight - (item.attended / max) * plotHeight
  }));
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const markerModulo = Math.max(1, Math.ceil(visible.length / 10));

  return (
    <Box w="full" py="1">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        style={{
          width: '100%',
          height: `${chartHeight}px`,
          display: 'block',
          fontFamily: 'inherit'
        }}
      >
        {ticks.map((tick) => {
          const y = padding.top + plotHeight - (tick / max) * plotHeight;
          return (
            <g key={tick}>
              <line
                x1={padding.left}
                x2={chartWidth - padding.right}
                y1={y}
                y2={y}
                stroke="var(--colors-border-subtle)"
                strokeWidth="1"
              />
              <text
                x={padding.left - 10}
                y={y + 4}
                fill="var(--colors-fg-muted)"
                fontSize="12"
                fontWeight="600"
                textAnchor="end"
              >
                {tick}
              </text>
            </g>
          );
        })}
        <polyline
          points={line}
          fill="none"
          stroke="var(--colors-accent-default)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map(({ item, x, y }, index) => {
          const showLabel = index === 0 || index === points.length - 1 || item.attended === max;
          const showMonth =
            index === 0 || index === points.length - 1 || index % markerModulo === 0;
          return (
            <g key={item.month}>
              <title>{`${item.month}: ${item.attended}`}</title>
              <circle cx={x} cy={y} r="5" fill="var(--colors-accent-default)" />
              {showLabel && (
                <text
                  x={x}
                  y={Math.max(padding.top + 14, y - 12)}
                  fill="var(--colors-fg-default)"
                  fontSize="14"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {item.attended}
                </text>
              )}
              {showMonth && (
                <text
                  x={x}
                  y={chartHeight - 24}
                  fill="var(--colors-fg-default)"
                  fontSize="13"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {item.month.slice(2).replace('-', '/')}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </Box>
  );
}

export function AttendanceCoverageChart({
  rate,
  eligible,
  attended,
  items,
  seriesById
}: {
  rate: number;
  eligible: number;
  attended: number;
  items: {
    seriesId: string;
    total: number;
    attended: number;
    rate: number;
  }[];
  seriesById: Map<string, { name: string; color: string }>;
}) {
  return (
    <Grid gap="5" alignItems="center" gridTemplateColumns={{ base: '1fr', md: '14rem 1fr' }}>
      <Stack gap="1" alignItems="center" borderRadius="l3" p="5" bgColor="accent.a2">
        <Text color="accent.default" fontSize="4xl" fontWeight="bold" lineHeight="1">
          {rate}%
        </Text>
        <Text color="fg.muted" fontSize="sm" fontVariantNumeric="tabular-nums">
          {attended} / {eligible}
        </Text>
      </Stack>
      <Stack gap="3">
        {items.slice(0, 8).map((item) => {
          const series = seriesById.get(item.seriesId);
          const color = series?.color ?? 'var(--colors-accent-default)';
          return (
            <HStack key={item.seriesId} gap="3">
              <Text minW="32" maxW="32" fontSize="sm" lineClamp={1}>
                {getSeriesShortName(item.seriesId, series?.name ?? item.seriesId)}
              </Text>
              <Box flex="1" borderRadius="full" h="2.5" bgColor="bg.subtle" overflow="hidden">
                <Box
                  style={{
                    width: `${item.rate}%`,
                    background: color
                  }}
                  borderRadius="full"
                  h="full"
                />
              </Box>
              <Text minW="20" fontSize="sm" fontVariantNumeric="tabular-nums" textAlign="right">
                {item.rate}% {item.attended}/{item.total}
              </Text>
            </HStack>
          );
        })}
      </Stack>
    </Grid>
  );
}

export function ChartCard({
  title,
  children,
  span = false
}: {
  title: string;
  children: React.ReactNode;
  span?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);

  return (
    <Card.Root gridColumn={span ? { base: 'auto', lg: 'span 2' } : undefined}>
      <Card.Body gap="4" p="5">
        <HStack justifyContent="space-between" alignItems="center">
          <Heading as="h2" textStyle="display" fontSize="md">
            {title}
          </Heading>
          <Button
            size="xs"
            variant="ghost"
            aria-expanded={open}
            aria-label={`${title}: ${t(open ? 'common.collapse' : 'common.expand')}`}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <FaChevronUp /> : <FaChevronDown />}
          </Button>
        </HStack>
        {open && children}
      </Card.Body>
    </Card.Root>
  );
}
