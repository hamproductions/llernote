import { useTranslation } from 'react-i18next';
import { HStack } from 'styled-system/jsx';
import { Text } from '~/components/ui/text';
import { NativeSelect } from '~/components/events/NativeSelect';

interface YearRange {
  yearFrom?: string;
  yearTo?: string;
}

export function YearRangeSelect({
  label,
  years,
  yearFrom,
  yearTo,
  onChange
}: YearRange & { label?: string; years: string[]; onChange: (range: YearRange) => void }) {
  const { t } = useTranslation();
  const options = years.map((year) => ({ value: year, label: year }));

  return (
    <HStack gap="1" alignItems="center">
      {label && (
        <Text color="fg.muted" fontSize="sm">
          {label}
        </Text>
      )}
      <NativeSelect
        aria-label={t('events.year_from')}
        value={yearFrom ?? ''}
        placeholder={t('events.year_from')}
        options={options}
        onChange={(from) =>
          onChange({
            yearFrom: from || undefined,
            yearTo: from && yearTo && yearTo < from ? from : yearTo
          })
        }
      />
      <Text color="fg.muted" fontSize="sm">
        〜
      </Text>
      <NativeSelect
        aria-label={t('events.year_to')}
        value={yearTo ?? ''}
        placeholder={t('events.year_to')}
        options={options}
        onChange={(to) =>
          onChange({
            yearFrom: to && yearFrom && yearFrom > to ? to : yearFrom,
            yearTo: to || undefined
          })
        }
      />
    </HStack>
  );
}
