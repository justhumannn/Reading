import { formatDateInput, isRealDate, shiftMonth, toCalendarDays, toLocalDate } from './date';

test('숫자만 적어도 날짜 모양으로 맞춘다', () => {
  expect(formatDateInput('20261228')).toBe('2026-12-28');
  expect(formatDateInput('202612')).toBe('2026-12');
  expect(formatDateInput('2026-12-281')).toBe('2026-12-28');
});

test('오늘 날짜는 기기의 시간대를 따른다', () => {
  expect(toLocalDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
});

test('달력에 있는 날짜만 날짜로 본다', () => {
  expect(isRealDate('2028-02-29')).toBe(true);
  expect(isRealDate('2026-02-29')).toBe(false);
  expect(isRealDate('2026-12')).toBe(false);
});

test('해를 넘겨 달을 옮긴다', () => {
  expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  expect(shiftMonth('2026-05', -12)).toBe('2025-05');
});

test('일요일부터 여섯 주를 늘어놓고, 그 달이 아닌 자리는 비운다', () => {
  const days = toCalendarDays('2026-12');
  expect(days).toHaveLength(42);
  // 2026년 12월 1일은 화요일이다.
  expect(days.slice(0, 4)).toEqual([null, null, '2026-12-01', '2026-12-02']);
  expect(days.filter(Boolean)).toHaveLength(31);
  expect(toCalendarDays('2028-02').filter(Boolean).at(-1)).toBe('2028-02-29');
});
