/** 날짜는 'YYYY-MM-DD', 달은 'YYYY-MM' 글자로 다룬다. 글자 순서가 곧 날짜 순서라 그대로 견줄 수 있다. */

export const DAYS_IN_WEEK = 7;
/** 어느 달이든 여섯 주면 들어간다. 줄 수를 늘 같게 해, 달을 넘겨도 달력의 크기가 바뀌지 않는다. */
const CALENDAR_CELLS = 6 * DAYS_IN_WEEK;

const firstDayOf = (month: string): Date => new Date(`${month}-01T00:00:00Z`);

export function toLocalDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatDateInput(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('-');
}

export function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export const toMonth = (date: string): string => date.slice(0, 7);

/** 화면 읽기 프로그램이 읽을 날짜. */
export function describeDay(date: string, today: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일${date === today ? ', 오늘' : ''}`;
}

export function shiftMonth(month: string, count: number): string {
  const first = firstDayOf(month);
  return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + count, 1)).toISOString().slice(0, 7);
}

/** 한 달을 일요일부터 늘어놓은 칸. 그 달이 아닌 자리는 null이다. */
export function toCalendarDays(month: string): (string | null)[] {
  const offset = firstDayOf(month).getUTCDay();
  return Array.from({ length: CALENDAR_CELLS }, (_, index) => {
    const date = `${month}-${String(index - offset + 1).padStart(2, '0')}`;
    return isRealDate(date) ? date : null;
  });
}
