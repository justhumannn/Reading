import { z } from 'zod';

import { fromKdc } from './bookClass.ts';
import type { Book } from './contract.ts';
import { BookApiError } from './errors.ts';
import { toIsbn13 } from './isbn.ts';
import { buildUrl, requestJson, type SourceConfig } from './upstream.ts';

const PAGE_SIZE = 20;

const docSchema = z.object({
  TITLE: z.string().trim().min(1),
  EA_ISBN: z.string(),
  AUTHOR: z.string().nullish(),
  PUBLISHER: z.string().nullish(),
  PAGE: z.string().nullish(),
  PUBLISH_PREDATE: z.string().nullish(),
  EBOOK_YN: z.string().nullish(),
  KDC: z.string().nullish(),
  EA_ADD_CODE: z.string().nullish(),
});
const responseSchema = z.object({ docs: z.array(z.unknown()) });
const failureSchema = z.object({ ERR_CODE: z.string() });

function toBook(raw: unknown): Book | null {
  const parsed = docSchema.safeParse(raw);
  const isbn13 = parsed.success ? toIsbn13(parsed.data.EA_ISBN) : null;
  if (!parsed.success || !isbn13) return null;
  const doc = parsed.data;
  const date = /^(\d{4})(\d{2})(\d{2})$/.exec(doc.PUBLISH_PREDATE ?? '');
  return {
    source: 'nl',
    sourceItemId: isbn13,
    isbn13,
    title: doc.TITLE,
    author: doc.AUTHOR ?? '',
    publisher: doc.PUBLISHER ?? '',
    publishedOn: date ? `${date[1]}-${date[2]}-${date[3]}` : null,
    pages: Number(/\d+/.exec(doc.PAGE ?? '')?.[0] ?? 0) || null,
    format: doc.EBOOK_YN === 'Y' ? '전자책' : '종이책',
    bookClass: fromKdc(doc.KDC, doc.EA_ADD_CODE),
    lengthMm: null,
    thicknessMm: null,
    // 표지 이미지의 이용 조건을 확인하지 못해 쓰지 않는다.
    coverUrl: null,
    spineUrl: null,
    productUrl: null,
  };
}

export function createNationalLibrarySource({ apiKey, baseUrl, fetch: fetcher }: SourceConfig) {
  const request = async (params: Record<string, string>): Promise<Book[]> => {
    const url = buildUrl(baseUrl, 'SearchApi.do', {
      cert_key: apiKey, result_style: 'json', page_no: '1', page_size: String(PAGE_SIZE), ...params,
    });
    const { status, body } = await requestJson('국립중앙도서관', fetcher, url);
    const parsed = responseSchema.safeParse(body);
    if (!parsed.success) {
      const errorCode = failureSchema.safeParse(body).data?.ERR_CODE ?? '알 수 없는 형식';
      throw new BookApiError('unavailable', `국립중앙도서관 응답 ${status} ${errorCode}`);
    }
    return parsed.data.docs.map(toBook).filter((book) => book !== null);
  };

  return {
    searchTitle: (title: string, isEbook: boolean) => request({ title, ebook_yn: isEbook ? 'Y' : 'N' }),
    findByIsbn: async (isbn13: string) => (await request({ isbn: isbn13 })).find((book) => book.isbn13 === isbn13) ?? null,
  };
}

export type NationalLibrarySource = ReturnType<typeof createNationalLibrarySource>;
