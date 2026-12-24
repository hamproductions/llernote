import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaGear } from 'react-icons/fa6';
import { IconButton } from '~/components/ui/icon-button';

const SettingsDialogs = lazy(() =>
  import('./SettingsDialogs').then((module) => ({ default: module.SettingsDialogs }))
);

export function SettingsMenu() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  return (
    <>
      <IconButton
        aria-label={t('settings.title')}
        title={t('settings.title')}
        variant="ghost"
        size="sm"
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
      >
        <FaGear />
      </IconButton>
      {mounted && (
        <Suspense fallback={null}>
          <SettingsDialogs open={open} setOpen={setOpen} />
        </Suspense>
      )}
    </>
  );
}
