import { useTranslation } from 'react-i18next';
import { usePageContext } from 'vike-react/usePageContext';
import { Center, Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Text } from '~/components/ui/text';
import { toAppUrl } from '~/utils/url';

export default function Page() {
  const { t } = useTranslation();
  const { is404 } = usePageContext();
  return (
    <Center minH="50vh">
      <Stack gap="4" alignItems="center" textAlign="center">
        <Text fontSize="4xl" fontWeight="bold" lineHeight="1">
          {is404 ? '404' : '500'}
        </Text>
        <Text as="h1" fontSize="lg" fontWeight="bold">
          {is404 ? t('error_page.not_found') : t('error_page.title')}
        </Text>
        {is404 ? (
          <Button asChild size="sm">
            <a href={toAppUrl('/')}>{t('error_page.home')}</a>
          </Button>
        ) : (
          <>
            <Text color="fg.muted">{t('error_page.text')}</Text>
            <Button size="sm" onClick={() => window.location.reload()}>
              {t('error_page.reload')}
            </Button>
          </>
        )}
      </Stack>
    </Center>
  );
}
