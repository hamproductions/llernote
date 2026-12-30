import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Stack } from 'styled-system/jsx';
import { Text } from '~/components/ui/text';
import { Textarea } from '~/components/ui/textarea';
import { updateAttendance } from '~/utils/attendance/storage';

const SAVE_DELAY = 500;

export function AttendanceMemo({ performanceId, memo }: { performanceId: string; memo?: string }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<string>();
  const unsaved = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = useCallback(() => {
    clearTimeout(timer.current);
    if (unsaved.current === undefined) return;
    updateAttendance(performanceId, { memo: unsaved.current });
    unsaved.current = undefined;
  }, [performanceId]);

  useEffect(() => {
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [save]);

  return (
    <Stack as="label" gap="1">
      <Text as="span" fontSize="sm" fontWeight="medium">
        {t('events.memo')}
      </Text>
      <Textarea
        size="sm"
        rows={3}
        value={draft ?? memo ?? ''}
        aria-label={t('events.memo_placeholder')}
        placeholder={t('events.memo_placeholder')}
        onChange={(e) => {
          setDraft(e.target.value);
          unsaved.current = e.target.value;
          clearTimeout(timer.current);
          timer.current = setTimeout(save, SAVE_DELAY);
        }}
        onBlur={() => {
          save();
          setDraft(undefined);
        }}
      />
    </Stack>
  );
}
