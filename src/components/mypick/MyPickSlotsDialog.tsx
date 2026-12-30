import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaCheck, FaFloppyDisk, FaPen, FaTrash, FaUpload, FaXmark } from 'react-icons/fa6';
import { HStack, Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { IconButton } from '~/components/ui/icon-button';
import { Input } from '~/components/ui/input';
import { Text } from '~/components/ui/text';
import { useMyPickSlots } from '~/hooks/useAttendance';
import { useToaster } from '~/context/ToasterContext';
import { isMyPickSaved, sameMyPick, type MyPickSnapshot } from '~/utils/attendance/storage';
import type { MyPickSaveSlot } from '~/types/attendance';
import { isEnter } from '~/utils/keyboard';

interface MyPickSlotsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current: MyPickSnapshot;
  onLoad: (snapshot: MyPickSnapshot) => void;
}

type SlotAction = 'load' | 'overwrite' | 'delete';

const countPicks = (cells: Record<string, string | null>) =>
  Object.values(cells).filter((value) => value != null).length;

export function MyPickSlotsDialog({ open, onOpenChange, current, onLoad }: MyPickSlotsDialogProps) {
  const { t, i18n } = useTranslation();
  const { toast } = useToaster();
  const {
    slots,
    activeId,
    saveMyPickSlot,
    renameMyPickSlot,
    overwriteMyPickSlot,
    deleteMyPickSlot,
    setActiveMyPickSlot
  } = useMyPickSlots();
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirming, setConfirming] = useState<{ id: string; action: SlotAction } | null>(null);

  const formatDate = (iso: string) => new Date(iso).toLocaleDateString(i18n.language);

  const handleSave = () => {
    saveMyPickSlot(newName, current);
    setNewName('');
    toast({ title: t('mypick.slots.saved'), type: 'success' });
  };

  const handleLoad = (slot: MyPickSaveSlot) => {
    setConfirming(null);
    onLoad({ config: slot.config, cells: slot.cells });
    setActiveMyPickSlot(slot.id);
    toast({ title: t('mypick.slots.loaded', { name: slot.name }), type: 'success' });
    onOpenChange(false);
  };

  const handleOverwrite = (slot: MyPickSaveSlot) => {
    setConfirming(null);
    overwriteMyPickSlot(slot.id, current);
    toast({ title: t('mypick.slots.overwritten'), type: 'success' });
  };

  const handleRename = (id: string) => {
    renameMyPickSlot(id, renameValue);
    setRenamingId(null);
    setRenameValue('');
  };

  const handleDelete = (slot: MyPickSaveSlot) => {
    setConfirming(null);
    deleteMyPickSlot(slot.id);
    toast({ title: t('mypick.slots.deleted'), type: 'success' });
  };

  const handlers = { load: handleLoad, overwrite: handleOverwrite, delete: handleDelete };

  const request = (action: SlotAction, slot: MyPickSaveSlot) => {
    const losesPicks =
      action === 'delete' ||
      (action === 'load'
        ? countPicks(current.cells) > 0 && !isMyPickSaved(current)
        : countPicks(slot.cells) > 0 && !sameMyPick(slot, current));
    if (losesPicks) setConfirming({ id: slot.id, action });
    else handlers[action](slot);
  };

  return (
    <Dialog.Root open={open} onOpenChange={(e) => onOpenChange(e.open)}>
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content w="full" maxW="md" mx="4">
          <Stack gap="4" p={{ base: '4', md: '6' }}>
            <Stack gap="1">
              <Dialog.Title>{t('mypick.slots.title')}</Dialog.Title>
              <Text color="fg.muted" fontSize="sm">
                {t('mypick.slots.description')}
              </Text>
            </Stack>

            <HStack gap="2" alignItems="flex-end">
              <Input
                value={newName}
                aria-label={t('mypick.slots.name_placeholder')}
                placeholder={t('mypick.slots.name_placeholder')}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (isEnter(e)) handleSave();
                }}
              />
              <Button onClick={handleSave} gap="2" flexShrink="0">
                <FaFloppyDisk size={12} />
                {t('mypick.slots.save_new')}
              </Button>
            </HStack>

            <Stack gap="2" maxH="sm" overflowY="auto">
              {slots.length === 0 && (
                <Text py="4" color="fg.muted" fontSize="sm" textAlign="center">
                  {t('mypick.slots.empty')}
                </Text>
              )}
              {slots.map((slot) => {
                const isActive = slot.id === activeId;
                const isRenaming = slot.id === renamingId;
                const confirmedAction = slot.id === confirming?.id ? confirming.action : undefined;
                return (
                  <Stack
                    key={slot.id}
                    gap="2"
                    borderColor={isActive ? 'accent.default' : 'border.default'}
                    borderRadius="l2"
                    borderWidth="1px"
                    p="3"
                    bgColor={isActive ? 'accent.subtle' : 'bg.default'}
                  >
                    {isRenaming ? (
                      <HStack gap="2">
                        <Input
                          size="sm"
                          value={renameValue}
                          aria-label={t('mypick.slots.rename')}
                          autoFocus
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (isEnter(e)) handleRename(slot.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                        />
                        <IconButton
                          aria-label={t('common.save', { defaultValue: 'Save' })}
                          size="sm"
                          variant="ghost"
                          onClick={() => handleRename(slot.id)}
                        >
                          <FaCheck />
                        </IconButton>
                        <IconButton
                          aria-label={t('common.cancel')}
                          size="sm"
                          variant="ghost"
                          onClick={() => setRenamingId(null)}
                        >
                          <FaXmark />
                        </IconButton>
                      </HStack>
                    ) : (
                      <HStack gap="2" justifyContent="space-between">
                        <Stack gap="0" minW="0">
                          <HStack gap="2">
                            <Text fontWeight="semibold" truncate>
                              {slot.name}
                            </Text>
                            {isActive && (
                              <Text flexShrink="0" color="accent.default" fontSize="xs">
                                {t('mypick.slots.active')}
                              </Text>
                            )}
                          </HStack>
                          <Text color="fg.muted" fontSize="xs">
                            {t('mypick.slots.summary', {
                              count: countPicks(slot.cells),
                              date: formatDate(slot.updatedAt)
                            })}
                          </Text>
                        </Stack>
                        <HStack gap="1" flexShrink="0">
                          <Button size="xs" variant="subtle" onClick={() => request('load', slot)}>
                            {t('mypick.slots.load')}
                          </Button>
                          <IconButton
                            aria-label={t('mypick.slots.overwrite')}
                            title={t('mypick.slots.overwrite')}
                            size="xs"
                            variant="ghost"
                            onClick={() => request('overwrite', slot)}
                          >
                            <FaUpload />
                          </IconButton>
                          <IconButton
                            aria-label={t('mypick.slots.rename')}
                            title={t('mypick.slots.rename')}
                            size="xs"
                            variant="ghost"
                            onClick={() => {
                              setRenamingId(slot.id);
                              setRenameValue(slot.name);
                            }}
                          >
                            <FaPen />
                          </IconButton>
                          <IconButton
                            aria-label={t('mypick.slots.delete')}
                            title={t('mypick.slots.delete')}
                            size="xs"
                            variant="ghost"
                            onClick={() => request('delete', slot)}
                            color="fg.error"
                          >
                            <FaTrash />
                          </IconButton>
                        </HStack>
                      </HStack>
                    )}

                    {confirmedAction && (
                      <HStack gap="2" justifyContent="flex-end">
                        <Text mr="auto" color="fg.muted" fontSize="xs">
                          {t(`mypick.slots.${confirmedAction}_confirm`)}
                        </Text>
                        <Button size="xs" variant="ghost" onClick={() => setConfirming(null)}>
                          {t('common.cancel')}
                        </Button>
                        <Button
                          size="xs"
                          onClick={() => handlers[confirmedAction](slot)}
                          colorPalette="red"
                        >
                          {t(`mypick.slots.${confirmedAction}`)}
                        </Button>
                      </HStack>
                    )}
                  </Stack>
                );
              })}
            </Stack>
          </Stack>
          <Dialog.CloseTrigger asChild position="absolute" top="2" right="2">
            <IconButton aria-label={t('common.close')} variant="ghost" size="sm">
              <FaXmark />
            </IconButton>
          </Dialog.CloseTrigger>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  );
}
