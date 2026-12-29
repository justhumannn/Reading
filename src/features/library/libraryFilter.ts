import { isRealDate } from '@/lib/date';
import { type BookClass, bookClasses } from '@/theme';

import type { ReadingStatus } from './entry';
import { DATE_FORMAT_HINT } from './recordDraft';
import { STATUS_LABELS } from './statusLabels';

export type GenreFilter = BookClass | 'none';
export type Period = 'all' | 'month' | 'year' | 'lastYear' | 'custom';

/** 화면에서 고른 그대로의 값. from과 to는 직접 정한 기간의 입력칸이다. */
export type LibraryFilter = { status: ReadingStatus | 'all'; genre: GenreFilter | 'all'; period: Period; from: string; to: string };

/** 서버에 묻는 조건. null이면 따지지 않는다. hasReview는 독후감을 쓴 책만 찾고, isOldestFirst는 순서를 뒤집어 오래된 책부터 가져온다. */
export type LibraryQuery = { status: ReadingStatus | null; genre: GenreFilter | null; from: string | null; to: string | null; hasReview?: true; isOldestFirst?: true };

export const NO_FILTER: LibraryFilter = { status: 'all', genre: 'all', period: 'all', from: '', to: '' };

export const PERIOD_LABELS: readonly (readonly [Period, string])[] = [
  ['all', '전체'], ['month', '이번 달'], ['year', '올해'], ['lastYear', '지난해'], ['custom', '직접 정하기'],
];

const DATE_LENGTH = 10;

type Range = { from: string | null; to: string | null; error: string | null };

function resolveCustom({ from, to }: LibraryFilter): Range {
  const none = { from: null, to: null };
  const typed = [from, to].filter((value) => value.length === DATE_LENGTH);
  if (!typed.every(isRealDate)) return { ...none, error: `날짜를 ${DATE_FORMAT_HINT}` };
  const range = { from: typed.includes(from) ? from : null, to: typed.includes(to) ? to : null };
  if (range.from && range.to && range.from > range.to) return { ...none, error: '시작한 날이 더 늦어요. 날짜를 바꿔 주세요.' };
  return { ...range, error: null };
}

function resolvePeriod(filter: LibraryFilter, today: string): Range {
  const year = Number(today.slice(0, 4));
  const month = today.slice(0, 7);
  switch (filter.period) {
    case 'all': return { from: null, to: null, error: null };
    case 'month': return { from: `${month}-01`, to: `${month}-${new Date(Date.UTC(year, Number(month.slice(5)), 0)).getUTCDate()}`, error: null };
    case 'year': return { from: `${year}-01-01`, to: `${year}-12-31`, error: null };
    case 'lastYear': return { from: `${year - 1}-01-01`, to: `${year - 1}-12-31`, error: null };
    case 'custom': return resolveCustom(filter);
  }
}

/** 기간은 다 읽은 날로 따지므로, 아직 다 읽지 않은 책을 볼 때는 고를 수 없다. */
export const canChoosePeriod = ({ status }: LibraryFilter): boolean => status === 'all' || status === 'finished';

export function resolveFilter(filter: LibraryFilter, today: string): { query: LibraryQuery; error: string | null } {
  const { from, to, error } = canChoosePeriod(filter) ? resolvePeriod(filter, today) : { from: null, to: null, error: null };
  const hasPeriod = from !== null || to !== null;
  const status = hasPeriod ? 'finished' : filter.status === 'all' ? null : filter.status;
  return { query: { status, genre: filter.genre === 'all' ? null : filter.genre, from, to }, error };
}

/** 걸어 둔 기간. 전체 기간이면 null이다. */
export function describePeriod({ from, to }: LibraryQuery, period: Period): string | null {
  if (!from && !to) return null;
  if (period !== 'custom') return PERIOD_LABELS.find(([value]) => value === period)?.[1] ?? null;
  return [from && `${from}부터`, to && `${to}까지`].filter(Boolean).join(' ');
}

/** 홈 위에 적는, 지금 보고 있는 책의 읽기 상태와 기간. */
export function describeShown(query: LibraryQuery, period: Period): string {
  const status = STATUS_LABELS.find(([value]) => value === query.status)?.[1] ?? '전체 보기';
  return [status, describePeriod(query, period)].filter(Boolean).join(', ');
}

/** 걸어 둔 갈래와 기간. 아무것도 걸지 않았으면 null이다. 읽기 상태는 화면 위에 보이므로, 기간 때문에 완독만 남았을 때만 적는다. */
export function describeFilter(query: LibraryQuery, filter: LibraryFilter): string | null {
  const genre = query.genre === 'none' ? '갈래 없음' : query.genre && bookClasses[query.genre].label;
  const period = describePeriod(query, filter.period);
  return [genre, period && filter.status === 'all' && '완독', period].filter(Boolean).join(', ') || null;
}
