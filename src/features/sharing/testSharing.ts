import type { SharedBook, SharedPlace } from './sharedPlace';

export const makeSharedPlace = (overrides: Partial<SharedPlace> = {}): SharedPlace => ({
  id: 'place-1', source: 'shop', name: '모의커피 한바다점', category: '카페', address: '모의특별시 모의로 1', lat: 37.5, lng: 126.5, bookCount: 2, photoEntryId: null, ...overrides,
});

export const makeSharedBook = (overrides: Partial<SharedBook> = {}): SharedBook => ({
  id: 'entry-1', hasCover: false, hasPlacePhoto: false, isMine: false,
  edition: { id: 'entry-1', source: 'yes24', sourceItemId: '1', isbn13: '9791100000014', label: null, title: null, author: null, publisher: null },
  ...overrides,
});
