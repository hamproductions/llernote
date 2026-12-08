import artistsInfo from '../../data/artists-info.json';
import unitsInfo from '../../data/units.json';
import type { Artist, Unit } from '~/types';

export const artists = artistsInfo as unknown as Artist[];
export const units = unitsInfo as unknown as Unit[];
export const artistById = new Map(artists.map((a) => [a.id, a]));
