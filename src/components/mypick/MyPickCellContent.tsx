import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FaMusic } from 'react-icons/fa6';
import { Box, Center, Stack } from 'styled-system/jsx';
import { EXPORT_THEME } from './mypick-theme';
import { Text } from '~/components/ui/text';
import { getLiveThumb, usePerformanceById } from '~/hooks/useData';
import { useSongById } from '~/hooks/useSongData';
import { useCharacters } from '~/hooks/useCharacterData';
import { getPicUrl } from '~/utils/assets';
import { localizedName } from '~/utils/names';
import type { ShortNames } from '~/utils/abbreviations';
import type { MyPickColumn } from '~/types/attendance';

function CellImage({
  src,
  dim = false,
  top = false
}: {
  src: string;
  dim?: boolean;
  top?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <Box
      inset="0"
      position="absolute"
      bgColor="bg.subtle"
      opacity={dim ? 0.5 : 1}
      overflow="hidden"
    >
      {failed ? (
        <Center w="full" h="full" color="fg.subtle">
          <FaMusic />
        </Center>
      ) : (
        <img
          src={src}
          alt=""
          width="200"
          height="200"
          style={{
            objectFit: 'cover',
            objectPosition: top ? 'top' : 'center',
            width: '100%',
            height: '100%'
          }}
          onError={() => setFailed(true)}
        />
      )}
    </Box>
  );
}

function Caption({
  exporting,
  lang,
  children
}: {
  exporting: boolean;
  lang?: string;
  children: ReactNode;
}) {
  return (
    <Box
      insetX="0"
      position="absolute"
      bottom="0"
      p={exporting ? '2' : { base: '1', md: '2' }}
      bgColor="black.a8"
    >
      <Text
        lang={lang}
        color="white"
        fontSize={exporting ? 'xs' : '2xs'}
        fontWeight="bold"
        textAlign="center"
        lineClamp={exporting ? 2 : 1}
        css={exporting ? undefined : { '@media (min-width: 360px)': { lineClamp: 2 } }}
      >
        {children}
      </Text>
    </Box>
  );
}

export function CellContent({
  column,
  pickedId,
  exporting = false,
  short
}: {
  column: MyPickColumn;
  pickedId: string;
  exporting?: boolean;
  short?: ShortNames;
}) {
  const { i18n } = useTranslation();
  const characters = useCharacters();
  const songById = useSongById();
  const performanceById = usePerformanceById();

  if (column.type === 'member' || (column.type === 'slot' && column.slot === 'cast')) {
    const character = characters.find((c) => c.id === pickedId);
    if (!character) return null;
    const name = localizedName(i18n.language, character.fullName, character.englishName);
    return (
      <>
        <CellImage src={getPicUrl(character.id, 'character')} top />
        <Caption exporting={exporting}>{short?.name(character.fullName, name) ?? name}</Caption>
      </>
    );
  }
  if (
    (column.type === 'year' && column.slot === 'song') ||
    (column.type === 'slot' && column.slot === 'song')
  ) {
    const song = songById.get(pickedId);
    if (!song) return null;
    const name = localizedName(i18n.language, song.name, song.englishName);
    return (
      <>
        <CellImage src={getPicUrl(song.id, 'thumbnail')} />
        <Caption exporting={exporting}>{short?.song(song) ?? name}</Caption>
      </>
    );
  }
  const performance = performanceById.get(pickedId);
  if (!performance) return null;
  const tourName = short?.event(performance) ?? performance.tourName;
  const thumb = getLiveThumb(performance);
  if (thumb) {
    return (
      <>
        <CellImage src={thumb.image} />
        <Caption exporting={exporting} lang="ja">
          {tourName}
        </Caption>
      </>
    );
  }
  return (
    <Stack
      style={exporting ? { backgroundColor: EXPORT_THEME.tile, color: '#232c4a' } : undefined}
      inset="0"
      position="absolute"
      gap={exporting ? '2' : { base: '1', md: '2' }}
      justifyContent={exporting ? 'center' : { base: 'flex-end', md: 'center' }}
      alignItems="center"
      p={exporting ? '3' : { base: '1', md: '3' }}
      pt={exporting ? '3' : { base: '6', md: '3' }}
      color={exporting ? undefined : 'mypick.text'}
      textAlign="center"
      bgColor={exporting ? undefined : 'mypick.tile'}
    >
      <Text
        lang="ja"
        style={{
          wordBreak: 'auto-phrase' as 'normal',
          color: exporting ? '#232c4a' : undefined
        }}
        minW="0"
        maxW="full"
        color={exporting ? undefined : 'mypick.text'}
        fontSize={exporting ? 'sm' : { base: '2xs', md: 'xs' }}
        fontWeight="bold"
        lineHeight={exporting ? '1.25' : { base: '1.15', md: '1.25' }}
        lineClamp={exporting ? 4 : { base: 2, md: 4 }}
        overflowWrap="anywhere"
        css={exporting ? undefined : { '@media (min-width: 380px)': { lineClamp: 3 } }}
      >
        {tourName}
      </Text>
      <Text
        display={exporting ? undefined : { base: 'none', md: 'block' }}
        color="accent.default"
        fontSize={exporting ? 'xs' : '2xs'}
        fontWeight="semibold"
        lineHeight="1"
      >
        {performance.date}
      </Text>
    </Stack>
  );
}
