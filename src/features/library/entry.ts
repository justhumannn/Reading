import { z } from 'zod';

import { placeSchema } from '@/features/places/place';
import { bookClassSchema } from '@/features/search/contract';

export const readingStatusSchema = z.enum(['want', 'reading', 'finished']);
export type ReadingStatus = z.infer<typeof readingStatusSchema>;

export const ENTRY_COLUMNS = `id, user_id, status, rating, review, genre, total_pages, current_page, started_on, finished_on, cover_photo_at, spine_photo_at,
  edition:book_editions(id, source, source_item_id, isbn13, edition_label, title, author, publisher),
  place:places(id, source, name, category, address)`;

const text = z.string().nullable();

export const entryRowSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  status: readingStatusSchema,
  rating: z.number().nullable(),
  review: text,
  genre: bookClassSchema.nullable(),
  total_pages: z.number().nullable(),
  current_page: z.number(),
  started_on: text,
  finished_on: text,
  cover_photo_at: text,
  spine_photo_at: text,
  edition: z.object({
    id: z.string(), source: z.enum(['yes24', 'nl', 'user']), source_item_id: text, isbn13: text, edition_label: text, title: text, author: text, publisher: text,
  }),
  place: placeSchema.nullable(),
}).transform((row) => ({
  id: row.id,
  userId: row.user_id,
  status: row.status,
  rating: row.rating,
  review: row.review,
  genre: row.genre,
  totalPages: row.total_pages,
  currentPage: row.current_page,
  startedOn: row.started_on,
  finishedOn: row.finished_on,
  coverPhotoAt: row.cover_photo_at,
  spinePhotoAt: row.spine_photo_at,
  edition: {
    id: row.edition.id,
    source: row.edition.source,
    sourceItemId: row.edition.source_item_id,
    isbn13: row.edition.isbn13,
    label: row.edition.edition_label,
    title: row.edition.title,
    author: row.edition.author,
    publisher: row.edition.publisher,
  },
  place: row.place,
}));

/** 서재에 담은 책 한 권과 그 기록. */
export type LibraryEntry = z.output<typeof entryRowSchema>;
