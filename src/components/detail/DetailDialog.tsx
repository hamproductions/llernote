import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FaChevronLeft, FaXmark } from 'react-icons/fa6';
import { Box, HStack } from 'styled-system/jsx';
import type { HTMLStyledProps } from 'styled-system/types';
import { Dialog } from '~/components/ui/dialog';
import { IconButton } from '~/components/ui/icon-button';

const toastRegion = () =>
  document.querySelector<HTMLElement>('[data-scope="toast"][data-part="group"]');

export function DetailDialog({
  open,
  heading,
  maxW = '2xl',
  onClose,
  onBack,
  children
}: {
  open: boolean;
  heading: ReactNode;
  maxW?: HTMLStyledProps<'div'>['maxW'];
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(e) => !e.open && onClose()}
      persistentElements={[toastRegion]}
    >
      <Dialog.Backdrop zIndex="60" />
      <Dialog.Positioner zIndex="61">
        <Dialog.Content
          display="flex"
          flexDirection="column"
          w="full"
          maxW={maxW}
          maxH="90dvh"
          mx="4"
          overflow="hidden"
        >
          <HStack
            gap="2"
            flexShrink={0}
            borderColor="border.subtle"
            borderBottomWidth="1px"
            py="2"
            pl={onBack ? '2' : { base: '4', md: '6' }}
            pr="2"
          >
            {onBack && (
              <IconButton
                aria-label={t('common.back')}
                variant="ghost"
                size="sm"
                onClick={onBack}
                flexShrink={0}
              >
                <FaChevronLeft />
              </IconButton>
            )}
            <Box flex="1" minW="0">
              {heading}
            </Box>
            <Dialog.CloseTrigger asChild>
              <IconButton aria-label={t('common.close')} variant="ghost" size="sm" flexShrink={0}>
                <FaXmark />
              </IconButton>
            </Dialog.CloseTrigger>
          </HStack>
          <Box flex="1" minH="0" overflowY="auto">
            {children}
          </Box>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  );
}
