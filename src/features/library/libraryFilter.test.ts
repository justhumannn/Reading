import { describeFilter, describeShown, type LibraryFilter, NO_FILTER, resolveFilter } from './libraryFilter';

const TODAY = '2026-12-28';
const resolve = (changes: Partial<LibraryFilter>) => resolveFilter({ ...NO_FILTER, ...changes }, TODAY);

test('아무것도 고르지 않으면 모든 책을 보여준다', () => {
  expect(resolve({})).toEqual({ query: { status: null, genre: null, from: null, to: null }, error: null });
});

test('다 읽지 않은 책을 볼 때는 골라 둔 기간을 따지지 않는다', () => {
  expect(resolve({ status: 'reading', period: 'year' })).toEqual({ query: { status: 'reading', genre: null, from: null, to: null }, error: null });
  expect(resolve({ status: 'want', period: 'custom', from: '2026-02-31' }).error).toBeNull();
  expect(resolve({ status: 'finished', period: 'year' }).query).toMatchObject({ status: 'finished', from: '2026-01-01' });
});

test.each([
  ['month', '2026-12-01', '2026-12-31'],
  ['year', '2026-01-01', '2026-12-31'],
  ['lastYear', '2025-01-01', '2025-12-31'],
] as const)('기간 %s는 그때 다 읽은 책을 뜻한다', (period, from, to) => {
  expect(resolve({ period }).query).toEqual({ status: 'finished', genre: null, from, to });
});

test('2월의 마지막 날도 맞게 구한다', () => {
  expect(resolveFilter({ ...NO_FILTER, period: 'month' }, '2028-02-10').query.to).toBe('2028-02-29');
});

test('직접 정한 기간은 한쪽만 적어도 된다', () => {
  expect(resolve({ period: 'custom', from: '2026-03-01' }).query).toMatchObject({ status: 'finished', from: '2026-03-01', to: null });
  expect(resolve({ period: 'custom' }).query).toMatchObject({ status: null, from: null, to: null });
});

test('적는 중인 날짜는 기다리고, 잘못된 날짜와 뒤바뀐 기간은 알려준다', () => {
  expect(resolve({ period: 'custom', from: '2026-0' })).toMatchObject({ query: { from: null }, error: null });
  expect(resolve({ period: 'custom', from: '2026-02-31' })).toMatchObject({ query: { from: null }, error: expect.stringContaining('2026-01-31처럼') });
  expect(resolve({ period: 'custom', from: '2026-03-01', to: '2026-02-01' })).toMatchObject({ query: { from: null, to: null }, error: expect.stringContaining('시작한 날이 더 늦어요') });
});

test('걸어 둔 조건을 한 줄로 적는다', () => {
  expect(describeFilter(resolve({}).query, NO_FILTER)).toBeNull();
  const describe = (changes: Partial<LibraryFilter>) => describeFilter(resolve(changes).query, { ...NO_FILTER, ...changes });
  expect(describe({ genre: '문학', period: 'year' })).toBe('문학, 완독, 올해');
  expect(describe({ status: 'finished', period: 'year' })).toBe('올해');
  expect(describe({ genre: '총류' })).toBe('총류·컴퓨터');
  expect(describe({ status: 'reading', genre: 'none' })).toBe('갈래 없음');
  expect(describe({ period: 'custom', from: '2026-03-01' })).toBe('완독, 2026-03-01부터');
  expect(describe({ period: 'custom', to: '2026-03-01' })).toBe('완독, 2026-03-01까지');
  expect(describe({ period: 'custom', from: '2026-03-01', to: '2026-04-01' })).toBe('완독, 2026-03-01부터 2026-04-01까지');
  expect(describe({ status: 'reading' })).toBeNull();
});

test('홈에서 보고 있는 상태와 기간을 적는다', () => {
  const describe = (changes: Partial<LibraryFilter>) => describeShown(resolve(changes).query, changes.period ?? 'all');
  expect(describe({})).toBe('전체 보기');
  expect(describe({ status: 'owned' })).toBe('보유 중');
  expect(describe({ status: 'finished', period: 'year' })).toBe('완독, 올해');
  expect(describe({ period: 'year' })).toBe('완독, 올해');
  expect(describe({ status: 'reading', period: 'year' })).toBe('읽는 중');
});
