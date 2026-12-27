/** 앱과 서버 함수가 함께 쓰는 요청·응답 형식. */
import { z } from 'zod';

import { toIsbn13 } from './isbn.ts';

export const isbn13Schema = z.string().refine((value) => toIsbn13(value) === value, '올바른 ISBN이 아닙니다');
const yes24ItemIdSchema = z.string().regex(/^\d{1,18}$/);

/** 한국십진분류의 열 갈래. 순서가 분류 기호의 첫 자리(0~9)다. */
export const bookClassSchema = z.enum(['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사']);
export type BookClass = z.infer<typeof bookClassSchema>;

export const bookSchema = z.object({
  source: z.enum(['yes24', 'nl']),
  sourceItemId: z.string(),
  isbn13: z.string().nullable(),
  title: z.string(),
  author: z.string(),
  publisher: z.string(),
  publishedOn: z.string().nullable(),
  pages: z.number().nullable(),
  format: z.string(),
  bookClass: bookClassSchema.nullable(),
  /** 책등의 길이와 두께. */
  lengthMm: z.number().nullable(),
  thicknessMm: z.number().nullable(),
  coverUrl: z.string().nullable(),
  spineUrl: z.string().nullable(),
  productUrl: z.string().nullable(),
});
export type Book = z.infer<typeof bookSchema>;

/** isComplete가 false면 조회 일부가 실패해 빠진 책이나 판본이 있을 수 있다. */
export const bookListSchema = z.object({ items: z.array(bookSchema), hasMore: z.boolean(), isComplete: z.boolean() });
export type BookList = z.infer<typeof bookListSchema>;

export const registeredEditionSchema = z.object({ editionId: z.string() });
export type RegisteredEdition = z.infer<typeof registeredEditionSchema>;

export const categorySchema = z.enum(['BOOK', 'FOREIGN', 'EBOOK']);
export type BookCategory = z.infer<typeof categorySchema>;

export const MAX_QUERY_LENGTH = 100;
export const MAX_PAGE = 50;

/** 국립중앙도서관 자료는 별도 상품 번호가 없어 ISBN이 식별자다. */
export const editionRefSchema = z.discriminatedUnion('source', [
  z.object({ source: z.literal('yes24'), sourceItemId: yes24ItemIdSchema }),
  z.object({ source: z.literal('nl'), sourceItemId: isbn13Schema }),
]);
export type EditionRef = z.infer<typeof editionRefSchema>;

const searchSchema = z.object({
  action: z.literal('search'),
  query: z.string().trim().min(1).max(MAX_QUERY_LENGTH),
  category: categorySchema.default('BOOK'),
  page: z.number().int().min(1).max(MAX_PAGE).default(1),
});
const lookupSchema = z.union([
  z.object({ action: z.literal('lookup'), isbn13: isbn13Schema }),
  z.object({ action: z.literal('lookup') }).and(editionRefSchema),
]);
const registerSchema = z.object({ action: z.literal('register') }).and(editionRefSchema);

export const MAX_DETAIL_REFS = 20;
const detailRefSchema = z.union([z.object({ isbn13: isbn13Schema }), editionRefSchema]);
export type DetailRef = z.infer<typeof detailRefSchema>;
const detailsSchema = z.object({ action: z.literal('details'), refs: z.array(detailRefSchema).min(1).max(MAX_DETAIL_REFS) });

/** 요청한 순서와 같다. isComplete가 false면 null 중에 다시 물어보면 찾을 수 있는 책이 있다. */
export const bookDetailsSchema = z.object({ books: z.array(bookSchema.nullable()), isComplete: z.boolean() });
export type BookDetails = z.infer<typeof bookDetailsSchema>;

export const requestSchema = z.union([searchSchema, lookupSchema, registerSchema, detailsSchema]);
export type SearchRequest = z.infer<typeof searchSchema>;
export type LookupRequest = z.infer<typeof lookupSchema>;
export type RegisterRequest = z.infer<typeof registerSchema>;
export type DetailsRequest = z.infer<typeof detailsSchema>;

export const errorCodeSchema = z.enum([
  'unauthorized', 'invalid_request', 'not_found', 'rate_limited', 'busy', 'not_configured', 'unavailable', 'internal',
]);
export type BookErrorCode = z.infer<typeof errorCodeSchema>;
