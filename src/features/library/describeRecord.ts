import { describeBook, type SummaryBook } from '@/features/search/BookSummary';
import { formatMonth } from '@/features/search/formatMonth';

import type { LibraryEntry } from './entry';
import { STATUS_LABELS } from './statusLabels';

function describeProgress({ status, currentPage, totalPages }: LibraryEntry): string | null {
  if (status !== 'reading') return null;
  if (totalPages !== null) return `${currentPage}/${totalPages}쪽`;
  return currentPage > 0 ? `${currentPage}쪽` : null;
}

/** 책 목록에서 보여주는 한 줄 기록. */
export function describeRecord(entry: LibraryEntry): string {
  const label = STATUS_LABELS.find(([status]) => status === entry.status)?.[1];
  const isFinished = entry.status === 'finished';
  return [
    label,
    describeProgress(entry),
    isFinished && entry.finishedOn && formatMonth(entry.finishedOn),
    isFinished && entry.rating !== null && `별점 ${entry.rating}`,
  ].filter(Boolean).join(', ');
}

/** 화면 읽기 프로그램이 읽을, 책과 기록을 합친 설명. */
export const describeEntry = (entry: LibraryEntry, book: SummaryBook): string =>
  `${describeBook({ ...book, publishedOn: null, pages: null })}, ${describeRecord(entry)}`;
