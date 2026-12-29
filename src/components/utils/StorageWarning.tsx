import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToaster } from '~/context/ToasterContext';
import { onStorageFailed } from '~/utils/write-storage';

const QUIET_MS = 5000;

export function StorageWarning() {
  const { t } = useTranslation();
  const { toast } = useToaster();

  useEffect(() => {
    let shownAt = -Infinity;
    return onStorageFailed(() => {
      if (performance.now() - shownAt < QUIET_MS) return;
      shownAt = performance.now();
      toast({ title: t('settings.storage_failed'), type: 'error' });
    });
    // oxlint-disable-next-line exhaustive-deps
  }, [t]);

  return null;
}
