import { z } from 'zod';

export const BOOK_INFO_LIMITS = { title: 300, author: 300, publisher: 200 } as const;

const optionalText = (limit: number) => z.string().trim().max(limit).nullable().transform((value) => value || null);

/** 직접 등록하는 책의 정보. 제목만 있으면 된다. */
export const bookInfoSchema = z.object({
  title: z.string().trim().min(1).max(BOOK_INFO_LIMITS.title),
  author: optionalText(BOOK_INFO_LIMITS.author),
  publisher: optionalText(BOOK_INFO_LIMITS.publisher),
});
export type BookInfo = z.output<typeof bookInfoSchema>;
