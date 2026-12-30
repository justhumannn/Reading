import { z } from 'zod';

import type { ShelfBook } from '@/features/library/entry';
import { type Coords, placeSourceSchema } from '@/features/places/place';

const text = z.string().nullable();

export const sharedPlaceSchema = z.object({
  id: z.string(),
  source: placeSourceSchema,
  name: z.string(),
  category: text,
  address: text,
  lat: z.number(),
  lng: z.number(),
  book_count: z.number(),
  photo_entry_id: text,
}).transform(({ book_count, photo_entry_id, ...place }) => ({
  ...place,
  bookCount: book_count,
  /** 핀에 띄울 장소 사진을 찍은 책. 사진이 없으면 null. */
  photoEntryId: photo_entry_id,
}));

/** 누군가 읽은 책을 놓아 둔 장소. */
export type SharedPlace = z.output<typeof sharedPlaceSchema>;

/** 서버는 누구의 책인지 알려주지 않는다. id는 신고하거나 차단할 때만 쓴다. */
export type SharedBook = ShelfBook & { hasCover: boolean; hasPlacePhoto: boolean; isMine: boolean };

export const sharedBookSchema = z.object({
  entry_id: z.string(),
  source: z.enum(['yes24', 'nl', 'user']),
  source_item_id: text,
  isbn13: text,
  edition_label: text,
  title: text,
  author: text,
  publisher: text,
  has_cover: z.boolean(),
  has_place_photo: z.boolean(),
  is_mine: z.boolean(),
}).transform((row): SharedBook => ({
  id: row.entry_id,
  edition: {
    id: row.entry_id, source: row.source, sourceItemId: row.source_item_id, isbn13: row.isbn13, label: row.edition_label, title: row.title, author: row.author, publisher: row.publisher,
  },
  hasCover: row.has_cover,
  hasPlacePhoto: row.has_place_photo,
  isMine: row.is_mine,
}));

/** 서버가 한 번에 돌려주는 장소의 수. 이만큼 왔으면 더 있을 수 있다. */
export const MAX_SHARED_PLACES = 100;

export function describeSharedPlace({ source, category, address, bookCount }: SharedPlace): string {
  return [`책 ${bookCount}권`, source === 'user' ? '이용자가 만든 장소' : category, address].filter(Boolean).join(', ');
}

/** 지도에 보이는 네모. */
export type Bounds = { south: number; west: number; north: number; east: number };

const KOREA: Bounds = { south: 33, west: 124, north: 39, east: 132 };
const STEPS = 10_000;
const floor = (degrees: number) => Math.floor(degrees * STEPS) / STEPS;
const ceil = (degrees: number) => Math.ceil(degrees * STEPS) / STEPS;
const round = (degrees: number) => Math.round(degrees * STEPS) / STEPS;

export const roundBounds = ({ south, west, north, east }: Bounds): Bounds => ({ south: floor(south), west: floor(west), north: ceil(north), east: ceil(east) });

/** 지도를 열지 못했을 때 대신 찾는 범위. 내 위치에서 사방으로 약 2km다. */
export function boundsAround(coords: Coords | null): Bounds {
  if (!coords) return KOREA;
  return { south: round(coords.lat - 0.02), west: round(coords.lng - 0.025), north: round(coords.lat + 0.02), east: round(coords.lng + 0.025) };
}
