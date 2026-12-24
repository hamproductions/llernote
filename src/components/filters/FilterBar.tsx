import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FaChevronDown, FaChevronUp, FaFilter } from 'react-icons/fa6';
import { Box, HStack } from 'styled-system/jsx';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';

export function FilterBar({
  search,
  placeholder,
  onSearch,
  activeCount,
  onClear,
  pinned,
  controls,
  children
}: {
  search: string;
  placeholder: string;
  onSearch: (search: string) => void;
  activeCount: number;
  onClear: () => void;
  pinned?: ReactNode;
  controls?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();

  return (
    <Box borderColor="border.subtle" borderRadius="l2" borderWidth="1px" p="3" bgColor="bg.subtle">
      <HStack gap="2" alignItems="center" flexWrap="wrap">
        <Input
          type="search"
          size="sm"
          value={search}
          aria-label={placeholder}
          placeholder={placeholder}
          onChange={(e) => onSearch(e.target.value)}
          flex="1"
          w="auto"
          minW={{ base: '40', md: '56' }}
          css={{ '&::-webkit-search-cancel-button': { display: 'none' } }}
        />
        <Button
          size="sm"
          variant="outline"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((v) => !v)}
          hideFrom="md"
          h="10"
        >
          <FaFilter />
          {t('events.filters')}
          {activeCount > 0 ? (
            <Badge size="sm" variant="solid">
              {activeCount}
            </Badge>
          ) : expanded ? (
            <FaChevronUp />
          ) : (
            <FaChevronDown />
          )}
        </Button>
        {pinned}
        {controls && (
          <HStack
            display={{ base: expanded ? 'flex' : 'none', md: 'flex' }}
            gap="2"
            alignItems="center"
            flexWrap="wrap"
          >
            {controls}
          </HStack>
        )}
        {(activeCount > 0 || search) && (
          <Button size="sm" variant="ghost" onClick={onClear} h="10">
            {t('common.clear_filters')}
          </Button>
        )}
      </HStack>
      <HStack
        id={panelId}
        display={{ base: expanded ? 'flex' : 'none', md: 'flex' }}
        gap="5"
        alignItems="flex-start"
        mt="3"
        flexWrap="wrap"
      >
        {children}
      </HStack>
    </Box>
  );
}
