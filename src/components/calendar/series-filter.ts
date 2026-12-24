import type { Performance } from '~/types';

export interface CalendarViewProps {
  seriesFilter: string;
  onClearFilter: () => void;
  onSelect: (performance: Performance) => void;
}

export const MULTI_SERIES_FILTER = '__multi_series__';

export const matchesSeriesFilter = (performance: Performance, seriesFilter: string) =>
  seriesFilter === MULTI_SERIES_FILTER
    ? performance.seriesIds.length > 1
    : !seriesFilter || performance.seriesIds.includes(seriesFilter);
