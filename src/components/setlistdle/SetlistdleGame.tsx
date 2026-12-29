import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FaArrowDown, FaArrowUp, FaLightbulb, FaShareNodes, FaShuffle } from 'react-icons/fa6';
import { Box, Center, Grid, HStack, Stack, Wrap } from 'styled-system/jsx';
import { Heading } from '~/components/ui/heading';
import { Text } from '~/components/ui/text';
import { Button } from '~/components/ui/button';
import { Badge } from '~/components/ui/badge';
import { SetlistBar } from '~/components/setlist/SetlistBar';
import { sectionsOf } from '~/utils/setlist-flow';
import { LIVE_CATS } from '~/utils/live-cat';
import { sortedPerformances } from '~/data/core';
import { useVenueById } from '~/hooks/useData';
import { useAllSetlists } from '~/hooks/useSetlists';
import { useSongById } from '~/hooks/useSongData';
import { useDetail } from '~/components/detail/DetailStack';
import { useLocalStorage } from '~/hooks/useLocalStorage';
import { GuessInput } from '~/components/game/GuessInput';
import { SERIES_ALIAS } from '~/utils/series-alias';
import { localizedName } from '~/utils/names';
import { useAbbreviations } from '~/hooks/useAbbreviations';
import { useToday } from '~/hooks/useToday';
import { todayString } from '~/utils/today';
import {
  answerPool,
  ATTR_ORDER,
  buildHints,
  buildPool,
  buildShareText,
  compareFacts,
  dailyAnswer,
  dailyIndex,
  dayNumber,
  EMPTY_STATS,
  factsOf,
  HINT_TIERS,
  MAX_GUESSES,
  recordResult,
  type AttrResult,
  type Cmp,
  type GuessResult,
  type PoolEntry,
  type Stats
} from '~/game/setlistdle';
import type { Performance, Setlist, SetlistItem } from '~/types';

const TILE: Record<Cmp, { bg: string; fg: string }> = {
  hit: { bg: '#15803d', fg: '#ffffff' },
  partial: { bg: '#a16207', fg: '#ffffff' },
  miss: { bg: '#3f3f46', fg: '#d4d4d8' }
};
const GLYPH: Record<Cmp, string> = { hit: '✓', partial: '~', miss: '✕' };

const LEGEND = [
  { key: 'main', color: 'var(--colors-accent-default)' },
  { key: 'encore', color: 'var(--colors-accent-7)' },
  { key: 'mc', color: '#f59e0b' },
  { key: 'vtr', color: '#a855f7' }
] as const;

const KEYFRAMES = `
@keyframes sdlePop{0%{transform:scale(.6);opacity:0}55%{transform:scale(1.08)}100%{transform:scale(1);opacity:1}}
@keyframes sdleRise{from{transform:translateY(10px);opacity:0}to{transform:translateY(0);opacity:1}}
@keyframes sdleGlow{0%,100%{box-shadow:0 0 26px rgba(228,0,127,.18)}50%{box-shadow:0 0 48px rgba(228,0,127,.34)}}
@keyframes sdleWin{0%{box-shadow:0 0 0 rgba(22,163,74,0)}40%{box-shadow:0 0 60px rgba(22,163,74,.55)}100%{box-shadow:0 0 30px rgba(22,163,74,.28)}}`;

type Round = {
  mode: 'daily' | 'practice';
  targetId: string;
  guesses: string[];
  tier: number;
  status: 'playing' | 'won' | 'lost';
};

const seriesAlias = (p: Performance) =>
  p.seriesIds.map((id) => SERIES_ALIAS[id] ?? id).join(' · ') || '—';
function Tile({
  label,
  result,
  value,
  col
}: {
  label: string;
  result: AttrResult;
  value: ReactNode;
  col: number;
}) {
  const c = TILE[result.status];
  return (
    <Stack
      style={{
        background: c.bg,
        color: c.fg,
        animation: 'sdlePop .4s ease both',
        animationDelay: `${col * 0.06}s`
      }}
      position="relative"
      gap="0.5"
      justifyContent="center"
      alignItems="center"
      borderRadius="l2"
      minH={{ base: '16', md: '20' }}
      py="1.5"
      px="1"
      textAlign="center"
    >
      <Box position="absolute" top="1" right="1.5" fontSize="2xs" fontWeight="bold" opacity={0.85}>
        {GLYPH[result.status]}
      </Box>
      <Text
        fontSize="2xs"
        fontWeight="bold"
        letterSpacing="wide"
        textTransform="uppercase"
        opacity={0.8}
      >
        {label}
      </Text>
      <HStack gap="1" justifyContent="center" alignItems="center" maxW="full">
        <Box minW="0" fontSize={{ base: 'sm', md: 'md' }} fontWeight="bold" lineHeight="1.1">
          {value}
        </Box>
        {result.dir && (
          <Box flexShrink={0} fontSize={{ base: 'sm', md: 'md' }}>
            {result.dir === 'up' ? <FaArrowUp /> : <FaArrowDown />}
          </Box>
        )}
      </HStack>
    </Stack>
  );
}

export function SetlistdleGame() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const setlists = useAllSetlists();
  const songById = useSongById();
  const venueById = useVenueById();
  const { openEvent } = useDetail();

  const today = useToday();
  const [day, setDay] = useState<string>();

  const catsSet = useMemo(() => new Set<string>(LIVE_CATS), []);

  const pool = useMemo<PoolEntry[]>(
    () => buildPool(sortedPerformances, setlists, catsSet),
    [setlists, catsSet]
  );
  const answers = useMemo(() => answerPool(pool), [pool]);
  const byId = useMemo(() => new Map(pool.map((e) => [e.performance.id, e])), [pool]);
  const { eventAliases } = useAbbreviations();
  const guessItems = useMemo(
    () =>
      pool.map((e) => ({
        id: e.performance.id,
        aliases: eventAliases(e.performance.eventId),
        name: e.performance.performanceName
          ? `${e.performance.tourName} ${e.performance.performanceName}`
          : e.performance.tourName,
        sub: [e.performance.date, e.performance.venue].filter(Boolean).join(' · '),
        tag: `#${e.number}`
      })),
    [pool, eventAliases]
  );
  const regionOf = useMemo(
    () => (p: Performance) => (p.venueId ? venueById.get(p.venueId)?.region : undefined),
    [venueById]
  );

  const seededDailyTargetId = useMemo(
    () => (day ? (dailyAnswer(day, answers)?.performance.id ?? '') : ''),
    [day, answers]
  );

  const [stored, setStored] = useLocalStorage<Round>('llernote-setlistdle-v2');
  const [storedDate, setStoredDate] = useLocalStorage<string>('llernote-setlistdle-date-v2');
  const [stats, setStats] = useLocalStorage<Stats>('llernote-setlistdle-stats-v1', EMPTY_STATS);
  const [practice, setPractice] = useState<Round>();

  useEffect(() => {
    const isUnfinished = stored?.status === 'playing' && stored.guesses.length > 0;
    if (day && storedDate === day && isUnfinished) return;
    setDay(todayString());
    // oxlint-disable-next-line exhaustive-deps
  }, [today, storedDate]);

  const dailyTargetId =
    storedDate === day &&
    stored &&
    answers.some((entry) => entry.performance.id === stored.targetId)
      ? stored.targetId
      : seededDailyTargetId;

  useEffect(() => {
    if (!day || !dailyTargetId) return;
    if (storedDate !== day || !stored || stored.targetId !== dailyTargetId) {
      setStoredDate(day);
      setStored({
        mode: 'daily',
        targetId: dailyTargetId,
        guesses: [],
        tier: 0,
        status: 'playing'
      });
    }
    // oxlint-disable-next-line exhaustive-deps
  }, [day, dailyTargetId]);

  const round: Round | undefined =
    practice ?? (stored && stored.targetId === dailyTargetId ? stored : undefined);
  const setRound = (next: Round) => (practice ? setPractice(next) : setStored(next));

  const targetEntry = round ? byId.get(round.targetId) : undefined;
  const ready = Boolean(day && answers.length && round && targetEntry);

  const targetFacts = useMemo(
    () =>
      targetEntry ? factsOf(targetEntry.performance, targetEntry.setlist, regionOf) : undefined,
    [targetEntry, regionOf]
  );

  const songName = useMemo(
    () => (it: SetlistItem) => {
      if (it.songId) {
        const s = songById.get(it.songId);
        if (s) return localizedName(lang, s.name, s.englishName);
      }
      return it.customSongName ?? it.title ?? '?';
    },
    [songById, lang]
  );
  const hints = targetEntry ? buildHints(targetEntry.setlist, songName) : undefined;
  const results: GuessResult[] = useMemo(() => {
    if (!round || !targetFacts) return [];
    return round.guesses
      .map((id) => {
        const e = byId.get(id);
        return e ? compareFacts(factsOf(e.performance, e.setlist, regionOf), targetFacts) : null;
      })
      .filter((r): r is GuessResult => r !== null);
  }, [round, targetFacts, byId, regionOf]);

  const submitGuess = (id: string) => {
    if (!round || !targetEntry || round.status !== 'playing' || round.guesses.includes(id)) return;
    const guesses = [...round.guesses, id];
    const correct = id === round.targetId;
    const wrong = guesses.length - (correct ? 1 : 0);
    const status: Round['status'] = correct
      ? 'won'
      : guesses.length >= MAX_GUESSES
        ? 'lost'
        : 'playing';
    const tier = correct ? round.tier : Math.min(HINT_TIERS.length, Math.max(round.tier, wrong));
    setRound({ ...round, guesses, tier, status });
    if (
      status !== 'playing' &&
      round.mode === 'daily' &&
      stored?.status === 'playing' &&
      day &&
      (stats?.lastPlayedDate ?? '') < day
    ) {
      setStats(recordResult(stats ?? EMPTY_STATS, day, status === 'won'));
    }
  };

  const revealHint = () => {
    if (!round || round.status !== 'playing') return;
    setRound({ ...round, tier: Math.min(HINT_TIERS.length, round.tier + 1) });
  };

  const startPractice = () => {
    if (!answers.length) return;
    const salt = `#p${(practice?.guesses.length ?? 0) + Math.floor(Date.now() % 9973)}`;
    const idx = dailyIndex(today, answers.length, salt);
    setPractice({
      mode: 'practice',
      targetId: answers[idx].performance.id,
      guesses: [],
      tier: 0,
      status: 'playing'
    });
  };

  if (!ready || !round || !targetEntry || !targetFacts) {
    const empty = Boolean(day && Object.keys(setlists).length > 0 && answers.length === 0);
    return (
      <Stack gap="4" maxW="4xl" mx="auto">
        <Center py="20">
          <Text color="fg.muted">
            {empty ? t('setlistdle.empty_pool') : t('setlistdle.loading')}
          </Text>
        </Center>
      </Stack>
    );
  }

  const finished = round.status !== 'playing';
  const won = round.status === 'won';
  const puzzleNumber = day ? dayNumber(day) : 0;
  const backToDaily = practice
    ? () => setPractice(undefined)
    : day !== today
      ? () => setDay(today)
      : undefined;
  const tier = finished ? HINT_TIERS.length : round.tier;

  const valueFor = (p: Performance, e: PoolEntry, key: (typeof ATTR_ORDER)[number]): ReactNode => {
    if (key === 'series') return <Text lineClamp={2}>{seriesAlias(p)}</Text>;
    if (key === 'year') return p.date.slice(0, 4);
    if (key === 'songs') return factsOf(e.performance, e.setlist, regionOf).songCount;
    if (key === 'category') return t(`setlistdle.cat_${p.category}`);
    if (key === 'tourType') return p.tourType ?? '—';
    if (key === 'region') return <Text lineClamp={1}>{regionOf(p) ?? '—'}</Text>;
    if (key === 'encores') return factsOf(e.performance, e.setlist, regionOf).encoreCount;
    return factsOf(e.performance, e.setlist, regionOf).songCount;
  };

  return (
    <Stack gap="4" w="full" minW="0" maxW="4xl" mx="auto">
      <style dangerouslySetInnerHTML={{ __html: KEYFRAMES }} />

      <HStack gap="2" justifyContent="space-between" alignItems="center" flexWrap="wrap">
        <HStack gap="2" alignItems="baseline">
          <Heading
            as="h1"
            textStyle="display"
            style={{
              background: 'linear-gradient(92deg, #e4007f 10%, #ff7a00 45%, #00a0e0 90%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}
            fontSize={{ base: '2xl', md: '3xl' }}
            lineHeight="1"
          >
            SetlistDle
          </Heading>
          <Badge
            size="sm"
            variant="solid"
            colorPalette={round.mode === 'practice' ? 'amber' : 'accent'}
          >
            {round.mode === 'practice' ? t('setlistdle.practice') : `#${puzzleNumber}`}
          </Badge>
          {!finished && !practice && backToDaily && (
            <Button size="xs" variant="outline" onClick={backToDaily}>
              {t('setlistdle.back_to_daily')}
            </Button>
          )}
        </HStack>
        <HStack gap="1.5">
          {Array.from({ length: MAX_GUESSES }, (_, i) => (
            <Box
              key={i}
              borderRadius="full"
              w="3"
              h="3"
              bgColor={
                i < round.guesses.length
                  ? won && i === round.guesses.length - 1
                    ? '#16a34a'
                    : 'accent.default'
                  : 'accent.a4'
              }
            />
          ))}
        </HStack>
      </HStack>

      <Stack
        gap="2.5"
        borderColor="accent.a5"
        borderRadius="l3"
        borderWidth="1px"
        p={{ base: '3', md: '4' }}
        bgGradient="to-b"
        gradientFrom="accent.a2"
        gradientTo="transparent"
      >
        <HStack justifyContent="space-between" alignItems="center">
          <Text color="fg.subtle" fontSize="xs" fontWeight="bold" letterSpacing="wide">
            {finished ? `#${targetEntry.number}` : '#??'} ·{' '}
            {t('setlistdle.pool_size', { count: pool.length })}
          </Text>
          {finished ? (
            <Text color="accent.default" fontSize="xs" fontWeight="bold">
              {targetFacts.year}
            </Text>
          ) : (
            <Button
              size="xs"
              variant="subtle"
              onClick={revealHint}
              disabled={round.tier >= HINT_TIERS.length}
            >
              <FaLightbulb />
              {round.tier >= HINT_TIERS.length
                ? t('setlistdle.hints_done')
                : t('setlistdle.reveal_hint_n', { n: round.tier, total: HINT_TIERS.length })}
            </Button>
          )}
        </HStack>
        <Box
          style={{
            animation: won
              ? 'sdleWin 1.2s ease both'
              : finished
                ? undefined
                : 'sdleGlow 3s ease-in-out infinite'
          }}
          borderRadius="l2"
        >
          <SetlistBar setlist={targetEntry.setlist} masked gap="2px" h={{ base: '10', md: '12' }} />
        </Box>
        <Wrap gap="2.5" justify="center">
          {LEGEND.map((l) => (
            <HStack key={l.key} gap="1">
              <Box style={{ background: l.color }} borderRadius="full" w="2.5" h="2.5" />
              <Text color="fg.muted" fontSize="2xs">
                {t(`setlistdle.legend_${l.key}`)}
              </Text>
            </HStack>
          ))}
        </Wrap>
        {tier >= 1 && (
          <Stack gap="1" borderRadius="l2" p="2" bgColor="bg.subtle">
            <Text color="fg.subtle" fontSize="2xs" fontWeight="bold">
              {t('setlistdle.hint_counts_title')}
            </Text>
            <Text fontSize="sm">
              {t('setlistdle.hint_main', { count: hints!.sectionCounts.main })} ·{' '}
              {t('setlistdle.hint_encore', { count: hints!.sectionCounts.encore })} ·{' '}
              {t('setlistdle.hint_w_encore', { count: hints!.sectionCounts.wEncore })} ·{' '}
              {t('setlistdle.hint_mc', { count: hints!.sectionCounts.mc })}
            </Text>
          </Stack>
        )}
        {tier >= 2 && (
          <Stack gap="1" borderRadius="l2" p="2" bgColor="bg.subtle">
            <Text color="fg.subtle" fontSize="2xs" fontWeight="bold">
              {t('setlistdle.hint_mc_title')}
            </Text>
            {hints!.mcContents.map((content, i) => (
              <Text key={`${i}-${content}`} fontSize="sm">
                {content}
              </Text>
            ))}
          </Stack>
        )}
        {tier >= 3 && (
          <SetlistReveal
            setlist={targetEntry.setlist}
            songName={songName}
            tier={tier}
            finished={finished}
          />
        )}
      </Stack>

      {!finished && (
        <Stack gap="2">
          <GuessInput
            items={guessItems}
            excluded={round.guesses}
            placeholder={t('setlistdle.placeholder')}
            emptyLabel={t('setlistdle.no_match')}
            lang={lang}
            onGuess={submitGuess}
          />
          <Text color="fg.muted" fontSize="xs" textAlign="center">
            {t('setlistdle.how_to_play', { count: MAX_GUESSES })} · {t('setlistdle.key_line')}
          </Text>
        </Stack>
      )}

      {finished && (
        <ResultBanner
          won={won}
          entry={targetEntry}
          guessCount={round.guesses.length}
          stats={round.mode === 'daily' ? stats : undefined}
          share={() => buildShareText(puzzleNumber, results, won, MAX_GUESSES, round.mode)}
          onView={() => openEvent(targetEntry.performance.id)}
          onPractice={startPractice}
          onBackToDaily={backToDaily}
        />
      )}

      {results.length > 0 && (
        <Stack gap="2">
          {results
            .map((r) => ({ r, e: byId.get(r.id)! }))
            .reverse()
            .map(({ r, e }) => (
              <Stack
                key={r.id}
                style={{ animation: 'sdleRise .25s ease both' }}
                gap="1.5"
                borderColor={r.correct ? '#16a34a' : 'border.subtle'}
                borderRadius="l2"
                borderWidth="1px"
                minW="0"
                p="2"
                bgColor="bg.subtle"
              >
                <HStack gap="2">
                  <Text fontSize="sm" fontWeight="bold" lineClamp={1}>
                    {e.performance.performanceName
                      ? `${e.performance.tourName} ${e.performance.performanceName}`
                      : e.performance.tourName}
                  </Text>
                  <Text flexShrink={0} ml="auto" color="fg.subtle" fontSize="xs">
                    #{e.number}
                  </Text>
                </HStack>
                <Grid
                  gap="1.5"
                  gridTemplateColumns={{
                    base: 'repeat(7, minmax(5rem, 1fr))',
                    md: 'repeat(7, 1fr)'
                  }}
                  w="full"
                  minW="0"
                  overflowX="auto"
                >
                  {ATTR_ORDER.map((key, col) => (
                    <Tile
                      key={key}
                      col={col}
                      label={t(`setlistdle.cap_${key}`)}
                      result={r[key]}
                      value={valueFor(e.performance, e, key)}
                    />
                  ))}
                </Grid>
              </Stack>
            ))}
        </Stack>
      )}
    </Stack>
  );
}

const SKEL = ['58%', '74%', '46%', '66%', '80%', '52%'];

type RevealRow = {
  id: string;
  isSong: boolean;
  color: string;
  ordinal: number;
  revealed: boolean;
  label: string;
  tag: string;
  header: string;
  skel: string;
};

const revealRows = (
  setlist: Setlist,
  songName: (it: SetlistItem) => string,
  tier: number,
  finished: boolean,
  mainLabel: string,
  encoreLabel: string
): RevealRow[] => {
  const items = setlist.items;
  const secType = Array.from({ length: items.length }, () => 'main');
  for (const s of sectionsOf(setlist))
    for (let i = s.startIndex; i <= s.endIndex && i < secType.length; i++) secType[i] = s.type;
  const rows: RevealRow[] = [];
  let song = -1;
  let lastSec = '';
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const isSong = it.type === 'song' && !!it.songId;
    const isEnc = secType[i] === 'encore';
    if (isSong) song += 1;
    const secName = isEnc ? encoreLabel : mainLabel;
    const header = isSong && secName !== lastSec ? secName : '';
    if (isSong) lastSec = secName;
    rows.push({
      id: it.id,
      isSong,
      color:
        it.type === 'mc'
          ? '#f59e0b'
          : it.type === 'vtr'
            ? '#a855f7'
            : isEnc
              ? 'var(--colors-accent-7)'
              : 'var(--colors-accent-default)',
      ordinal: song,
      revealed: finished || (isSong ? tier >= 4 || (tier >= 3 && song === 0) : tier >= 2),
      label: isSong
        ? songName(it)
        : [it.title, it.remarks].filter(Boolean).join(' — ') || it.type.toUpperCase(),
      tag: it.type === 'vtr' ? 'VTR' : it.type === 'mc' ? 'MC' : 'TALK',
      header,
      skel: SKEL[i % SKEL.length]
    });
  }
  return rows;
};

function SetlistReveal({
  setlist,
  songName,
  tier,
  finished
}: {
  setlist: Setlist;
  songName: (it: SetlistItem) => string;
  tier: number;
  finished: boolean;
}) {
  const { t } = useTranslation();
  const rows = revealRows(
    setlist,
    songName,
    tier,
    finished,
    t('setlistdle.legend_main'),
    t('setlistdle.legend_encore')
  );
  return (
    <Stack
      gap="0"
      borderColor="border.subtle"
      borderRadius="l2"
      borderWidth="1px"
      overflow="hidden"
    >
      {rows.map(({ id, isSong, color, ordinal, revealed, label, tag, header, skel }) => (
        <Box key={id}>
          {header && (
            <Text
              px="3"
              pt="2.5"
              pb="0.5"
              color="fg.subtle"
              fontSize="2xs"
              fontWeight="bold"
              letterSpacing="wider"
              textTransform="uppercase"
              bgColor="bg.subtle"
            >
              {header}
            </Text>
          )}
          <HStack
            gap="2.5"
            borderColor="border.subtle"
            borderBottomWidth="1px"
            py="2"
            px="3"
            bgColor={isSong ? undefined : 'bg.subtle'}
          >
            <Box
              style={{ background: color }}
              flexShrink={0}
              alignSelf="stretch"
              borderRadius="full"
              w="1"
            />
            <Text
              flexShrink={0}
              w="6"
              color="fg.subtle"
              fontSize="sm"
              fontVariantNumeric="tabular-nums"
              textAlign="right"
            >
              {isSong ? String(ordinal + 1).padStart(2, '0') : ''}
            </Text>
            {!isSong && (
              <Badge size="sm" variant="subtle" flexShrink={0}>
                {tag}
              </Badge>
            )}
            {revealed ? (
              <Text
                color={isSong ? 'fg.default' : 'fg.muted'}
                fontSize={{ base: 'sm', md: 'md' }}
                fontWeight={isSong ? 'semibold' : 'normal'}
                lineClamp={2}
              >
                {label}
              </Text>
            ) : (
              <Box
                style={{ width: skel }}
                borderRadius="full"
                h="3.5"
                bgColor="border.emphasized"
              />
            )}
          </HStack>
        </Box>
      ))}
    </Stack>
  );
}

function ResultBanner({
  won,
  entry,
  guessCount,
  stats,
  share,
  onView,
  onPractice,
  onBackToDaily
}: {
  won: boolean;
  entry: PoolEntry;
  guessCount: number;
  stats?: Stats | null;
  share: () => string;
  onView: () => void;
  onPractice: () => void;
  onBackToDaily?: () => void;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const p = entry.performance;
  const doShare = () => {
    void navigator.clipboard?.writeText(share()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };
  return (
    <Stack
      gap="3"
      alignItems="center"
      borderColor={won ? '#16a34a' : 'accent.a6'}
      borderRadius="l3"
      borderWidth="1px"
      p="5"
      textAlign="center"
      bgGradient="to-b"
      gradientFrom={won ? 'rgba(22,163,74,0.16)' : 'accent.a3'}
      gradientTo="transparent"
    >
      <Text fontSize="3xl">{won ? '🎉' : '🫥'}</Text>
      <Heading fontSize="xl">
        {won ? t('setlistdle.won_title', { count: guessCount }) : t('setlistdle.lost_title')}
      </Heading>
      <Stack gap="0.5">
        <Text color="fg.subtle" fontSize="xs">
          {t('setlistdle.answer_was')}
        </Text>
        <Text fontWeight="bold">
          {p.performanceName ? `${p.tourName} ${p.performanceName}` : p.tourName}
        </Text>
        <Text color="fg.muted" fontSize="sm">
          {[p.date, p.venue].filter(Boolean).join(' · ')}
        </Text>
      </Stack>
      {stats && (stats.played > 0 || won) && (
        <Wrap gap="4" justify="center">
          <StatPill
            label={t('setlistdle.stat_streak')}
            value={stats.streak >= 3 ? `🔥${stats.streak}` : stats.streak}
          />
          <StatPill label={t('setlistdle.stat_max')} value={stats.max} />
          <StatPill
            label={t('setlistdle.stat_winrate')}
            value={stats.played ? `${Math.round((stats.wins / stats.played) * 100)}%` : '—'}
          />
        </Wrap>
      )}
      <Wrap gap="2" justify="center">
        <Button size="sm" onClick={doShare}>
          <FaShareNodes />
          {copied ? t('setlistdle.copied') : t('setlistdle.share')}
        </Button>
        <Button size="sm" variant="outline" onClick={onView}>
          {t('setlistdle.view_event')}
        </Button>
        <Button size="sm" variant="subtle" onClick={onPractice}>
          <FaShuffle />
          {t('setlistdle.play_random')}
        </Button>
        {onBackToDaily && (
          <Button size="sm" variant="ghost" onClick={onBackToDaily}>
            {t('setlistdle.back_to_daily')}
          </Button>
        )}
      </Wrap>
    </Stack>
  );
}

function StatPill({ label, value }: { label: string; value: string | number }) {
  return (
    <Stack gap="0" alignItems="center">
      <Text textStyle="display" fontSize="2xl" fontWeight="bold" lineHeight="1">
        {value}
      </Text>
      <Text color="fg.muted" fontSize="2xs">
        {label}
      </Text>
    </Stack>
  );
}
