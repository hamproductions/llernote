import { useTranslation } from 'react-i18next';
import { FaMoon, FaSun } from 'react-icons/fa6';
import { IconButton } from '../ui/icon-button';
import { useColorModeContext } from '~/context/ColorModeContext';

export function ColorModeToggle() {
  const { t } = useTranslation();
  const { colorMode, setColorMode } = useColorModeContext();
  const label = t(colorMode === 'dark' ? 'common.use_light_mode' : 'common.use_dark_mode');
  return (
    <IconButton
      variant="ghost"
      size="sm"
      aria-label={label}
      title={label}
      onClick={() => setColorMode?.(colorMode === 'dark' ? 'light' : 'dark')}
    >
      {colorMode === 'dark' ? <FaMoon /> : <FaSun />}
    </IconButton>
  );
}
