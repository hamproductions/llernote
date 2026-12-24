import { useTranslation } from 'react-i18next';
import { Box } from 'styled-system/jsx';
import { FilterBar } from '~/components/filters/FilterBar';
import { FilterChip, FilterGroup, SeriesFilterChips } from '~/components/filters/FilterChips';
import { YearRangeSelect } from '~/components/filters/YearRangeSelect';
import { CastFilter } from './CastFilter';
import { useAppSettings } from '~/hooks/useAppSettings';
import { useEventYears } from '~/hooks/useData';
import { EMPTY_FILTERS, type EventFilters } from '~/utils/event-filter';
import { toggled } from '~/utils/toggle';
import type { EventCategory } from '~/types';

const CATEGORIES: EventCategory[] = ['live', 'online', 'tv'];
const ATTENDANCE = ['attended', 'interested', 'none'] as const;

export function EventFiltersBar({
  filters,
  onChange,
  showAttendanceFilter = true
}: {
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
  showAttendanceFilter?: boolean;
}) {
  const { t } = useTranslation();
  const years = [...useEventYears()].sort();
  const { scope } = useAppSettings();
  const categories =
    scope === 'inperson'
      ? CATEGORIES.filter((c) => c === 'live')
      : scope === 'remote'
        ? CATEGORIES.filter((c) => c !== 'live')
        : CATEGORIES;

  const attendanceLabel = {
    attended: t('events.status_attended'),
    interested: t('events.status_going'),
    none: t('events.status_none')
  };

  const activeCount =
    filters.seriesIds.length +
    filters.characterIds.length +
    filters.categories.length +
    [filters.multiSeries, filters.yearFrom ?? filters.yearTo, filters.attendance].filter(Boolean)
      .length;

  return (
    <FilterBar
      search={filters.search}
      placeholder={t('events.search_placeholder')}
      onSearch={(search) => onChange({ ...filters, search })}
      activeCount={activeCount}
      onClear={() => onChange(EMPTY_FILTERS)}
      controls={
        <>
          <Box w={{ base: 'full', md: 'auto' }}>
            <CastFilter
              selectedIds={filters.characterIds}
              onChange={(characterIds) => onChange({ ...filters, characterIds })}
            />
          </Box>
          <YearRangeSelect
            years={years}
            yearFrom={filters.yearFrom}
            yearTo={filters.yearTo}
            onChange={(range) => onChange({ ...filters, ...range })}
          />
        </>
      }
    >
      <FilterGroup label={t('events.series')}>
        <FilterChip
          active={Boolean(filters.multiSeries)}
          onClick={() => onChange({ ...filters, multiSeries: !filters.multiSeries })}
        >
          {t('events.multi_series')}
        </FilterChip>
        <SeriesFilterChips
          selectedIds={filters.seriesIds}
          onToggle={(id) => onChange({ ...filters, seriesIds: toggled(filters.seriesIds, id) })}
        />
      </FilterGroup>
      {categories.length > 1 && (
        <FilterGroup label={t('events.category')}>
          {categories.map((category) => (
            <FilterChip
              key={category}
              active={filters.categories.includes(category)}
              onClick={() =>
                onChange({ ...filters, categories: toggled(filters.categories, category) })
              }
            >
              {t(`events.category_${category}`)}
            </FilterChip>
          ))}
        </FilterGroup>
      )}
      {showAttendanceFilter && (
        <FilterGroup label={t('events.attendance_filter')}>
          {ATTENDANCE.map((status) => {
            const active = filters.attendance === status;
            return (
              <FilterChip
                key={status}
                active={active}
                onClick={() => onChange({ ...filters, attendance: active ? undefined : status })}
                colorPalette={status === 'interested' ? 'amber' : undefined}
              >
                {attendanceLabel[status]}
              </FilterChip>
            );
          })}
        </FilterGroup>
      )}
    </FilterBar>
  );
}
