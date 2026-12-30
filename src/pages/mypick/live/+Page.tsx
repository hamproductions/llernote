import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaMusic, FaPlus } from 'react-icons/fa6';
import { HStack, Stack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Text } from '~/components/ui/text';
import { Metadata } from '~/components/layout/Metadata';
import { PickDialog, type PickItem } from '~/components/mypick/PickDialog';
import { LivePickerDialog } from '~/components/mypick/LivePickerDialog';
import { LiveMyPickBoard, type BoardCard } from '~/components/mypick/LiveMyPickBoard';
import { EXPORT_BG } from '~/components/mypick/mypick-theme';
import { performanceById } from '~/data/core';
import { useSeriesById } from '~/hooks/useData';
import { useArtistById } from '~/hooks/useArtists';
import { useAllSetlists } from '~/hooks/useSetlists';
import { useSongById } from '~/hooks/useSongData';
import { useLocalStorage } from '~/hooks/useLocalStorage';
import { useToaster } from '~/context/ToasterContext';
import { localizedName } from '~/utils/names';
import { getPicUrl } from '~/utils/assets';
import { hasSongThumb } from '~/utils/song-thumbs';
import { songArtistIds } from '~/utils/mypick-options';
import { downloadElementAsImage } from '~/utils/share';
import { shortLiveBoard } from '~/utils/mypick-live-export';
import { useAbbreviatedExport, useAbbreviations } from '~/hooks/useAbbreviations';
import { LiveMyPickActions } from '~/components/mypick/LiveMyPickActions';
import { OffscreenStage, useOffscreenCapture } from '~/components/export/useOffscreenCapture';
import { hasLivePicks, statePerformanceIds, liveHeader } from '~/utils/mypick-live';
import {
  BUILTIN_AWARDS,
  buildUnitGroups,
  createEmptyLiveState,
  getLiveCostumesForPerformances,
  getLiveSongEntriesForPerformances
} from '~/utils/mypick-live';
import { encodeMyPickLive, myPickLiveShareUrl } from '~/utils/mypick-live-share';
import type { Performance, Song } from '~/types';
import type { ShortNames } from '~/utils/abbreviations';
import type { MyPickLiveState, MyPickValue } from '~/types/mypick-live';
import { isEnter } from '~/utils/keyboard';

type PickTarget =
  | { kind: 'award'; awardKey: string; slotKind: 'song' | 'costume'; label: string }
  | { kind: 'unit'; artistId: string; label: string };

const STORAGE_KEY = 'mypick-live-state';

export default function Page() {
  const { t, i18n } = useTranslation();
  const { toast } = useToaster();
  const songById = useSongById();
  const artistById = useArtistById();
  const seriesById = useSeriesById();
  const setlists = useAllSetlists();

  const [state, setState] = useLocalStorage<MyPickLiveState>(STORAGE_KEY);
  const [livePickerOpen, setLivePickerOpen] = useState(false);
  const [pickTarget, setPickTarget] = useState<PickTarget | null>(null);
  const [newAwardLabel, setNewAwardLabel] = useState('');
  const { songAliases } = useAbbreviations();
  const exportNames = useAbbreviatedExport();
  const { visibleRef, cloneRef, cloneWidth, target } = useOffscreenCapture(exportNames.abbreviate);
  const [exporting, setExporting] = useState(false);
  const lastPickTargetRef = useRef<PickTarget | null>(null);

  const performanceIdsKey = statePerformanceIds(state).join(',');
  const performanceIds = useMemo(
    () => (performanceIdsKey ? performanceIdsKey.split(',') : []),
    [performanceIdsKey]
  );
  const performances = useMemo(
    () => performanceIds.map((id) => performanceById.get(id)).filter((p): p is Performance => !!p),
    [performanceIds]
  );

  const seriesColor = (ids?: (string | number)[]): string | undefined => {
    const id = ids?.[0];
    return id === undefined ? undefined : seriesById.get(String(id))?.color;
  };

  const entries = useMemo(
    () => getLiveSongEntriesForPerformances(performanceIds, setlists, songById),
    [performanceIds, setlists, songById]
  );
  const unitGroups = useMemo(() => buildUnitGroups(entries, artistById), [entries, artistById]);
  const costumes = useMemo(() => getLiveCostumesForPerformances(performanceIds), [performanceIds]);

  // Normalized current state (migrates the legacy single-performance shape).
  const liveState: MyPickLiveState | null = state
    ? {
        performanceIds,
        awards: state.awards ?? {},
        unitPicks: state.unitPicks ?? {},
        customAwards: state.customAwards ?? []
      }
    : null;

  const artistLabel = (artistId: string, short?: ShortNames) => {
    const artist = artistById.get(artistId);
    if (!artist) return undefined;
    const label = localizedName(i18n.language, artist.name, artist.englishName);
    return short?.name(artist.name, label) ?? label;
  };

  const songSub = (song: Song, short?: ShortNames): string =>
    songArtistIds(song, artistById)
      .map((id) => artistLabel(id, short))
      .filter(Boolean)
      .join('・');

  const songImage = (song: Song): string | undefined =>
    hasSongThumb(song.id) ? getPicUrl(song.id, 'thumbnail') : undefined;

  const toSongOption = (song: Song): PickItem => ({
    id: song.id,
    aliases: songAliases(song.id),
    label: localizedName(i18n.language, song.name, song.englishName),
    sub: songSub(song),
    image: songImage(song),
    englishName: song.englishName,
    phoneticName: song.phoneticName
  });

  const songOptions = useMemo(
    () => entries.map((entry) => toSongOption(entry.song)),
    // oxlint-disable-next-line exhaustive-deps
    [entries, artistById, i18n.language, songAliases]
  );
  const costumeOptions = useMemo<PickItem[]>(
    () =>
      costumes.map((c) => ({
        id: c.id,
        label: c.name,
        sub: c.songName,
        image: c.image,
        aliases: c.songId ? songAliases(c.songId) : []
      })),
    [costumes, songAliases]
  );

  const resolvePicked = (value: MyPickValue | undefined): BoardCard['picked'] | undefined => {
    if (!value) return undefined;
    if (value.type === 'costume') {
      const costume = costumes.find((c) => c.id === value.id);
      return costume
        ? { name: costume.name, sub: costume.songName, image: costume.image }
        : undefined;
    }
    const song = songById.get(value.id);
    if (!song) return undefined;
    return {
      name: localizedName(i18n.language, song.name, song.englishName),
      sub: songSub(song),
      image: songImage(song)
    };
  };

  const awardCards: BoardCard[] = [
    ...BUILTIN_AWARDS.map((award) => ({
      id: `award:${award.key}`,
      label: t(`mypick_live.awards.${award.key}` as 'mypick_live.awards.best_song'),
      picked: resolvePicked(liveState?.awards[award.key]),
      hint:
        award.kind === 'costume' && costumes.length === 0
          ? t('mypick_live.costume_fallback_hint')
          : undefined
    })),
    ...(liveState?.customAwards ?? []).map((award) => ({
      id: `award:${award.id}`,
      label: award.label,
      removable: true,
      picked: resolvePicked(liveState?.awards[award.id])
    }))
  ];

  const unitCards: BoardCard[] = unitGroups.map((group) => {
    const pickedId = liveState?.unitPicks[group.artist.id];
    const song = pickedId ? songById.get(pickedId) : undefined;
    return {
      id: `unit:${group.artist.id}`,
      label: localizedName(i18n.language, group.artist.name, group.artist.englishName),
      badge: t(`mypick_live.units.kind_${group.kind}` as 'mypick_live.units.kind_group'),
      accentColor: seriesColor(group.artist.seriesIds),
      picked: song
        ? {
            name: localizedName(i18n.language, song.name, song.englishName),
            sub: songSub(song),
            image: songImage(song)
          }
        : undefined
    };
  });

  const awardSlotKind = (key: string): 'song' | 'costume' =>
    BUILTIN_AWARDS.find((a) => a.key === key)?.kind ?? 'song';

  const handleConfirmSelection = (ids: string[]) => {
    if ([...ids].sort().join(',') === [...performanceIds].sort().join(',')) return;
    // Added performances only add songs and units, so the picks still fit.
    if (liveState && performanceIds.every((id) => ids.includes(id))) {
      setState({ ...liveState, performanceIds: ids });
      return;
    }
    if (hasLivePicks(liveState) && !window.confirm(t('mypick_live.change_live_confirm'))) return;
    setState(createEmptyLiveState(ids));
  };

  const splitCardId = (cardId: string): [string, string] => [
    cardId.slice(0, cardId.indexOf(':')),
    cardId.slice(cardId.indexOf(':') + 1)
  ];

  const handlePick = (cardId: string) => {
    const [section, rawId] = splitCardId(cardId);
    if (section === 'award') {
      const builtin = BUILTIN_AWARDS.find((a) => a.key === rawId);
      const custom = liveState?.customAwards.find((a) => a.id === rawId);
      setPickTarget({
        kind: 'award',
        awardKey: rawId,
        slotKind: awardSlotKind(rawId),
        label: builtin
          ? t(`mypick_live.awards.${rawId}` as 'mypick_live.awards.best_song')
          : (custom?.label ?? '')
      });
    } else if (section === 'unit') {
      const group = unitGroups.find((g) => g.artist.id === rawId);
      setPickTarget({
        kind: 'unit',
        artistId: rawId,
        label: group
          ? localizedName(i18n.language, group.artist.name, group.artist.englishName)
          : ''
      });
    }
  };

  const handleClear = (cardId: string) => {
    if (!liveState) return;
    const [section, rawId] = splitCardId(cardId);
    if (section === 'award') {
      const awards = { ...liveState.awards };
      delete awards[rawId];
      setState({ ...liveState, awards });
    } else {
      const unitPicks = { ...liveState.unitPicks };
      delete unitPicks[rawId];
      setState({ ...liveState, unitPicks });
    }
  };

  const handleRemoveAward = (cardId: string) => {
    if (!liveState) return;
    const [, rawId] = splitCardId(cardId);
    const awards = { ...liveState.awards };
    delete awards[rawId];
    setState({
      ...liveState,
      awards,
      customAwards: liveState.customAwards.filter((a) => a.id !== rawId)
    });
  };

  const handleSelectOption = (id: string | undefined) => {
    if (!liveState || !pickTarget) return;
    if (id === undefined) {
      setPickTarget(null);
      return;
    }
    if (pickTarget.kind === 'unit') {
      setState({ ...liveState, unitPicks: { ...liveState.unitPicks, [pickTarget.artistId]: id } });
    } else {
      const useCostume = pickTarget.slotKind === 'costume' && costumes.length > 0;
      const value: MyPickValue = { type: useCostume ? 'costume' : 'song', id };
      setState({ ...liveState, awards: { ...liveState.awards, [pickTarget.awardKey]: value } });
    }
    setPickTarget(null);
  };

  const addCustomAward = () => {
    const label = newAwardLabel.trim();
    if (!label || !liveState) return;
    const id = `c_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
    setState({ ...liveState, customAwards: [...liveState.customAwards, { id, label }] });
    setNewAwardLabel('');
  };

  const handleReset = () => {
    if (!liveState) return;
    if (typeof window !== 'undefined' && !window.confirm(t('mypick_live.reset_confirm'))) return;
    setState(createEmptyLiveState(performanceIds));
  };

  const shareUrl = async () => {
    if (!liveState) return;
    const url = myPickLiveShareUrl(encodeMyPickLive(liveState));
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: t('share.copied'), type: 'success' });
    } catch {
      toast({ title: t('share.copy_failed'), type: 'error' });
    }
  };

  const downloadImage = async () => {
    const element = target();
    if (!element || exporting) return;
    setExporting(true);
    await new Promise((resolve) => setTimeout(resolve, 60));
    try {
      await downloadElementAsImage(
        element,
        `mypick-live-${performanceIds[0] ?? 'live'}.png`,
        EXPORT_BG
      );
    } finally {
      setExporting(false);
    }
  };

  // Retain the last target while the dialog animates closed so its contents stay
  // stable until it unmounts — otherwise picks briefly fall through to the full
  // song list (a "flash of all songs") as pickTarget clears.
  if (pickTarget) lastPickTargetRef.current = pickTarget;
  const activeTarget = pickTarget ?? lastPickTargetRef.current;

  const dialogItems =
    activeTarget?.kind === 'unit'
      ? (unitGroups
          .find((g) => g.artist.id === activeTarget.artistId)
          ?.entries.map((entry) => toSongOption(entry.song)) ?? [])
      : activeTarget?.slotKind === 'costume' && costumeOptions.length > 0
        ? costumeOptions
        : songOptions;

  const selectedOptionId =
    activeTarget?.kind === 'unit'
      ? liveState?.unitPicks[activeTarget.artistId]
      : activeTarget
        ? liveState?.awards[activeTarget.awardKey]?.id
        : undefined;

  const pickDialogTitle =
    activeTarget?.kind === 'unit'
      ? t('mypick_live.pick_song_for', { name: activeTarget.label })
      : activeTarget?.slotKind === 'costume' && costumeOptions.length > 0
        ? t('mypick_live.pick_costume')
        : t('mypick_live.pick_song');

  const header = liveHeader(performances);
  const liveName = header.name;
  const liveSub =
    performances.length > 1
      ? [
          header.dateLabel,
          t('mypick_live.performances_count', { count: performances.length }),
          header.venue
        ]
          .filter(Boolean)
          .join(' • ')
      : [header.dateLabel, header.venue].filter(Boolean).join(' • ') || undefined;
  const accent = seriesColor(performances[0]?.seriesIds);
  const hasLive = performanceIds.length > 0;
  const hasSongs = entries.length > 0;

  return (
    <>
      <Metadata title={`${t('mypick_live.title')} - LLerNote`} helmet />
      <Stack gap="4" w="full" color="mypick.text">
        <Stack gap="1">
          <Text as="h1" fontSize={{ base: '3xl', md: '4xl' }} fontWeight="800" lineHeight="1">
            {t('mypick_live.title')}
          </Text>
          <Text color="mypick.muted">{t('mypick_live.description')}</Text>
        </Stack>

        <HStack gap="2" flexWrap="wrap">
          <Button
            onClick={() => setLivePickerOpen(true)}
            gap="2"
            color="white"
            bgColor="accent.default"
          >
            <FaMusic /> {hasLive ? t('mypick_live.change_live') : t('mypick_live.choose_live')}
          </Button>
          {hasLive && hasSongs && (
            <LiveMyPickActions
              abbreviate={exportNames.abbreviate}
              onAbbreviateChange={exportNames.setAbbreviate}
              downloadDisabled={exporting || exportNames.pending}
              onShare={() => void shareUrl()}
              onDownload={() => void downloadImage()}
              onReset={handleReset}
            />
          )}
        </HStack>

        {!hasLive ? (
          <Stack
            gap="1"
            borderColor="mypick.border"
            borderRadius="l2"
            borderWidth="1px"
            p="8"
            textAlign="center"
            bgColor="mypick.panel"
          >
            <Text fontWeight="bold">{t('mypick_live.no_live_selected')}</Text>
            <Text color="mypick.muted" fontSize="sm">
              {t('mypick_live.no_live_hint')}
            </Text>
          </Stack>
        ) : !hasSongs ? (
          <Text color="mypick.muted">{t('mypick_live.no_songs')}</Text>
        ) : (
          <>
            <LiveMyPickBoard
              ref={visibleRef}
              liveName={liveName}
              liveSub={liveSub}
              awards={awardCards}
              units={unitCards}
              editable={!exporting || exportNames.abbreviate}
              exporting={exporting && !exportNames.abbreviate}
              onPick={handlePick}
              onClear={handleClear}
              onRemove={handleRemoveAward}
              accentColor={accent}
            />

            {cloneWidth > 0 && (
              <OffscreenStage width={cloneWidth}>
                <LiveMyPickBoard
                  ref={cloneRef}
                  {...shortLiveBoard(
                    { liveName, awards: awardCards, units: unitCards },
                    {
                      performances,
                      liveState,
                      songById,
                      costumes,
                      songSub,
                      artistLabel,
                      short: exportNames.short
                    }
                  )}
                  liveSub={liveSub}
                  exporting
                  accentColor={accent}
                />
              </OffscreenStage>
            )}

            <HStack gap="2" maxW="md">
              <Input
                value={newAwardLabel}
                onChange={(e) => setNewAwardLabel(e.target.value)}
                onKeyDown={(e: React.KeyboardEvent) => {
                  if (isEnter(e)) addCustomAward();
                }}
                aria-label={t('mypick_live.add_award_placeholder')}
                placeholder={t('mypick_live.add_award_placeholder')}
                borderColor="mypick.border"
                color="mypick.text"
                bgColor="mypick.tile"
              />
              <Button
                onClick={addCustomAward}
                variant="outline"
                disabled={!newAwardLabel.trim()}
                gap="2"
                borderColor="mypick.actionBorder"
                color="mypick.text"
                bgColor="mypick.actionMuted"
              >
                <FaPlus /> {t('mypick_live.add_award')}
              </Button>
            </HStack>
          </>
        )}
      </Stack>

      <LivePickerDialog
        open={livePickerOpen}
        onOpenChange={({ open }) => setLivePickerOpen(open)}
        initialSelectedIds={performanceIds}
        onConfirm={handleConfirmSelection}
      />

      <PickDialog
        title={pickDialogTitle}
        items={dialogItems}
        selectedIds={selectedOptionId ? [selectedOptionId] : []}
        max={1}
        open={pickTarget !== null}
        onClose={() => setPickTarget(null)}
        onChange={(ids) => handleSelectOption(ids[ids.length - 1])}
        display="tiles"
      />
    </>
  );
}
