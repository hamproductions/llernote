import { useTranslation } from 'react-i18next';
import { FilterBar } from '~/components/filters/FilterBar';
import { FilterChip, FilterGroup, SeriesFilterChips } from '~/components/filters/FilterChips';
import { SONG_CATEGORIES, type SongCategory } from '~/utils/song-filter';
import { toggled } from '~/utils/toggle';

export type WitnessFilter = 'witnessed' | 'unwitnessed';

export interface CostumeFilters {
  search: string;
  seriesIds: string[];
  categories: SongCategory[];
  witnessed?: WitnessFilter;
}

export const EMPTY_COSTUME_FILTERS: CostumeFilters = {
  search: '',
  seriesIds: [],
  categories: []
};

const WITNESS: WitnessFilter[] = ['witnessed', 'unwitnessed'];

export function CostumeFiltersBar({
  filters,
  onChange
}: {
  filters: CostumeFilters;
  onChange: (filters: CostumeFilters) => void;
}) {
  const { t } = useTranslation();

  const categoryLabel: Record<SongCategory, string> = {
    group: t('mypick.row_group'),
    unit: t('mypick.row_unit'),
    solo: t('mypick.row_solo'),
    others: t('mypick.row_others')
  };

  return (
    <FilterBar
      search={filters.search}
      placeholder={t('costumes.search_placeholder')}
      onSearch={(search) => onChange({ ...filters, search })}
      activeCount={
        filters.seriesIds.length + filters.categories.length + (filters.witnessed ? 1 : 0)
      }
      onClear={() => onChange(EMPTY_COSTUME_FILTERS)}
    >
      <FilterGroup label={t('events.series')}>
        <SeriesFilterChips
          selectedIds={filters.seriesIds}
          onToggle={(id) => onChange({ ...filters, seriesIds: toggled(filters.seriesIds, id) })}
        />
      </FilterGroup>
      <FilterGroup label={t('events.category')}>
        {SONG_CATEGORIES.map((category) => (
          <FilterChip
            key={category}
            active={filters.categories.includes(category)}
            onClick={() =>
              onChange({ ...filters, categories: toggled(filters.categories, category) })
            }
          >
            {categoryLabel[category]}
          </FilterChip>
        ))}
      </FilterGroup>
      <FilterGroup label={t('costumes.witness_filter')}>
        {WITNESS.map((status) => {
          const active = filters.witnessed === status;
          return (
            <FilterChip
              key={status}
              active={active}
              onClick={() => onChange({ ...filters, witnessed: active ? undefined : status })}
            >
              {t(`costumes.${status}`)}
            </FilterChip>
          );
        })}
      </FilterGroup>
    </FilterBar>
  );
}
