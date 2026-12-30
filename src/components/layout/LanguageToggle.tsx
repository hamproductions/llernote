import { useTranslation } from 'react-i18next';
import { Button } from '../ui/button';
import { css, cx } from 'styled-system/css';
import { Wrap } from 'styled-system/jsx';
import type { Locale } from '~/i18n';
import { focusRing } from '~/utils/clickable';

const toggle = cx(focusRing, css({ borderRadius: 'sm', minH: '6' }));

export function LanguageToggle() {
  const { i18n } = useTranslation();

  const currentLanguage = i18n.language;
  const handleSetLocale = (locale: Locale) => {
    void i18n.changeLanguage(locale);
  };

  return (
    <Wrap gap="2" alignItems="center" flexWrap={{ lg: 'nowrap' }} whiteSpace={{ lg: 'nowrap' }}>
      <Button
        className={toggle}
        lang="en"
        variant="link"
        aria-pressed={currentLanguage === 'en'}
        data-active={currentLanguage === 'en' ? 'true' : undefined}
        onClick={() => handleSetLocale('en')}
        _active={{ fontWeight: 'bold' }}
      >
        English
      </Button>
      |
      <Button
        className={toggle}
        lang="ja"
        variant="link"
        aria-pressed={currentLanguage === 'ja'}
        onClick={() => handleSetLocale('ja')}
        data-active={currentLanguage === 'ja' ? 'true' : undefined}
        _active={{ fontWeight: 'bold' }}
      >
        日本語
      </Button>
    </Wrap>
  );
}
