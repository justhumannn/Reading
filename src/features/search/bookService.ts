import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import { type BookInfo, bookInfoSchema } from '@/features/library/bookInfo';
import type { ReadingStatus } from '@/features/library/libraryService';
import { supabase } from '@/lib/supabase';

import {
  type Book, type BookCategory, type BookClass, type BookErrorCode, type BookList, bookDetailsSchema, bookListSchema, type DetailRef, type EditionRef, errorCodeSchema, registeredEditionSchema,
} from './contract';

const MESSAGES: Record<BookErrorCode, string> = {
  unauthorized: '로그인이 만료됐어요. 다시 로그인해 주세요.',
  invalid_request: '검색어를 다시 확인해 주세요.',
  not_found: '서점에서 이 판본을 찾지 못했어요.',
  rate_limited: '검색을 너무 많이 했어요. 잠시 후 다시 시도해 주세요.',
  busy: '지금 검색이 몰리고 있어요. 잠시 후 다시 시도해 주세요.',
  not_configured: '책 검색이 아직 준비되지 않았어요.',
  unavailable: '서점에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
  internal: '문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
};
const OFFLINE_MESSAGE = '인터넷 연결을 확인하고 다시 시도해 주세요.';
const ADD_FAILED_MESSAGE = '서재에 담지 못했어요. 잠시 후 다시 시도해 주세요.';
const UNIQUE_VIOLATION = '23505';

const failureSchema = z.object({ error: z.object({ code: errorCodeSchema }) });
const editionLabelSchema = z.string().trim().min(1).max(100);

/** 앱에서 쓰는 조회 대상. chosen은 검색 결과에서 사용자가 이미 고른 판본이다. */
export type EditionTarget = { isbn13: string; chosen?: EditionRef } | { isbn13?: undefined; chosen: EditionRef };

async function describeError(error: unknown): Promise<string> {
  if (error instanceof FunctionsFetchError) return OFFLINE_MESSAGE;
  if (!(error instanceof FunctionsHttpError)) return MESSAGES.internal;
  const failure = failureSchema.safeParse(await (error.context as Response).json().catch(() => null));
  return MESSAGES[failure.data?.error.code ?? 'internal'];
}

async function callBooks<T>(body: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('books', { body });
  if (error) throw new Error(await describeError(error));
  const parsed = z.object({ data: schema }).safeParse(data);
  if (!parsed.success) throw new Error(MESSAGES.internal);
  return parsed.data.data;
}

export function searchBooks(input: { query: string; category: BookCategory; page: number }): Promise<BookList> {
  return callBooks({ action: 'search', ...input }, bookListSchema);
}

export const isSameEdition = (a: EditionRef | Book, b: EditionRef | Book) => a.source === b.source && a.sourceItemId === b.sourceItemId;

export async function lookupEditions({ isbn13, chosen }: EditionTarget): Promise<BookList> {
  const sameIsbn = isbn13 ? await callBooks({ action: 'lookup', isbn13 }, bookListSchema) : { items: [], hasMore: false, isComplete: true };
  if (!chosen || sameIsbn.items.some((book) => isSameEdition(book, chosen))) return sameIsbn;
  const { items } = await callBooks({ action: 'lookup', ...chosen }, bookListSchema);
  return { ...sameIsbn, items: [...items, ...sameIsbn.items] };
}

/** 서재에 담은 책들의 정보를 요청한 순서대로 돌려준다. 서점에 없는 책은 null, 다시 물어볼 책은 Error다. */
export async function fetchBookDetails(refs: DetailRef[]): Promise<(Book | null | Error)[]> {
  const { books, isComplete } = await callBooks({ action: 'details', refs }, bookDetailsSchema);
  return books.map((book) => book ?? (isComplete ? null : new Error(MESSAGES.unavailable)));
}

/** 새로 만든 기록의 id를 돌려준다. */
async function insertEntry(editionId: string, status: ReadingStatus, genre: BookClass | null): Promise<string> {
  const { data, error } = await supabase.from('library_entries').insert({ edition_id: editionId, status, genre }).select('id').single();
  if (error) throw new Error(error.code === UNIQUE_VIOLATION ? '이미 서재에 담은 판본이에요.' : ADD_FAILED_MESSAGE);
  return data.id;
}

/** 갈래는 서점 분류로 어림해 채우고, 기록 화면에서 바꿀 수 있다. */
export async function addToLibrary({ source, sourceItemId, bookClass }: Book, status: ReadingStatus): Promise<string> {
  const { editionId } = await callBooks({ action: 'register', source, sourceItemId }, registeredEditionSchema);
  return insertEntry(editionId, status, bookClass);
}

/** 서점 목록에 없는 표지는 판본 이름으로, 아예 없는 책은 제목으로 구별한다. */
export type CustomEdition = { isbn13: string; edition_label: string } | ({ isbn13?: string; title: string } & Partial<BookInfo>);

function parseCustomEdition(edition: CustomEdition) {
  if ('title' in edition) {
    const { isbn13, ...info } = edition;
    const parsed = bookInfoSchema.safeParse({ author: null, publisher: null, ...info });
    if (!parsed.success) throw new Error('제목을 1자 이상 300자 이하로 적어 주세요.');
    return { ...(isbn13 ? { isbn13 } : {}), ...parsed.data };
  }
  const parsed = editionLabelSchema.safeParse(edition.edition_label);
  if (!parsed.success) throw new Error('이름을 1자 이상 100자 이하로 적어 주세요.');
  return { isbn13: edition.isbn13, edition_label: parsed.data };
}

/** 서점에 없는 판본(다른 서점의 리커버, 독립출판 등)을 나만 보는 판본으로 만들어 담는다. */
export async function addCustomEditionToLibrary(edition: CustomEdition, status: ReadingStatus, genre: BookClass | null = null): Promise<string> {
  const fields = parseCustomEdition(edition);
  const { data, error } = await supabase.from('book_editions')
    .insert({ source: 'user', ...fields }).select('id').single();
  if (error) throw new Error(ADD_FAILED_MESSAGE);
  try {
    return await insertEntry(data.id, status, genre);
  } catch (entryError) {
    await supabase.from('book_editions').delete().eq('id', data.id);
    throw entryError;
  }
}
