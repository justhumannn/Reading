import type { ReadingStatus } from './libraryService';

export const STATUS_LABELS: readonly (readonly [ReadingStatus, string])[] = [
  ['finished', '완독'],
  ['reading', '읽는 중'],
  ['owned', '보유 중'],
  ['want', '읽고 싶음'],
];
