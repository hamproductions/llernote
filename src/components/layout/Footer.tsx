import { useTranslation } from 'react-i18next';
import buildInfo from '../../../data/build-info.json';
import { Link } from '../ui/link';
import { Text } from '../ui/text';
import { Version } from '../utils/Version';
import { Stack, Wrap, HStack } from 'styled-system/jsx';

export function Footer() {
  const { t, i18n } = useTranslation();

  const formattedDate = new Date(buildInfo.lastUpdated).toLocaleDateString(i18n.language, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <Stack
      as="footer"
      gap="1"
      justifyContent="center"
      w="full"
      py="4"
      px="4"
      textAlign="center"
      bgColor="bg.muted"
    >
      <Wrap columnGap="4" rowGap="1" justifyContent="center" w="full">
        <Text>
          {t('footer.created_by')}{' '}
          <Link href="https://ham-san.net/namecard" target="_blank">
            ハムP
          </Link>
        </Text>
        <Text>{t('footer.footer_text')}</Text>
      </Wrap>
      <Wrap gap="1" justifyContent="center" alignItems="center" w="full">
        <Text>{t('footer.source_code')}</Text>
        <Link href="https://github.com/hamproductions/llernote" target="_blank">
          GitHub
        </Link>
        <HStack>
          <Version format="version" />
          <Text suppressHydrationWarning color="fg.muted" fontSize="xs">
            {t('footer.data_updated', { date: formattedDate })}
          </Text>
        </HStack>
      </Wrap>
    </Stack>
  );
}
