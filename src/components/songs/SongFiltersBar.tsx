import { useTranslation } from 'react-i18next';
import { FilterBar } from '~/components/filters/FilterBar';
import { FilterChip, FilterGroup, SeriesFilterChips } from '~/components/filters/FilterChips';
import { YearRangeSelect } from '~/components/filters/YearRangeSelect';
import { useSongs } from '~/hooks/useSongData';
import {
  EMPTY_SONG_FILTERS,
  SONG_CATEGORIES,
  songReleaseYears,
  type SongFilters
} from '~/utils/song-filter';
import { toggled } from '~/utils/toggle';

const HEARD = ['heard', 'unheard'] as const;

export function SongFiltersBar({
  filters,
  onChange
}: {
  filters: SongFilters;
  onChange: (filters: SongFilters) => void;
}) {
  const { t } = useTranslation();
  const years = songReleaseYears(useSongs());

  const categoryLabel = {
    group: t('mypick.row_group'),
    unit: t('mypick.row_unit'),
    solo: t('mypick.row_solo'),
    others: t('mypick.row_others')
  };

  const activeCount =
    filters.seriesIds.length +
    filters.categories.length +
    [filters.multiSeries, filters.yearFrom ?? filters.yearTo, filters.heard].filter(Boolean).length;

  return (
    <FilterBar
      search={filters.search}
      placeholder={t('songs.search_placeholder')}
      onSearch={(search) => onChange({ ...filters, search })}
      activeCount={activeCount}
      onClear={() => onChange(EMPTY_SONG_FILTERS)}
      controls={
        <YearRangeSelect
          label={t('songs.release')}
          years={years}
          yearFrom={filters.yearFrom}
          yearTo={filters.yearTo}
          onChange={(range) => onChange({ ...filters, ...range })}
        />
      }
    >
      <FilterGroup label={t('events.series')}>
        <FilterChip
          active={filters.multiSeries}
          onClick={() => onChange({ ...filters, multiSeries: !filters.multiSeries })}
        >
          {t('events.multi_series')}
        </FilterChip>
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
      <FilterGroup label={t('songs.heard_filter')}>
        {HEARD.map((status) => {
          const active = filters.heard === status;
          return (
            <FilterChip
              key={status}
              active={active}
              onClick={() => onChange({ ...filters, heard: active ? undefined : status })}
            >
              {t(`songs.${status}`)}
            </FilterChip>
          );
        })}
      </FilterGroup>
    </FilterBar>
  );
}
