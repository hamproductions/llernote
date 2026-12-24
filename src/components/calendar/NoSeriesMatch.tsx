import { useTranslation } from 'react-i18next';
import { EmptyState } from '~/components/layout/EmptyState';
import { Button } from '~/components/ui/button';

export function NoSeriesMatch({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      action={
        <Button variant="outline" onClick={onClear}>
          {t('common.clear_filters')}
        </Button>
      }
    >
      {t('calendar.no_series_match')}
    </EmptyState>
  );
}
