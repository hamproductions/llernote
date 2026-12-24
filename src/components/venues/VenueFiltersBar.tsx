import { useTranslation } from 'react-i18next';
import { FilterBar } from '~/components/filters/FilterBar';
import { FilterChip, FilterGroup, SeriesFilterChips } from '~/components/filters/FilterChips';
import { toggled } from '~/utils/toggle';

export interface VenueFilters {
  search: string;
  seriesIds: string[];
  regions: string[];
  visit?: 'visited' | 'unvisited';
}

export const EMPTY_VENUE_FILTERS: VenueFilters = { search: '', seriesIds: [], regions: [] };

const VISIT = ['visited', 'unvisited'] as const;

export function VenueFiltersBar({
  filters,
  regions,
  onChange
}: {
  filters: VenueFilters;
  regions: { region: string; count: number }[];
  onChange: (filters: VenueFilters) => void;
}) {
  const { t } = useTranslation();
  return (
    <FilterBar
      search={filters.search}
      placeholder={t('venues.search_placeholder')}
      onSearch={(search) => onChange({ ...filters, search })}
      activeCount={filters.seriesIds.length + filters.regions.length + (filters.visit ? 1 : 0)}
      onClear={() => onChange(EMPTY_VENUE_FILTERS)}
    >
      <FilterGroup label={t('events.series')}>
        <SeriesFilterChips
          selectedIds={filters.seriesIds}
          onToggle={(id) => onChange({ ...filters, seriesIds: toggled(filters.seriesIds, id) })}
        />
      </FilterGroup>
      <FilterGroup label={t('venues.visit_filter')}>
        {VISIT.map((visit) => {
          const active = filters.visit === visit;
          return (
            <FilterChip
              key={visit}
              active={active}
              onClick={() => onChange({ ...filters, visit: active ? undefined : visit })}
            >
              {t(`venues.${visit}`)}
            </FilterChip>
          );
        })}
      </FilterGroup>
      <FilterGroup label={`${t('venues.cities')} (${regions.length})`}>
        {regions.map(({ region, count }) => (
          <FilterChip
            key={region}
            active={filters.regions.includes(region)}
            onClick={() => onChange({ ...filters, regions: toggled(filters.regions, region) })}
          >
            {region} {count}
          </FilterChip>
        ))}
      </FilterGroup>
    </FilterBar>
  );
}
