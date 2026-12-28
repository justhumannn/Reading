import type { Place } from '@/features/places/place';
import type { BookClass } from '@/theme';

import type { LibraryEntry, ReadingStatus } from './entry';

/** 입력칸에 적힌 그대로의 값. */
export type RecordDraft = {
  status: ReadingStatus;
  genre: BookClass | null;
  rating: number | null;
  review: string;
  currentPage: string;
  totalPages: string;
  startedOn: string;
  finishedOn: string;
  place: Place | null;
  isShared: boolean;
};

export type RecordChanges = {
  status: ReadingStatus;
  genre: BookClass | null;
  rating?: number | null;
  review?: string | null;
  current_page?: number;
  total_pages?: number | null;
  started_on?: string | null;
  finished_on?: string | null;
  place_id?: string | null;
  shared_place_id?: string | null;
};

type ParseResult = { ok: true; changes: RecordChanges } | { ok: false; message: string };

export const MAX_REVIEW_LENGTH = 10_000;
const MAX_PAGES = 100_000;

export const DATE_FORMAT_HINT = '2026-01-31처럼 적어 주세요.';

class DraftError extends Error {}

export function toDraft(entry: LibraryEntry, bookPages: number | null): RecordDraft {
  return {
    status: entry.status,
    genre: entry.genre,
    rating: entry.rating,
    review: entry.review ?? '',
    currentPage: entry.currentPage > 0 ? String(entry.currentPage) : '',
    totalPages: String(entry.totalPages ?? bookPages ?? ''),
    startedOn: entry.startedOn ?? '',
    finishedOn: entry.finishedOn ?? '',
    place: entry.place,
    isShared: entry.isShared,
  };
}

export function hasChanged(saved: RecordDraft, edits: Partial<RecordDraft>): boolean {
  const { place, ...fields } = edits;
  // 같은 장소를 다시 골라도 거리처럼 저장하지 않는 값은 달라질 수 있다.
  if (place !== undefined && place?.id !== saved.place?.id) return true;
  return (Object.keys(fields) as (keyof typeof fields)[]).some((field) => fields[field] !== saved[field]);
}

export function toLocalDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatDateInput(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('-');
}

export function changeStatus(draft: RecordDraft, status: ReadingStatus, today: string): RecordDraft {
  if (status === 'reading') return { ...draft, status, startedOn: draft.startedOn || today };
  if (status === 'finished') return { ...draft, status, finishedOn: draft.finishedOn || today };
  return { ...draft, status };
}

/** 공개하겠다는 뜻은 그 장소에만 통한다. 다른 장소로 바꾸면 다시 물어본다. */
export function changePlace(draft: RecordDraft, place: Place | null): Pick<RecordDraft, 'place' | 'isShared'> {
  return { place, isShared: draft.isShared && place?.id === draft.place?.id };
}

function parsePages(value: string, name: string, min: number): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const pages = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
  if (!(pages >= min && pages <= MAX_PAGES)) throw new DraftError(`${name}는 ${min} 이상의 숫자로 적어 주세요.`);
  return pages;
}

export function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function parseDate(value: string, name: string, today: string): string | null {
  if (value === '') return null;
  if (!isRealDate(value)) throw new DraftError(`${name}을 ${DATE_FORMAT_HINT}`);
  if (value > today) throw new DraftError(`${name}이 아직 오지 않은 날짜예요.`);
  return value;
}

/**
 * 지금 상태에서 화면에 보이는 값만 저장한다. 숨은 값은 건드리지 않아, 상태를 되돌리면 다시 볼 수 있다.
 * 다만 다시 읽기 시작한 책의 다 읽은 날은 비운다. 새로 적을 시작한 날보다 빠를 수 있어서다.
 */
function toChanges(draft: RecordDraft, today: string, isSharingEdited: boolean): RecordChanges {
  const { status, genre } = draft;
  if (status === 'want') return { status, genre };

  const totalPages = parsePages(draft.totalPages, '전체 쪽수', 1);
  const currentPage = parsePages(draft.currentPage, '읽은 쪽수', 0) ?? 0;
  const isFinished = status === 'finished';
  if (!isFinished && totalPages !== null && currentPage > totalPages) throw new DraftError('읽은 쪽수가 전체 쪽수보다 많아요.');

  const startedOn = parseDate(draft.startedOn, '시작한 날', today);
  const finishedOn = isFinished ? parseDate(draft.finishedOn, '다 읽은 날', today) : null;
  if (startedOn && finishedOn && finishedOn < startedOn) throw new DraftError('다 읽은 날이 시작한 날보다 빨라요.');

  const review = draft.review.trim();
  if (review.length > MAX_REVIEW_LENGTH) throw new DraftError('독후감은 10,000자까지 쓸 수 있어요.');

  return {
    status,
    genre,
    ...(isFinished ? { rating: draft.rating } : {}),
    review: review || null,
    current_page: isFinished ? totalPages ?? currentPage : currentPage,
    total_pages: totalPages,
    started_on: startedOn,
    finished_on: finishedOn,
    place_id: draft.place?.id ?? null,
    ...(isSharingEdited ? { shared_place_id: draft.isShared ? draft.place?.id ?? null : null } : {}),
  };
}

/** 공개 범위는 직접 고쳤을 때만 저장한다. 다른 기기에서 공개를 그만둔 책을 오래된 화면이 다시 공개하지 않게 한다. */
export function parseDraft(draft: RecordDraft, today: string, isSharingEdited: boolean): ParseResult {
  try {
    return { ok: true, changes: toChanges(draft, today, isSharingEdited) };
  } catch (error) {
    if (error instanceof DraftError) return { ok: false, message: error.message };
    throw error;
  }
}
