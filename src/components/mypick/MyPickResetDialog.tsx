import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FaXmark } from 'react-icons/fa6';
import { HStack, Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { IconButton } from '~/components/ui/icon-button';
import { Text } from '~/components/ui/text';

export function MyPickResetDialog({
  open,
  onClose,
  title,
  warning,
  action = title,
  onConfirm,
  children
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  warning: string;
  action?: string;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Dialog.Root open={open} onOpenChange={(e) => !e.open && onClose()}>
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content
          w="full"
          maxW="md"
          mx="4"
          color="mypick.text"
          bgColor="mypick.panelSolid"
          overflow="clip"
        >
          <Stack gap="4" p={{ base: '4', md: '5' }}>
            <HStack justifyContent="space-between" pr="8">
              <Dialog.Title>
                <Text fontSize="xl" fontWeight="bold">
                  {title}
                </Text>
              </Dialog.Title>
            </HStack>
            <Text color="mypick.muted" fontSize="sm">
              {warning}
            </Text>
            {children}
            <HStack gap="2" justifyContent="flex-end">
              <Button variant="ghost" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                color="white"
                bgColor="accent.default"
              >
                {action}
              </Button>
            </HStack>
          </Stack>
          <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
            <IconButton aria-label={t('common.close')} variant="ghost" size="sm">
              <FaXmark />
            </IconButton>
          </Dialog.CloseTrigger>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  );
}
