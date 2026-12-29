import { describeRecord } from './describeRecord';
import { makeEntry } from './testEntries';

test.each([
  [{ status: 'want' as const }, '읽고 싶음'],
  [{ status: 'owned' as const }, '보유 중'],
  [{}, '읽는 중, 120/320쪽'],
  [{ totalPages: null }, '읽는 중, 120쪽'],
  [{ totalPages: null, currentPage: 0 }, '읽는 중'],
  [{ status: 'finished' as const, finishedOn: '2026-12-28', rating: 4.5 }, '완독, 2026년 12월, 별점 4.5'],
  [{ status: 'finished' as const }, '완독'],
])('목록에서 기록을 한 줄로 요약한다 %#', (overrides, expected) => {
  expect(describeRecord(makeEntry(overrides))).toBe(expected);
});
