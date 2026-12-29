import { useTranslation } from 'react-i18next';
import { FilterBar } from '~/components/filters/FilterBar';
import { FilterChip, FilterGroup, SeriesFilterChips } from '~/components/filters/FilterChips';
import { YearRangeSelect } from '~/components/filters/YearRangeSelect';
import { Button } from '~/components/ui/button';
import { useEventYears } from '~/hooks/useData';
import { EMPTY_LIVE_SORT_FILTERS, type LiveSortFilters } from '~/hooks/useLiveSortData';
import { toggled } from '~/utils/toggle';
import type { EventCategory } from '~/types';

const CATEGORIES: EventCategory[] = ['live', 'online', 'tv'];

export function LiveSortFiltersBar({
  filters,
  onChange
}: {
  filters: LiveSortFilters;
  onChange: (filters: LiveSortFilters) => void;
}) {
  const { t } = useTranslation();
  const years = [...useEventYears()].sort();

  return (
    <FilterBar
      search={filters.search}
      placeholder={t('events.search_placeholder')}
      onSearch={(search) => onChange({ ...filters, search })}
      activeCount={
        filters.seriesIds.length +
        filters.categories.length +
        ((filters.yearFrom ?? filters.yearTo) ? 1 : 0)
      }
      onClear={() => onChange({ ...EMPTY_LIVE_SORT_FILTERS, attendedOnly: filters.attendedOnly })}
      pinned={
        <Button
          size="sm"
          variant={filters.attendedOnly ? 'solid' : 'outline'}
          onClick={() => onChange({ ...filters, attendedOnly: !filters.attendedOnly })}
          aria-pressed={filters.attendedOnly}
        >
          {t('sort.attended_only')}
        </Button>
      }
      controls={
        <YearRangeSelect
          years={years}
          yearFrom={filters.yearFrom?.toString()}
          yearTo={filters.yearTo?.toString()}
          onChange={({ yearFrom, yearTo }) =>
            onChange({
              ...filters,
              yearFrom: yearFrom ? Number(yearFrom) : undefined,
              yearTo: yearTo ? Number(yearTo) : undefined
            })
          }
        />
      }
    >
      <FilterGroup label={t('events.series')}>
        <SeriesFilterChips
          selectedIds={filters.seriesIds}
          onToggle={(id) => onChange({ ...filters, seriesIds: toggled(filters.seriesIds, id) })}
        />
      </FilterGroup>
      <FilterGroup label={t('events.category')}>
        {CATEGORIES.map((category) => (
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
    </FilterBar>
  );
}
