import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HStack, Stack } from 'styled-system/jsx';
import { AttendedTimeline } from '~/components/calendar/AttendedTimeline';
import { MonthView } from '~/components/calendar/MonthView';
import { UpcomingList } from '~/components/calendar/UpcomingList';
import { MULTI_SERIES_FILTER } from '~/components/calendar/series-filter';
import { useDetail } from '~/components/detail/DetailStack';
import { NativeSelect } from '~/components/events/NativeSelect';
import { Metadata } from '~/components/layout/Metadata';
import { SectionHeading } from '~/components/layout/SectionHeading';
import { Tabs } from '~/components/ui/tabs';
import { useSeriesById } from '~/hooks/useData';
import { setQueryParam } from '~/utils/query-params';
import { getSeriesShortName } from '~/utils/series-short';

const TABS = [
  { id: 'month', labelKey: 'calendar.month_view', View: MonthView },
  { id: 'upcoming', labelKey: 'upcoming.title', View: UpcomingList },
  { id: 'timeline', labelKey: 'timeline.title', View: AttendedTimeline }
] as const;

export default function Page() {
  const { t } = useTranslation();
  const series = useSeriesById();
  const { openEvent } = useDetail();
  const [seriesFilter, setSeriesFilter] = useState('');
  const [tab, setTab] = useState<string>(TABS[0].id);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('tab');
    if (TABS.some(({ id }) => id === requested)) setTab(requested!);
  }, []);

  return (
    <>
      <Metadata title={`${t('calendar.title')} - LLerNote`} helmet />
      <Stack gap="4">
        <HStack justifyContent="space-between" alignItems="center" flexWrap="wrap">
          <SectionHeading size="2xl">{t('calendar.title')}</SectionHeading>
          <NativeSelect
            aria-label={t('events.series')}
            value={seriesFilter}
            placeholder={`${t('events.series')}: ${t('common.all')}`}
            options={[
              { value: MULTI_SERIES_FILTER, label: t('events.multi_series') },
              ...[...series.values()].map((s) => ({
                value: s.id,
                label: getSeriesShortName(s.id, s.name)
              }))
            ]}
            onChange={setSeriesFilter}
          />
        </HStack>
        <Tabs.Root
          value={tab}
          onValueChange={({ value }) => {
            setTab(value);
            setQueryParam('tab', value === TABS[0].id ? undefined : value);
          }}
        >
          <Tabs.List gap={{ base: '1', md: '4' }}>
            {TABS.map(({ id, labelKey }) => (
              <Tabs.Trigger
                key={id}
                value={id}
                flex={{ base: '1', md: '0 0 auto' }}
                px={{ base: '1', md: '3' }}
              >
                {t(labelKey)}
              </Tabs.Trigger>
            ))}
            <Tabs.Indicator />
          </Tabs.List>
          {TABS.map(({ id, View }) => (
            <Tabs.Content key={id} value={id}>
              <View
                seriesFilter={seriesFilter}
                onClearFilter={() => setSeriesFilter('')}
                onSelect={(p) => openEvent(p.id)}
              />
            </Tabs.Content>
          ))}
        </Tabs.Root>
      </Stack>
    </>
  );
}
