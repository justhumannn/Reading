import type { Book, BookList } from './contract';

export const ISBN = '9791100000014';

export const makeBook = (overrides: Partial<Book> = {}): Book => ({
  source: 'yes24', sourceItemId: '1', isbn13: ISBN, title: '밤의 서재', author: '모의 저자', publisher: '모의 출판사',
  publishedOn: '2024-03-15', pages: 320, format: '국내도서', bookClass: '문학', lengthMm: 210, thicknessMm: 21, coverUrl: 'https://image.yes24.com/goods/1/L', spineUrl: null,
  productUrl: 'https://www.yes24.com/product/goods/1', ...overrides,
});
export const recover = makeBook({ sourceItemId: '2', title: '밤의 서재 (리커버)', publishedOn: '2026-05-01' });
export const makeList = (items: Book[], overrides: Partial<BookList> = {}): BookList => ({ items, hasMore: false, isComplete: true, ...overrides });
