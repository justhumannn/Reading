import type { Book } from './contract.ts';

export const ISBN = '9788966260959';

export const yes24Item = (overrides: Record<string, unknown> = {}) => ({
  itemId: 11681152, title: '클린 코드', author: '로버트 C. 마틴', goodsType: '도서', adultYn: 'N', publisher: '인사이트',
  isbn13: ISBN, publishDate: '20131224', pages: 584, goodsSortNm: '국내도서-IT 모바일', width: 188, length: 254, height: 30,
  cover: 'https://image.yes24.com/goods/11681152/L', sideCover: 'https://image.yes24.com/goods/11681152/SIDE/L',
  link: 'https://www.yes24.com/product/goods/11681152', ...overrides,
});

export const yes24Response = (items: unknown[], totalCount = items.length) =>
  Response.json({ success: true, errorCode: null, data: { items, totalCount } });

export const yes24Error = (status: number, errorCode: string) =>
  Response.json({ success: false, message: '오류', data: null, errorCode }, { status });

export const book = (overrides: Partial<Book> = {}): Book => ({
  source: 'yes24', sourceItemId: '11681152', isbn13: ISBN, title: '클린 코드', author: '로버트 C. 마틴', publisher: '인사이트',
  publishedOn: '2013-12-24', pages: 584, format: '도서', bookClass: '총류', lengthMm: 254, thicknessMm: 30, coverUrl: 'https://image.yes24.com/goods/11681152/L',
  spineUrl: 'https://image.yes24.com/goods/11681152/SIDE/L', productUrl: 'https://www.yes24.com/product/goods/11681152', ...overrides,
});
