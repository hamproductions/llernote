import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BiX } from 'react-icons/bi';
import { HStack, Stack } from 'styled-system/jsx';
import { ColorModeToggle } from '~/components/layout/ColorModeToggle';
import { LanguageToggle } from '~/components/layout/LanguageToggle';
import { SettingsMenu } from '~/components/layout/SettingsMenu';
import { Drawer } from '~/components/ui/drawer';
import { IconButton } from '~/components/ui/styled/icon-button';

export function NavDrawer({
  open,
  onOpenChange,
  children
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Drawer.Root open={open} onOpenChange={(e) => onOpenChange(e.open)}>
      <Drawer.Backdrop />
      <Drawer.Positioner>
        <Drawer.Content>
          <Drawer.Header>
            <HStack justifyContent="space-between" alignItems="center" w="full">
              <Drawer.Title>{t('common.menu')}</Drawer.Title>
              <Drawer.CloseTrigger asChild>
                <IconButton aria-label={t('common.close')} variant="ghost" size="sm">
                  <BiX size={24} />
                </IconButton>
              </Drawer.CloseTrigger>
            </HStack>
          </Drawer.Header>
          <Drawer.Body>
            <Stack gap={1}>{children}</Stack>
          </Drawer.Body>
          <Drawer.Footer>
            <HStack justifyContent="space-between" w="full">
              <LanguageToggle />
              <HStack>
                <ColorModeToggle />
                <SettingsMenu />
              </HStack>
            </HStack>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer.Positioner>
    </Drawer.Root>
  );
}
