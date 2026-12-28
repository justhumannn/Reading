import { z } from 'zod';

import { supabase } from '@/lib/supabase';

import { type Bounds, type SharedBook, sharedBookSchema, type SharedPlace, sharedPlaceSchema } from './sharedPlace';

const PAGE_SIZE = 20;
const LOAD_FAILED = '공개된 책을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const MESSAGES: Record<string, string> = {
  P0002: '이미 사라졌거나 공개를 그만둔 책이에요.',
  '54000': '신고는 하루에 30번까지 할 수 있어요.',
};

export const REPORT_REASONS = [
  ['cover', '보기 불편한 표지 사진'],
  ['text', '욕설이나 광고가 적힌 책, 장소 이름'],
  ['privacy', '누군가의 집이나 개인정보가 드러남'],
  ['other', '그 밖의 문제'],
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number][0];

async function call(name: string, params: Record<string, unknown> | undefined, failMessage: string): Promise<unknown> {
  // 보고 있는 자리가 주소(URL)에 남지 않도록 rpc의 기본 방식인 POST를 그대로 쓴다.
  const { data, error } = await (params ? supabase.rpc(name, params) : supabase.rpc(name));
  if (error) throw new Error(MESSAGES[error.code] ?? failMessage);
  return data;
}

export async function fetchSharedPlaces({ south, west, north, east }: Bounds): Promise<SharedPlace[]> {
  return z.array(sharedPlaceSchema).parse(await call('shared_places', { p_south: south, p_west: west, p_north: north, p_east: east }, LOAD_FAILED));
}

export async function fetchSharedPlace(placeId: string): Promise<SharedPlace | null> {
  const [place] = z.array(sharedPlaceSchema).parse(await call('shared_place', { p_place_id: placeId }, LOAD_FAILED));
  return place ?? null;
}

export async function fetchPlaceBooks(placeId: string, page: number): Promise<{ books: SharedBook[]; hasMore: boolean }> {
  const books = z.array(sharedBookSchema).parse(await call('place_books', { p_place_id: placeId, p_offset: page * PAGE_SIZE }, LOAD_FAILED));
  return { books, hasMore: books.length === PAGE_SIZE };
}

const coverSchema = z.object({ data: z.object({ jpegBase64: z.base64() }) });

/** 남이 찍은 표지는 누가 언제 올렸는지 드러나지 않게, 서버 함수가 사진의 내용만 보내준다. */
export async function fetchSharedCover(entryId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('covers', { body: { entryId } });
  const cover = coverSchema.safeParse(data);
  if (error || !cover.success) throw new Error('표지를 불러오지 못했어요.');
  return `data:image/jpeg;base64,${cover.data.data.jpegBase64}`;
}

export async function reportBook(entryId: string, reason: ReportReason): Promise<void> {
  await call('report_shared_book', { p_entry_id: entryId, p_reason: reason }, '신고하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

/** 그 책을 놓은 사람의 책을 모두 보지 않는다. 누구인지는 서버만 안다. */
export async function blockSharer(entryId: string): Promise<void> {
  await call('block_sharer', { p_entry_id: entryId }, '차단하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

export async function countBlocked(): Promise<number> {
  return z.number().parse(await call('count_blocked_sharers', undefined, LOAD_FAILED));
}

export async function unblockAll(): Promise<void> {
  await call('unblock_all_sharers', undefined, '차단을 풀지 못했어요. 잠시 후 다시 시도해 주세요.');
}
