import type { Place } from './place';

export const makePlace = (overrides: Partial<Place> = {}): Place => ({
  id: 'place-1', source: 'shop', name: '모의커피 한바다점', category: '카페', address: '모의특별시 모의로 1', distanceM: null, ...overrides,
});
