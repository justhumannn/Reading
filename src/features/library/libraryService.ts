import { z } from 'zod';

import { supabase } from '@/lib/supabase';

import type { BookInfo } from './bookInfo';
import { ENTRY_COLUMNS, entryRowSchema, type LibraryEntry, type ReadingStatus, UNREAD_STATUSES } from './entry';
import type { LibraryQuery } from './libraryFilter';
import { type PhotoKind, removePhotos } from './photoService';
import type { RecordChanges } from './recordDraft';

export type { ReadingStatus };

const PAGE_SIZE = 20;
const SAVE_FAILED = '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
/** 공개한 책 정보나 장소 이름에 쓸 수 없는 낱말이 있다. */
const BLOCKED_WORD = 'RD001';
const HAS_BLOCKED_WORD = '책 정보나 장소 이름에 공개할 수 없는 낱말이 있어요. 고치거나 ‘나만 보기’로 바꿔 주세요.';
const PHOTO_KINDS: PhotoKind[] = ['cover', 'spine', 'place'];

/** 누구의 기록인지는 서버의 접근 권한(RLS)이 가려 주므로 사용자 조건을 따로 걸지 않는다. */
async function countEntries(status: ReadingStatus): Promise<number> {
  const { count, error } = await supabase.from('library_entries').select('id', { count: 'exact', head: true }).eq('status', status);
  if (error) throw error;
  return count ?? 0;
}

export async function fetchStatusCounts(): Promise<Record<ReadingStatus, number>> {
  const [finished, reading, owned, want] = await Promise.all([countEntries('finished'), countEntries('reading'), countEntries('owned'), countEntries('want')]);
  return { finished, reading, owned, want };
}

export type EntryPage = { entries: LibraryEntry[]; hasMore: boolean; total: number };

/** 다 읽은 책은 나중에 읽은 순서로, 그 밖에는 최근에 고친 순서로 가져온다. isOldestFirst면 거꾸로다. */
export async function fetchEntries(page: number, { status, genre, from, to, hasReview, isOldestFirst }: LibraryQuery): Promise<EntryPage> {
  const start = page * PAGE_SIZE;
  const ascending = isOldestFirst === true;
  // 책장은 기록을 고쳐도 책이 자리를 옮기지 않게, 아직 읽지 않은 책도 담은 날로 꽂는다.
  const isByShelvedOn = status === 'finished' || ascending;
  let query = supabase.from('library_entries').select(ENTRY_COLUMNS, { count: 'exact' });
  if (status) query = query.eq('status', status);
  if (genre) query = genre === 'none' ? query.is('genre', null) : query.eq('genre', genre);
  if (from) query = query.gte('finished_on', from);
  if (to) query = query.lte('finished_on', to);
  // 아직 읽지 않은 책으로 되돌리면 독후감은 남지만 기록 화면에서 보이지 않으므로, 여기서도 뺀다.
  if (hasReview) query = query.not('review', 'is', null).not('status', 'in', `(${UNREAD_STATUSES.join(',')})`);
  const { data, count, error } = await query
    .order(isByShelvedOn ? 'shelved_on' : 'updated_at', { ascending })
    .order('created_at', { ascending }).order('id').range(start, start + PAGE_SIZE - 1);
  if (error) throw error;
  const entries = z.array(entryRowSchema).parse(data);
  return { entries, hasMore: entries.length === PAGE_SIZE, total: count ?? entries.length };
}

export async function fetchEntry(id: string): Promise<LibraryEntry | null> {
  const { data, error } = await supabase.from('library_entries').select(ENTRY_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? entryRowSchema.parse(data) : null;
}

export async function updateRecord(id: string, changes: RecordChanges): Promise<void> {
  const { data, error } = await supabase.from('library_entries').update(changes).eq('id', id).select('id').maybeSingle();
  if (error || !data) throw new Error(error?.code === BLOCKED_WORD ? HAS_BLOCKED_WORD : SAVE_FAILED);
}

export async function updateCustomBook(editionId: string, fields: BookInfo): Promise<void> {
  const { data, error } = await supabase.from('book_editions').update(fields).eq('id', editionId).select('id').maybeSingle();
  if (error || !data) throw new Error(error?.code === BLOCKED_WORD ? HAS_BLOCKED_WORD : SAVE_FAILED);
}

/**
 * 기록이 먼저 사라지면 사진만 남아 지울 길이 없으므로, 사진부터 지운다.
 * 다른 기기에서 올렸거나 올리다 끊긴 사진은 이 기기의 기록에 표시가 없으므로, 있는지 따지지 않고 모든 자리를 지운다.
 */
export async function removeEntry(entry: LibraryEntry): Promise<void> {
  await removePhotos(entry, PHOTO_KINDS);
  const { error } = await supabase.from('library_entries').delete().eq('id', entry.id);
  if (error) throw new Error('서재에서 빼지 못했어요. 잠시 후 다시 시도해 주세요.');
}
