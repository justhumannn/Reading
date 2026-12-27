import type { SummaryBook } from '@/features/search/BookSummary';
import type { Book, DetailRef } from '@/features/search/contract';

import type { LibraryEntry } from './entry';

/** 서점에 물어볼 때 쓰는 식별자. 제목까지 직접 적은 책은 물어볼 것이 없다. */
export function toDetailRef({ source, sourceItemId, isbn13, title }: LibraryEntry['edition']): DetailRef | null {
  if (source !== 'user') return sourceItemId ? { source, sourceItemId } : null;
  return isbn13 && !title ? { isbn13 } : null;
}

function toFallbackTitle({ isbn13, label }: LibraryEntry['edition'], isLoading: boolean): string {
  if (label) return label;
  if (isLoading) return '책 정보를 불러오는 중';
  return isbn13 ? `ISBN ${isbn13}` : '책 정보를 불러오지 못했어요';
}

/** 내가 찍은 표지, 서점 표지 순으로 보여준다. 직접 이름 붙인 리커버는 서점 표지와 다르므로 비워 둔다. */
export function toDisplayBook({ edition }: LibraryEntry, book: Book | null | undefined, isLoading: boolean, photoUrl: string | undefined): SummaryBook {
  const isCustom = edition.source === 'user';
  const title = edition.title ?? book?.title;
  return {
    title: title ? title + (edition.label ? ` (${edition.label})` : '') : toFallbackTitle(edition, isLoading),
    author: edition.author ?? book?.author ?? '',
    publisher: edition.publisher ?? book?.publisher ?? '',
    publishedOn: isCustom ? null : book?.publishedOn ?? null,
    pages: book?.pages ?? null,
    coverUrl: photoUrl ?? (isCustom ? null : book?.coverUrl ?? null),
    productUrl: book?.productUrl ?? null,
  };
}
