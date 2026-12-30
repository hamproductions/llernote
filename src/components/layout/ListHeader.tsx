import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FaTableCellsLarge, FaTableList } from 'react-icons/fa6';
import { HStack } from 'styled-system/jsx';
import { ScopeTabs } from '~/components/events/ScopeTabs';
import { IconButton } from '~/components/ui/icon-button';
import { Text } from '~/components/ui/text';
import { useAppSettings } from '~/hooks/useAppSettings';
import { SectionHeading } from './SectionHeading';

export type ListView = 'cards' | 'table';

const VIEWS = [
  { id: 'cards', labelKey: 'common.card_view', icon: FaTableCellsLarge },
  { id: 'table', labelKey: 'common.table_view', icon: FaTableList }
] as const;

export function ListHeader({
  title,
  count,
  loading = false,
  view,
  onViewChange,
  children
}: {
  title: string;
  count: string;
  loading?: boolean;
  view: ListView;
  onViewChange: (view: ListView) => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { scope, setAppSettings } = useAppSettings();

  return (
    <HStack gap="2" justifyContent="space-between" alignItems="center" flexWrap="wrap">
      <HStack gap="3" alignItems="center" whiteSpace="nowrap">
        <SectionHeading size="2xl">{title}</SectionHeading>
        <Text
          role="status"
          visibility={loading ? 'hidden' : undefined}
          color="fg.muted"
          fontSize="sm"
          fontVariantNumeric="tabular-nums"
        >
          {count}
        </Text>
      </HStack>
      <HStack gap="2" alignItems="center" flexWrap="wrap">
        <ScopeTabs value={scope} onChange={(next) => setAppSettings({ scope: next })} />
        {children}
        <HStack hideBelow="md" gap="1">
          {VIEWS.map(({ id, labelKey, icon: Icon }) => (
            <IconButton
              key={id}
              aria-label={t(labelKey)}
              aria-pressed={view === id}
              title={t(labelKey)}
              variant={view === id ? 'subtle' : 'ghost'}
              size="sm"
              onClick={() => onViewChange(id)}
            >
              <Icon />
            </IconButton>
          ))}
        </HStack>
      </HStack>
    </HStack>
  );
}
