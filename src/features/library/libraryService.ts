import { z } from 'zod';

import { supabase } from '@/lib/supabase';

import type { BookInfo } from './bookInfo';
import { ENTRY_COLUMNS, entryRowSchema, type LibraryEntry, type ReadingStatus } from './entry';
import { type PhotoKind, removePhotos } from './photoService';
import type { RecordChanges } from './recordDraft';

export type { ReadingStatus };

const PAGE_SIZE = 20;
const SAVE_FAILED = '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
const PHOTO_KINDS: PhotoKind[] = ['cover', 'spine'];

/** 누구의 기록인지는 서버의 접근 권한(RLS)이 가려 주므로 사용자 조건을 따로 걸지 않는다. */
async function countEntries(status: ReadingStatus): Promise<number> {
  const { count, error } = await supabase.from('library_entries').select('id', { count: 'exact', head: true }).eq('status', status);
  if (error) throw error;
  return count ?? 0;
}

export async function fetchStatusCounts(): Promise<Record<ReadingStatus, number>> {
  const [finished, reading, want] = await Promise.all([countEntries('finished'), countEntries('reading'), countEntries('want')]);
  return { finished, reading, want };
}

export async function fetchEntries(page: number): Promise<{ entries: LibraryEntry[]; hasMore: boolean }> {
  const start = page * PAGE_SIZE;
  const { data, error } = await supabase.from('library_entries').select(ENTRY_COLUMNS)
    .order('updated_at', { ascending: false }).order('id').range(start, start + PAGE_SIZE - 1);
  if (error) throw error;
  const entries = z.array(entryRowSchema).parse(data);
  return { entries, hasMore: entries.length === PAGE_SIZE };
}

export async function fetchEntry(id: string): Promise<LibraryEntry | null> {
  const { data, error } = await supabase.from('library_entries').select(ENTRY_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? entryRowSchema.parse(data) : null;
}

export async function updateRecord(id: string, changes: RecordChanges): Promise<void> {
  const { data, error } = await supabase.from('library_entries').update(changes).eq('id', id).select('id').maybeSingle();
  if (error || !data) throw new Error(SAVE_FAILED);
}

export async function updateCustomBook(editionId: string, fields: BookInfo): Promise<void> {
  const { data, error } = await supabase.from('book_editions').update(fields).eq('id', editionId).select('id').maybeSingle();
  if (error || !data) throw new Error(SAVE_FAILED);
}

/**
 * 기록이 먼저 사라지면 사진만 남아 지울 길이 없으므로, 사진부터 지운다.
 * 다른 기기에서 올렸거나 올리다 끊긴 사진은 이 기기의 기록에 표시가 없으므로, 있는지 따지지 않고 두 자리 모두 지운다.
 */
export async function removeEntry(entry: LibraryEntry): Promise<void> {
  await removePhotos(entry, PHOTO_KINDS);
  const { error } = await supabase.from('library_entries').delete().eq('id', entry.id);
  if (error) throw new Error('서재에서 빼지 못했어요. 잠시 후 다시 시도해 주세요.');
}
