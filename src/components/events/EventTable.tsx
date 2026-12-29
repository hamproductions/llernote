import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaArrowDown, FaArrowUp, FaArrowUpRightFromSquare, FaListUl } from 'react-icons/fa6';
import { css, cx } from 'styled-system/css';
import { Box, HStack } from 'styled-system/jsx';
import { Table } from '~/components/ui/table';
import { IconButton } from '~/components/ui/icon-button';
import { Text } from '~/components/ui/text';
import { SeriesBadge } from './SeriesBadge';
import { AttendanceButtons } from './AttendanceButtons';
import { VenueText } from './VenueText';
import { useToday } from '~/hooks/useToday';
import { daysFromToday, isFutureEvent } from '~/utils/event-filter';
import { eventernoteSearchUrl } from '~/utils/share';
import { clickable, focusRing } from '~/utils/clickable';
import { legLabel } from '~/utils/performance-label';
import type { Performance } from '~/types';

export function EventTable({
  performances,
  page,
  pageSize,
  onSelect,
  onSort
}: {
  performances: Performance[];
  page: number;
  pageSize: number;
  onSelect: (p: Performance) => void;
  onSort?: () => void;
}) {
  const { t } = useTranslation();
  const today = useToday();
  const [asc, setAsc] = useState(false);

  const rows = [...performances]
    .sort((a, b) => (asc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)))
    .slice((page - 1) * pageSize, page * pageSize);

  return (
    <Box w="full" overflowX="auto">
      <Table.Root size="sm">
        <Table.Head zIndex="1" position="sticky" top="0" bgColor="bg.default">
          <Table.Row>
            <Table.Header aria-sort={asc ? 'ascending' : 'descending'} w="28">
              <HStack
                {...clickable(() => {
                  setAsc((v) => !v);
                  onSort?.();
                })}
                cursor="pointer"
                display="inline-flex"
                gap="1"
              >
                {t('events.date')}
                {asc ? <FaArrowUp size={10} /> : <FaArrowDown size={10} />}
              </HStack>
            </Table.Header>
            <Table.Header>{t('events.title')}</Table.Header>
            <Table.Header hideBelow="lg" w="40">
              {t('events.leg')}
            </Table.Header>
            <Table.Header hideBelow="md" maxW="48">
              {t('events.venue')}
            </Table.Header>
            <Table.Header hideBelow="xl">{t('events.series')}</Table.Header>
            <Table.Header textAlign="right">{t('events.attendance_filter')}</Table.Header>
          </Table.Row>
        </Table.Head>
        <Table.Body>
          {rows.map((p, i) => (
            <Table.Row
              key={p.id}
              onClick={() => onSelect(p)}
              cursor="pointer"
              bgColor={i % 2 === 1 ? 'bg.subtle' : undefined}
              _hover={{ bgColor: 'accent.a2' }}
            >
              <Table.Cell fontVariantNumeric="tabular-nums" whiteSpace="nowrap">
                <Text color="fg.muted" fontSize="sm">
                  {p.date}
                </Text>
                <Text color="fg.subtle" fontSize="2xs">
                  {daysFromToday(p.date, today) > 0
                    ? t('events.days_until', { count: daysFromToday(p.date, today) })
                    : daysFromToday(p.date, today) === 0
                      ? t('events.today')
                      : t('events.days_ago', { count: Math.abs(daysFromToday(p.date, today)) })}
                </Text>
              </Table.Cell>
              <Table.Cell maxW="md">
                <Text fontSize="sm" fontWeight="medium">
                  <button
                    type="button"
                    className={cx(focusRing, css({ cursor: 'pointer', textAlign: 'left' }))}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(p);
                    }}
                  >
                    {p.tourName}
                  </button>
                </Text>
              </Table.Cell>
              <Table.Cell hideBelow="lg">
                <Text color="fg.muted" fontSize="xs" lineClamp={1}>
                  {legLabel(p)}
                </Text>
              </Table.Cell>
              <Table.Cell hideBelow="md" maxW="72">
                <Text color="fg.muted" fontSize="sm" lineClamp={2}>
                  <VenueText performance={p} compact />
                </Text>
              </Table.Cell>
              <Table.Cell hideBelow="xl">
                <HStack gap="1">
                  {p.seriesIds.slice(0, 2).map((id) => (
                    <SeriesBadge key={id} seriesId={id} />
                  ))}
                  {p.seriesIds.length > 2 && (
                    <Text color="fg.muted" fontSize="xs">
                      +{p.seriesIds.length - 2}
                    </Text>
                  )}
                </HStack>
              </Table.Cell>
              <Table.Cell>
                <HStack onClick={(e) => e.stopPropagation()} gap="1" justifyContent="flex-end">
                  <AttendanceButtons
                    performanceId={p.id}
                    category={p.category}
                    future={isFutureEvent(p, today)}
                    iconOnly
                  />
                  {p.hasSetlist && (
                    <IconButton
                      aria-label={t('events.setlist')}
                      title={t('events.setlist')}
                      variant="ghost"
                      size="xs"
                      onClick={() => onSelect(p)}
                    >
                      <FaListUl />
                    </IconButton>
                  )}
                  <IconButton
                    asChild
                    aria-label={t('share.eventernote')}
                    title={t('share.eventernote')}
                    variant="ghost"
                    size="xs"
                  >
                    <a href={eventernoteSearchUrl(p)} target="_blank" rel="noreferrer">
                      <FaArrowUpRightFromSquare />
                    </a>
                  </IconButton>
                </HStack>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </Box>
  );
}
