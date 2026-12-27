const BOOK_PREFIX = '978';
const ISBN13_PATTERN = /^97[89]\d{10}$/;
const ISBN10_PATTERN = /^\d{9}[\dX]$/;

function checkDigit13(first12: string): string {
  const sum = [...first12].reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  return String((10 - (sum % 10)) % 10);
}

function isValidIsbn10(value: string): boolean {
  if (!ISBN10_PATTERN.test(value)) return false;
  const sum = [...value].reduce((total, digit, index) => total + (digit === 'X' ? 10 : Number(digit)) * (10 - index), 0);
  return sum % 11 === 0;
}

/** 하이픈과 공백을 허용하고, 검사 숫자까지 맞는 ISBN만 13자리로 돌려준다. ISBN이 아니면 null. */
export function toIsbn13(input: string): string | null {
  const value = input.replace(/[\s-]/g, '').toUpperCase();
  if (isValidIsbn10(value)) {
    const first12 = BOOK_PREFIX + value.slice(0, 9);
    return first12 + checkDigit13(first12);
  }
  return ISBN13_PATTERN.test(value) && checkDigit13(value.slice(0, 12)) === value[12] ? value : null;
}
