import type { LibraryEntry } from './entry';

export const makeEntry = (overrides: Partial<LibraryEntry> = {}): LibraryEntry => ({
  id: 'entry-1', userId: 'user-1', status: 'reading', rating: null, review: null, genre: null, totalPages: 320, currentPage: 120,
  startedOn: '2026-12-01', finishedOn: null, coverPhotoAt: null, spinePhotoAt: null, placePhotoAt: null, place: null, isShared: false, isHidden: false,
  edition: { id: 'edition-1', source: 'yes24', sourceItemId: '1', isbn13: '9791100000014', label: null, title: null, author: null, publisher: null },
  ...overrides,
});

export const customEdition = (overrides: Partial<LibraryEntry['edition']> = {}): LibraryEntry['edition'] => ({
  id: 'edition-2', source: 'user', sourceItemId: null, isbn13: null, label: null, title: '독립출판 책', author: '모의 저자', publisher: null, ...overrides,
});
