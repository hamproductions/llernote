import { useAsyncData } from './useAsyncData';
import { loadSongData } from '~/data/songs';
import type { Song } from '~/types';

const EMPTY_SONGS: Song[] = [];
const EMPTY_MAP = new Map<string, Song>();

const useSongData = (enabled = true) => useAsyncData(loadSongData, enabled);

export const useSongs = (enabled = true) => useSongData(enabled)?.songs ?? EMPTY_SONGS;
export const useSongById = (enabled = true) => useSongData(enabled)?.songById ?? EMPTY_MAP;
export const useSongByName = () => useSongData()?.songByName ?? EMPTY_MAP;
