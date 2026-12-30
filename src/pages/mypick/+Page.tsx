import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FaDownload,
  FaLayerGroup,
  FaLink,
  FaMusic,
  FaPen,
  FaPlus,
  FaRegCalendar,
  FaRotateLeft,
  FaUser,
  FaXTwitter,
  FaXmark
} from 'react-icons/fa6';
import { Box, Grid, HStack, Stack } from 'styled-system/jsx';
import { Text } from '~/components/ui/text';
import { Button } from '~/components/ui/button';
import { PickDialog, type PickItem } from '~/components/mypick/PickDialog';
import { MyPickGrid } from '~/components/mypick/MyPickGrid';
import { EXPORT_BG } from '~/components/mypick/mypick-theme';
import { MyPickResetDialog } from '~/components/mypick/MyPickResetDialog';
import { MyPickSlotsDialog } from '~/components/mypick/MyPickSlotsDialog';
import { Metadata } from '~/components/layout/Metadata';
import { Dialog } from '~/components/ui/dialog';
import { Field } from '~/components/ui/field';
import { IconButton } from '~/components/ui/icon-button';
import { Input } from '~/components/ui/input';
import { Tabs } from '~/components/ui/tabs';
import { useMyPick } from '~/hooks/useAttendance';
import { usePerformances, useSeries } from '~/hooks/useData';
import { useArtists } from '~/hooks/useArtists';
import { useSongs } from '~/hooks/useSongData';
import { useMyPickItems } from '~/hooks/useMyPickItems';
import { useAbbreviatedExport } from '~/hooks/useAbbreviations';
import { ImageMenu } from '~/components/export/ImageMenu';
import {
  keepMyPickInSlot,
  myPickStore,
  setMyPick,
  setMyPickCell,
  setMyPickConfig
} from '~/utils/attendance/storage';
import { localizedName } from '~/utils/names';
import { decodeMyPick, encodeMyPick, myPickShareUrl } from '~/utils/mypick-share';
import { clickable } from '~/utils/clickable';
import { cellKey, columnKey, rowKey } from '~/types/attendance';
import type { MyPick, MyPickColumn, MyPickConfig, MyPickRow } from '~/types/attendance';
import { fuzzySearch, getSearchScore, type SearchableItem } from '~/utils/search';
import { downloadElementAsImage } from '~/utils/share';
import { getMyPickColumnYears } from '~/utils/mypick-years';
import { buildArtistBuckets, type MyPickRowCategory } from '~/utils/mypick-options';
import { todayString } from '~/utils/today';
import { useToaster } from '~/context/ToasterContext';

type RowCategory = MyPickRowCategory;
type ColumnKind = 'member' | 'song' | 'event';

const DEFAULT_CONFIG: MyPickConfig = {
  rows: Array.from({ length: 8 }, (_, i) => ({ type: 'series' as const, id: String(i + 1) })),
  columns: [{ type: 'member' }, { type: 'slot', slot: 'song' }, { type: 'slot', slot: 'event' }]
};

const LEGACY_DEFAULT_CONFIG: MyPickConfig = {
  rows: Array.from({ length: 8 }, (_, i) => ({ type: 'series', id: String(i + 1) })),
  columns: [
    { type: 'slot', slot: 'cast' },
    { type: 'slot', slot: 'song' },
    { type: 'slot', slot: 'event' }
  ]
};

const sameConfig = (a: MyPickConfig, b: MyPickConfig) =>
  a.rows.map(rowKey).join('|') === b.rows.map(rowKey).join('|') &&
  a.columns.map(columnKey).join('|') === b.columns.map(columnKey).join('|');

const normalizeConfig = (config: MyPickConfig): MyPickConfig => ({
  rows: config.rows.length ? config.rows : DEFAULT_CONFIG.rows,
  columns: config.columns.length ? config.columns : DEFAULT_CONFIG.columns
});

const hasPicks = (myPick: MyPick | null) =>
  Object.values(myPick?.cells ?? {}).some((value) => value != null);

const hasOwnGrid = (myPick: MyPick | null) =>
  hasPicks(myPick) ||
  Boolean(
    myPick?.config &&
    !sameConfig(myPick.config, DEFAULT_CONFIG) &&
    !sameConfig(myPick.config, LEGACY_DEFAULT_CONFIG)
  );

export default function Page() {
  const { t, i18n } = useTranslation();
  const { toast } = useToaster();
  const { myPick } = useMyPick();
  const series = useSeries();
  const artists = useArtists();
  const songs = useSongs();
  const performances = usePerformances();
  const exportNames = useAbbreviatedExport();
  const [picking, setPicking] = useState<{ row: MyPickRow; column: MyPickColumn }>();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [addingRow, setAddingRow] = useState(false);
  const [addingColumn, setAddingColumn] = useState(false);
  const [resetting, setResetting] = useState<'values' | 'columns' | 'preset' | 'rows' | null>(null);
  const [rowCategory, setRowCategory] = useState<RowCategory>('group');
  const [pendingRowCategory, setPendingRowCategory] = useState<RowCategory>('series');
  const [rowSearch, setRowSearch] = useState('');
  const [columnKind, setColumnKind] = useState<ColumnKind>('song');
  const [columnYear, setColumnYear] = useState('');
  const [exporting, setExporting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [slotsOpen, setSlotsOpen] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const exportGridRef = useRef<HTMLDivElement>(null);

  const [shared, setShared] = useState<ReturnType<typeof decodeMyPick>>(null);

  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get('d');
    if (!d) return;
    const decoded = decodeMyPick(d);
    if (!decoded) return;
    const own = myPickStore.get();
    const isOwnGrid = sameConfig(own?.config ?? DEFAULT_CONFIG, decoded);
    if (Object.keys(decoded.myPick.cells).length === 0 && (isOwnGrid || !hasOwnGrid(own))) {
      if (!isOwnGrid) setMyPickConfig({ rows: decoded.rows, columns: decoded.columns });
      window.history.replaceState(null, '', window.location.pathname);
      return;
    }
    setShared(decoded);
  }, []);

  const storedConfig = myPick?.config;
  const config = normalizeConfig(
    shared
      ? { rows: shared.rows, columns: shared.columns }
      : storedConfig && !sameConfig(storedConfig, LEGACY_DEFAULT_CONFIG)
        ? storedConfig
        : DEFAULT_CONFIG
  );

  const hasValues = hasPicks(myPick);
  const ownsGrid = hasOwnGrid(myPick);
  const columnsChanged =
    config.columns.map(columnKey).join('|') !== DEFAULT_CONFIG.columns.map(columnKey).join('|');
  const rowsChanged =
    config.rows.map(rowKey).join('|') !== DEFAULT_CONFIG.rows.map(rowKey).join('|');
  const configChanged = rowsChanged || columnsChanged;
  const artistBuckets = useMemo(() => buildArtistBuckets(artists), [artists]);

  const getPickItems = useMyPickItems(artistBuckets);

  const dialogItems: PickItem[] = useMemo(
    () => (picking ? getPickItems(picking.row, picking.column) : []),
    [picking, getPickItems]
  );

  const existingRows = new Set(config.rows.map(rowKey));

  const updateConfig = (patch: Partial<MyPickConfig>) => {
    setMyPickConfig({ ...config, ...patch });
  };

  const addColumn = (column: MyPickColumn) => {
    if (config.columns.some((c) => columnKey(c) === columnKey(column))) return;
    updateConfig({ columns: [...config.columns, column] });
  };

  const addRow = (row: MyPickRow) => {
    if (existingRows.has(rowKey(row))) return;
    updateConfig({ rows: [...config.rows, row] });
    setAddingRow(false);
  };

  const moveRow = (row: MyPickRow, direction: -1 | 1) => {
    const index = config.rows.findIndex((r) => rowKey(r) === rowKey(row));
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= config.rows.length) return;
    const rows = [...config.rows];
    [rows[index], rows[nextIndex]] = [rows[nextIndex], rows[index]];
    updateConfig({ rows });
  };

  const moveColumn = (column: MyPickColumn, direction: -1 | 1) => {
    const index = config.columns.findIndex((c) => columnKey(c) === columnKey(column));
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= config.columns.length) return;
    const columns = [...config.columns];
    [columns[index], columns[nextIndex]] = [columns[nextIndex], columns[index]];
    updateConfig({ columns });
  };

  const pickedId = picking ? (myPick?.cells?.[cellKey(picking.row, picking.column)] ?? null) : null;
  const columnYears = useMemo(() => {
    return getMyPickColumnYears(songs, performances);
  }, [songs, performances]);
  const columnChoices: { key: ColumnKind; label: string; sub: string; icon: ReactNode }[] = [
    {
      key: 'member',
      label: t('mypick.column_character'),
      sub: t('mypick.column_member_sub'),
      icon: <FaUser />
    },
    {
      key: 'song',
      label: t('mypick.column_song'),
      sub: t('mypick.column_song_sub'),
      icon: <FaMusic />
    },
    {
      key: 'event',
      label: t('mypick.column_event'),
      sub: t('mypick.column_event_sub'),
      icon: <FaRegCalendar />
    }
  ];
  const selectedColumn: MyPickColumn =
    columnKind === 'member'
      ? { type: 'member' }
      : columnYear
        ? { type: 'year', year: Number(columnYear), slot: columnKind }
        : { type: 'slot', slot: columnKind };
  const selectedColumnExists = config.columns.some(
    (c) => columnKey(c) === columnKey(selectedColumn)
  );
  const addSelectedColumn = () => {
    if (selectedColumnExists) return;
    addColumn(selectedColumn);
    setAddingColumn(false);
  };
  const downloadImage = async () => {
    if (exporting) return;
    setExporting(true);
    await new Promise((resolve) => setTimeout(resolve, 80));
    if (!exportGridRef.current) {
      setExporting(false);
      return;
    }
    try {
      await downloadElementAsImage(exportGridRef.current, `mypick-${todayString()}.png`, EXPORT_BG);
    } finally {
      setExporting(false);
    }
  };
  const closeShared = () => {
    setShared(null);
    window.history.replaceState(null, '', window.location.pathname);
  };
  const takeSharedGrid = () => {
    if (!shared) return;
    if (ownsGrid && keepMyPickInSlot(t('mypick.slots.before_shared'))) {
      toast({ title: t('mypick.slots.kept'), type: 'success' });
    }
    setMyPickConfig({ rows: shared.rows, columns: shared.columns });
    closeShared();
  };
  const shareUrl = async () => {
    if (!myPick) return;
    const url = myPickShareUrl(encodeMyPick({ ...myPick, cells: {} }, config.rows, config.columns));
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: t('share.copied'), type: 'success' });
    } catch {
      toast({ title: t('share.copy_failed'), type: 'error' });
    }
  };
  const shareToX = () => {
    if (!myPick) return;
    const url = myPickShareUrl(encodeMyPick({ ...myPick, cells: {} }, config.rows, config.columns));
    const text = `${t('mypick.share_text')}\n${url}`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
  };
  const rowBuckets = useMemo(
    () => ({
      ...artistBuckets,
      series
    }),
    [artistBuckets, series]
  );
  const rowCategories: { key: RowCategory; label: string; count: number }[] = [
    { key: 'group', label: t('mypick.row_group'), count: rowBuckets.group.length },
    { key: 'unit', label: t('mypick.row_unit'), count: rowBuckets.unit.length },
    { key: 'solo', label: t('mypick.row_solo'), count: rowBuckets.solo.length },
    { key: 'others', label: t('mypick.row_others'), count: rowBuckets.others.length },
    { key: 'series', label: t('mypick.row_series'), count: rowBuckets.series.length }
  ];
  const rowsForCategory = (category: RowCategory): MyPickRow[] =>
    category === 'series'
      ? rowBuckets.series.map((s) => ({ type: 'series', id: s.id }))
      : category === 'group' || category === 'unit' || category === 'solo' || category === 'others'
        ? [{ type: 'category', id: category }]
        : [];
  const applyRowCategory = () => {
    setMyPick({
      cells: {},
      config: {
        ...config,
        rows: rowsForCategory(pendingRowCategory)
      }
    });
  };
  const resetToPreset = () => {
    setMyPick({ cells: {}, config: DEFAULT_CONFIG });
    setEditing(false);
  };
  const normalizedRowSearch = rowSearch.trim();
  const searchableRow = (item: SearchableItem) => ({
    item,
    score: getSearchScore(item, normalizedRowSearch)
  });
  const rankRows = <T extends SearchableItem>(items: T[]) =>
    !normalizedRowSearch
      ? items
      : items
          .filter((item) => fuzzySearch(item, normalizedRowSearch))
          .map(searchableRow)
          .toSorted((a, b) => b.score - a.score)
          .map(({ item }) => item as T);
  const rowCategoryLabel = rowCategories.find((category) => category.key === rowCategory)?.label;
  const anyRowLabel =
    rowCategory === 'others'
      ? rowCategoryLabel
      : t('mypick.row_any', { category: rowCategoryLabel });
  const categoryRow =
    rowCategory === 'group' ||
    rowCategory === 'unit' ||
    rowCategory === 'solo' ||
    rowCategory === 'others'
      ? ({ type: 'category', id: rowCategory } as const)
      : null;
  const categoryRowExists = categoryRow ? existingRows.has(rowKey(categoryRow)) : false;
  const filteredSeriesRows = rankRows(
    rowBuckets.series.map((s) => ({
      ...s,
      name: s.name,
      englishName: s.name
    }))
  );
  const artistRows =
    rowCategory === 'series' || rowCategory === 'others'
      ? []
      : rowBuckets[rowCategory as Exclude<RowCategory, 'series' | 'others'>];
  const filteredArtistRows = rankRows(artistRows);
  const pickTitle = (() => {
    if (!picking) return '';
    const column = picking.column;
    if (column.type === 'member') return t('mypick.column_character');
    if (column.type === 'slot') {
      if (column.slot === 'cast') return t('mypick.column_character');
      return t(column.slot === 'song' ? 'mypick.column_song' : 'mypick.column_event');
    }
    if (column.type === 'year') {
      return `${column.year} ${t(column.slot === 'song' ? 'mypick.column_song' : 'mypick.column_event')}`;
    }
    return '';
  })();

  return (
    <>
      <Metadata title={`${t('mypick.title')} - LLerNote`} helmet />
      <Stack gap={{ base: '4', md: '5' }} color="mypick.text">
        <HStack gap="4" justifyContent="space-between" alignItems="flex-end" flexWrap="wrap">
          <Stack gap="1">
            <Text
              as="h1"
              color="mypick.text"
              fontSize={{ base: '3xl', md: '4xl' }}
              fontWeight="800"
              lineHeight="1"
            >
              {t('mypick.title')}
            </Text>
            <Text color="mypick.muted" fontSize="sm">
              {t('mypick.description')}
            </Text>
          </Stack>
          <HStack gap="3" flexWrap="wrap">
            {!shared && editing && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAddingRow(true)}
                gap="2"
                borderColor="mypick.actionBorder"
                color="mypick.text"
                bgColor="mypick.actionMuted"
              >
                <FaPlus size={12} />
                {t('mypick.add_row')}
              </Button>
            )}
            {!shared && editing && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAddingColumn(true)}
                gap="2"
                borderColor="mypick.actionBorder"
                color="mypick.text"
                bgColor="mypick.actionMuted"
              >
                <FaPlus size={12} />
                {t('mypick.add_column')}
              </Button>
            )}
            {!shared && editing && (
              <Button
                size="sm"
                variant="outline"
                disabled={!hasValues}
                onClick={() => setResetting('values')}
                borderColor="mypick.actionBorder"
                color={hasValues ? 'mypick.text' : 'mypick.subtle'}
                bgColor="mypick.actionMuted"
              >
                {t('mypick.reset_values')}
              </Button>
            )}
            {!shared && editing && (
              <Button
                size="sm"
                variant="outline"
                disabled={!columnsChanged}
                onClick={() => setResetting('columns')}
                borderColor="mypick.actionBorder"
                color={columnsChanged ? 'mypick.text' : 'mypick.subtle'}
                bgColor="mypick.actionMuted"
              >
                {t('mypick.reset_columns')}
              </Button>
            )}
            {!shared && editing && (
              <Button
                size="sm"
                variant="outline"
                disabled={!configChanged}
                onClick={() => (hasValues ? setResetting('preset') : resetToPreset())}
                gap="2"
                borderColor="mypick.actionBorder"
                color={configChanged ? 'mypick.text' : 'mypick.subtle'}
                bgColor="mypick.actionMuted"
              >
                <FaRotateLeft size={12} />
                {t('mypick.reset_preset')}
              </Button>
            )}
            {!shared && (
              <Button
                size="sm"
                variant="outline"
                disabled={!myPick}
                onClick={shareUrl}
                gap="2"
                borderColor="mypick.actionBorder"
                color={myPick ? 'mypick.text' : 'mypick.subtle'}
                bgColor="mypick.actionMuted"
              >
                <FaLink size={12} />
                {t('mypick.share_url')}
              </Button>
            )}
            {!shared && (
              <Button
                size="sm"
                variant="outline"
                disabled={!myPick}
                onClick={shareToX}
                gap="2"
                borderColor="mypick.actionBorder"
                color={myPick ? 'mypick.text' : 'mypick.subtle'}
                bgColor="mypick.actionMuted"
              >
                <FaXTwitter size={12} />
                {t('mypick.share_x')}
              </Button>
            )}
            <ImageMenu
              busy={exporting || exportNames.pending}
              exportNames={exportNames}
              actions={[
                {
                  id: 'download',
                  label: t('mypick.download_image'),
                  icon: <FaDownload size={12} />,
                  onSelect: downloadImage
                }
              ]}
              borderColor="mypick.actionBorder"
              color="mypick.text"
              bgColor="mypick.actionMuted"
            />
            {!shared && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSlotsOpen(true)}
                gap="2"
                borderColor="mypick.actionBorder"
                color="mypick.text"
                bgColor="mypick.actionMuted"
              >
                <FaLayerGroup size={12} />
                {t('mypick.slots.button')}
              </Button>
            )}
            {!shared && (
              <Button
                size="sm"
                variant={editing ? 'subtle' : 'outline'}
                onClick={() => setEditing((value) => !value)}
                gap="2"
                borderColor="mypick.actionBorder"
                color={editing ? 'accent.default' : 'mypick.text'}
                bgColor={editing ? 'mypick.action' : 'mypick.actionMuted'}
              >
                <FaPen size={12} />
                {editing ? t('mypick.done_editing') : t('mypick.edit_grid')}
              </Button>
            )}
          </HStack>
        </HStack>

        {shared && (
          <HStack
            gap="3"
            justifyContent="space-between"
            borderColor="accent.7"
            borderRadius="l2"
            borderWidth="1px"
            p="3"
            bgColor="accent.a2"
            flexWrap="wrap"
          >
            <Stack flex="1" gap="0" minW="56">
              <Text fontSize="sm">{t('mypick.shared_view')}</Text>
              {ownsGrid && (
                <Text color="mypick.muted" fontSize="xs">
                  {t('mypick.shared_keeps_own')}
                </Text>
              )}
            </Stack>
            <HStack gap="2" flexWrap="wrap">
              {ownsGrid && (
                <Button size="xs" variant="ghost" onClick={closeShared}>
                  {t('mypick.back_to_own')}
                </Button>
              )}
              <Button size="xs" onClick={takeSharedGrid}>
                {t('mypick.make_own')}
              </Button>
            </HStack>
          </HStack>
        )}

        <MyPickResetDialog
          open={resetting === 'values'}
          onClose={() => setResetting(null)}
          title={t('mypick.reset_values')}
          warning={t('mypick.reset_values_warning')}
          onConfirm={() => setMyPick({ cells: {}, config })}
        />
        <MyPickResetDialog
          open={resetting === 'columns'}
          onClose={() => setResetting(null)}
          title={t('mypick.reset_columns')}
          warning={t('mypick.reset_columns_warning')}
          onConfirm={() =>
            setMyPick({ cells: {}, config: { ...config, columns: DEFAULT_CONFIG.columns } })
          }
        />
        <MyPickResetDialog
          open={resetting === 'preset'}
          onClose={() => setResetting(null)}
          title={t('mypick.reset_preset')}
          warning={t('mypick.reset_preset_warning')}
          onConfirm={resetToPreset}
        />
        <MyPickResetDialog
          open={resetting === 'rows'}
          onClose={() => setResetting(null)}
          title={t('mypick.change_rows')}
          warning={t('mypick.change_rows_warning')}
          action={t('mypick.replace_rows')}
          onConfirm={applyRowCategory}
        >
          <Stack gap="2">
            {rowCategories.map((category) => (
              <Button
                key={category.key}
                variant={pendingRowCategory === category.key ? 'subtle' : 'outline'}
                onClick={() => setPendingRowCategory(category.key)}
                justifyContent="space-between"
                color={pendingRowCategory === category.key ? 'accent.default' : 'mypick.text'}
                bgColor={pendingRowCategory === category.key ? 'mypick.action' : 'mypick.tile'}
              >
                <Text fontSize="sm" fontWeight="bold">
                  {category.label}
                </Text>
                <Text color="mypick.muted" fontSize="xs">
                  {category.count}
                </Text>
              </Button>
            ))}
          </Stack>
        </MyPickResetDialog>

        <MyPickGrid
          ref={gridRef}
          myPick={shared ? shared.myPick : myPick}
          rows={config.rows}
          editable={!shared && editing}
          pickable={!shared}
          onPickCell={(row, column) => {
            setPicking({ row, column });
            setPickerOpen(true);
          }}
          onClearCell={(key) => setMyPickCell(key, null)}
          onRemoveRow={(row) =>
            updateConfig({ rows: config.rows.filter((r) => rowKey(r) !== rowKey(row)) })
          }
          onRemoveColumn={(column) =>
            updateConfig({
              columns: config.columns.filter((c) => columnKey(c) !== columnKey(column))
            })
          }
          onMoveRow={moveRow}
          onMoveColumn={moveColumn}
          onChangeRows={() => {
            setPendingRowCategory('series');
            setResetting('rows');
          }}
          onAddRow={() => setAddingRow(true)}
          onAddColumn={() => setAddingColumn(true)}
          isCellDisabled={(row, column) => getPickItems(row, column).length === 0}
          columns={config.columns}
        />

        {exporting && (
          <Box
            position="fixed"
            top="0"
            left="-10000px"
            w="fit-content"
            h="fit-content"
            overflow="visible"
            pointerEvents="none"
          >
            <MyPickGrid
              ref={exportGridRef}
              myPick={shared ? shared.myPick : myPick}
              rows={config.rows}
              exporting
              short={exportNames.exportShort}
              isCellDisabled={(row, column) => getPickItems(row, column).length === 0}
              columns={config.columns}
            />
          </Box>
        )}

        <PickDialog
          title={pickTitle}
          items={dialogItems}
          selectedIds={pickedId ? [pickedId] : []}
          max={1}
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onChange={(ids) => {
            if (picking) {
              setMyPickCell(cellKey(picking.row, picking.column), ids[ids.length - 1] ?? null);
              setPickerOpen(false);
            }
          }}
          categories={
            (picking?.column.type === 'year' && picking.column.slot === 'song') ||
            (picking?.column.type === 'slot' && picking.column.slot === 'song')
              ? [
                  { key: 'group', label: t('mypick.row_group') },
                  { key: 'unit', label: t('mypick.row_unit') },
                  { key: 'solo', label: t('mypick.row_solo') },
                  { key: 'others', label: t('mypick.row_others') }
                ]
              : (picking?.column.type === 'year' && picking.column.slot === 'event') ||
                  (picking?.column.type === 'slot' && picking.column.slot === 'event')
                ? [
                    { key: 'with_image', label: t('mypick.with_image') },
                    { key: 'attended', label: t('events.status_attended') }
                  ]
                : undefined
          }
          defaultCategory={
            (picking?.column.type === 'year' && picking.column.slot === 'event') ||
            (picking?.column.type === 'slot' && picking.column.slot === 'event')
              ? 'attended'
              : undefined
          }
          display={
            (picking?.column.type === 'year' && picking.column.slot === 'song') ||
            (picking?.column.type === 'slot' && picking.column.slot === 'song')
              ? 'tiles'
              : 'auto'
          }
        />

        <MyPickSlotsDialog
          open={slotsOpen}
          onOpenChange={setSlotsOpen}
          current={{ config: myPick?.config, cells: myPick?.cells ?? {} }}
          onLoad={(snapshot) => {
            setMyPick({ config: snapshot.config ?? DEFAULT_CONFIG, cells: snapshot.cells });
          }}
        />

        <Dialog.Root
          open={addingRow}
          onOpenChange={(e) => {
            if (!e.open) {
              setAddingRow(false);
            }
          }}
        >
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content
              display="flex"
              flexDirection="column"
              w="full"
              maxW="3xl"
              maxH="min(86dvh, 46rem)"
              mx="4"
              color="mypick.text"
              bgColor="mypick.panelSolid"
              overflow="hidden"
            >
              <Stack flex="1" gap="4" minH="0" p={{ base: '4', md: '5' }} overflow="hidden">
                <HStack justifyContent="space-between" pr="8">
                  <Dialog.Title>
                    <Text fontSize="xl" fontWeight="bold">
                      {t('mypick.add_row')}
                    </Text>
                  </Dialog.Title>
                </HStack>

                <Tabs.Root
                  value={rowCategory}
                  onValueChange={(e) => {
                    setRowCategory(e.value as RowCategory);
                    setRowSearch('');
                  }}
                  display="flex"
                  flex="1"
                  flexDirection="column"
                  minH="0"
                >
                  <Tabs.List
                    display="flex"
                    gap="1"
                    borderBottomWidth="1px"
                    borderBottomColor="mypick.border"
                    overflowX="auto"
                  >
                    {rowCategories.map((category) => (
                      <Tabs.Trigger
                        key={category.key}
                        value={category.key}
                        flex="0 0 auto"
                        minW="max-content"
                        px={{ base: '2', md: '3' }}
                        color={rowCategory === category.key ? 'accent.default' : 'mypick.muted'}
                        fontSize={{ base: '2xs', md: 'xs' }}
                        fontWeight="bold"
                      >
                        <Text as="span" display={{ base: 'inline', md: 'none' }}>
                          {category.key === 'group' ? t('mypick.row_group_short') : category.label}
                        </Text>
                        <Text as="span" display={{ base: 'none', md: 'inline' }}>
                          {category.label}
                        </Text>
                        <Text
                          as="span"
                          display={{ base: 'none', md: 'inline' }}
                          ml="1"
                          color="mypick.subtle"
                          fontSize="2xs"
                        >
                          {category.count}
                        </Text>
                      </Tabs.Trigger>
                    ))}
                    <Tabs.Indicator />
                  </Tabs.List>
                  <Stack flex="1" gap="3" minW="0" minH="0" pt="3" overflow="hidden">
                    {categoryRow && (
                      <HStack
                        {...(!categoryRowExists
                          ? clickable(() => addRow(categoryRow), anyRowLabel)
                          : { role: 'button', tabIndex: -1, 'aria-disabled': true })}
                        cursor={categoryRowExists ? 'not-allowed' : 'pointer'}
                        gap="3"
                        alignItems="center"
                        borderColor={categoryRowExists ? 'mypick.border' : 'mypick.borderStrong'}
                        borderRadius="l2"
                        borderWidth="1px"
                        minW="0"
                        minH="14"
                        py="2.5"
                        px="3"
                        bgColor={categoryRowExists ? 'mypick.tileDisabled' : 'mypick.action'}
                        opacity={categoryRowExists ? 0.56 : 1}
                        _hover={
                          categoryRowExists
                            ? undefined
                            : {
                                borderColor: 'mypick.borderStrong',
                                bgColor: 'mypick.accentSoft'
                              }
                        }
                      >
                        <Stack flex="1" gap="0" minW="0">
                          <Text color="mypick.text" fontSize="sm" fontWeight="bold" lineClamp={1}>
                            {anyRowLabel}
                          </Text>
                          <Text color="mypick.muted" fontSize="xs" lineClamp={1}>
                            {categoryRowExists ? t('mypick.already_added') : t('mypick.add_row')}
                          </Text>
                        </Stack>
                      </HStack>
                    )}
                    {rowCategory !== 'others' && (
                      <Input
                        value={rowSearch}
                        onChange={(e) => setRowSearch(e.currentTarget.value)}
                        aria-label={t('common.search')}
                        placeholder={t('common.search')}
                        borderColor="mypick.border"
                        borderRadius="l2"
                        h="12"
                        minH="12"
                        px="4"
                        color="mypick.text"
                        fontSize="md"
                        bgColor="mypick.tile"
                      />
                    )}
                    {rowCategory !== 'others' && (
                      <Stack
                        gap="2"
                        minW="0"
                        h={{ base: '24rem', md: '28rem' }}
                        maxH="100%"
                        pr="1"
                        pb="1"
                        overflowY="auto"
                      >
                        {((rowCategory === 'series' && filteredSeriesRows.length === 0) ||
                          (rowCategory !== 'series' && filteredArtistRows.length === 0)) && (
                          <Text py="8" color="mypick.muted" fontSize="sm" textAlign="center">
                            {t('common.no_results')}
                          </Text>
                        )}
                        {rowCategory === 'series'
                          ? filteredSeriesRows.map((s) => {
                              const disabled = existingRows.has(
                                rowKey({ type: 'series', id: s.id })
                              );
                              return (
                                <HStack
                                  key={s.id}
                                  {...(!disabled
                                    ? clickable(() => addRow({ type: 'series', id: s.id }), s.name)
                                    : { role: 'button', tabIndex: -1, 'aria-disabled': true })}
                                  cursor={disabled ? 'not-allowed' : 'pointer'}
                                  gap="3"
                                  alignItems="center"
                                  borderColor="mypick.border"
                                  borderRadius="l2"
                                  borderWidth="1px"
                                  minW="0"
                                  minH="14"
                                  py="2.5"
                                  px="3"
                                  bgColor={disabled ? 'mypick.tileDisabled' : 'mypick.tile'}
                                  opacity={disabled ? 0.56 : 1}
                                  _hover={
                                    disabled
                                      ? undefined
                                      : {
                                          borderColor: 'mypick.borderStrong',
                                          bgColor: 'mypick.accentSoft'
                                        }
                                  }
                                >
                                  <Stack flex="1" gap="0" minW="0">
                                    <Text fontSize="sm" fontWeight="bold" lineClamp={1}>
                                      {s.name}
                                    </Text>
                                    <Text color="mypick.muted" fontSize="xs" lineClamp={1}>
                                      {disabled
                                        ? t('mypick.already_added')
                                        : t('mypick.row_series')}
                                    </Text>
                                  </Stack>
                                </HStack>
                              );
                            })
                          : filteredArtistRows.map((a) => {
                              const disabled = existingRows.has(
                                rowKey({ type: 'artist', id: a.id })
                              );
                              const label = localizedName(i18n.language, a.name, a.englishName);
                              return (
                                <HStack
                                  key={a.id}
                                  {...(!disabled
                                    ? clickable(() => addRow({ type: 'artist', id: a.id }), label)
                                    : { role: 'button', tabIndex: -1, 'aria-disabled': true })}
                                  cursor={disabled ? 'not-allowed' : 'pointer'}
                                  gap="3"
                                  alignItems="center"
                                  borderColor="mypick.border"
                                  borderRadius="l2"
                                  borderWidth="1px"
                                  minW="0"
                                  minH="14"
                                  py="2.5"
                                  px="3"
                                  bgColor={disabled ? 'mypick.tileDisabled' : 'mypick.tile'}
                                  opacity={disabled ? 0.56 : 1}
                                  _hover={
                                    disabled
                                      ? undefined
                                      : {
                                          borderColor: 'mypick.borderStrong',
                                          bgColor: 'mypick.accentSoft'
                                        }
                                  }
                                >
                                  <Stack flex="1" gap="0" minW="0">
                                    <Text
                                      color="mypick.text"
                                      fontSize="sm"
                                      fontWeight="bold"
                                      lineClamp={1}
                                    >
                                      {label}
                                    </Text>
                                    <Text color="mypick.muted" fontSize="xs" lineClamp={1}>
                                      {disabled ? t('mypick.already_added') : rowCategoryLabel}
                                    </Text>
                                  </Stack>
                                </HStack>
                              );
                            })}
                      </Stack>
                    )}
                  </Stack>
                </Tabs.Root>
              </Stack>
              <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
                <IconButton aria-label={t('common.close')} variant="ghost" size="sm">
                  <FaXmark />
                </IconButton>
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Dialog.Root>

        <Dialog.Root open={addingColumn} onOpenChange={(e) => !e.open && setAddingColumn(false)}>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content
              w="full"
              maxW="lg"
              mx="4"
              color="mypick.text"
              bgColor="mypick.panelSolid"
              overflow="clip"
            >
              <Stack gap="4" p={{ base: '4', md: '5' }}>
                <HStack justifyContent="space-between" pr="8">
                  <Dialog.Title>
                    <Text fontSize="xl" fontWeight="bold">
                      {t('mypick.add_column')}
                    </Text>
                  </Dialog.Title>
                </HStack>

                <Stack gap="4">
                  <Grid gap="2" gridTemplateColumns={{ base: '1fr', sm: 'repeat(3, 1fr)' }}>
                    {columnChoices.map((choice) => {
                      const selected = columnKind === choice.key;
                      return (
                        <HStack
                          key={choice.key}
                          {...clickable(() => {
                            setColumnKind(choice.key);
                            if (choice.key === 'member') setColumnYear('');
                          }, choice.label)}
                          cursor="pointer"
                          gap="3"
                          alignItems="flex-start"
                          borderColor={selected ? 'mypick.borderStrong' : 'mypick.border'}
                          borderRadius="l2"
                          borderWidth="1px"
                          minH="18"
                          p="3"
                          color={selected ? 'accent.default' : 'mypick.text'}
                          bgColor={selected ? 'mypick.action' : 'mypick.tile'}
                          _hover={{
                            borderColor: 'mypick.borderStrong',
                            bgColor: 'mypick.accentSoft'
                          }}
                        >
                          <Box flexShrink={0} mt="0.5">
                            {choice.icon}
                          </Box>
                          <Stack gap="0.5" minW="0">
                            <Text fontSize="sm" fontWeight="bold" lineClamp={1}>
                              {choice.label}
                            </Text>
                            <Text color="mypick.muted" fontSize="xs" lineClamp={2}>
                              {choice.sub}
                            </Text>
                          </Stack>
                        </HStack>
                      );
                    })}
                  </Grid>

                  {columnKind !== 'member' && (
                    <Stack gap="2">
                      <Text color="mypick.muted" fontSize="xs" fontWeight="bold">
                        {t('mypick.column_year_optional')}
                      </Text>
                      <Field.Select
                        value={columnYear}
                        onChange={(e) => setColumnYear(e.currentTarget.value)}
                        borderColor="mypick.border"
                        borderRadius="l2"
                        borderWidth="1px"
                        h="12"
                        px="3"
                        color="mypick.text"
                        bgColor="mypick.tile"
                      >
                        <option value="">{t('mypick.column_year_all')}</option>
                        {columnYears.map((year) => (
                          <option key={year} value={year}>
                            {year}
                          </option>
                        ))}
                      </Field.Select>
                    </Stack>
                  )}

                  <Button
                    disabled={selectedColumnExists}
                    onClick={addSelectedColumn}
                    justifyContent="center"
                    color={selectedColumnExists ? 'mypick.subtle' : 'white'}
                    bgColor={selectedColumnExists ? 'mypick.tileDisabled' : 'accent.default'}
                  >
                    {selectedColumnExists ? t('mypick.already_added') : t('mypick.add_column')}
                  </Button>
                </Stack>
              </Stack>
              <Dialog.CloseTrigger asChild position="absolute" top="2" right="2">
                <IconButton aria-label={t('common.close')} variant="ghost" size="sm">
                  <FaXmark />
                </IconButton>
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Dialog.Root>
      </Stack>
    </>
  );
}
