import { bookClassSchema } from '@/features/search/contract';

import { bookClasses, colors } from './theme';

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(a: string, b: string): number {
  const [darker, lighter] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (lighter! + 0.05) / (darker! + 0.05);
}

test.each([
  ['본문', colors.ink, colors.shelf],
  ['보조 글자', colors.inkMuted, colors.shelf],
  ['오류', colors.error, colors.shelf],
  ['입력한 글자', colors.ink, colors.label],
  ['버튼 글자', colors.label, colors.ink],
])('%s의 명암비는 4.5:1 이상이다', (_, foreground, background) => {
  expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
});

test('입력칸 테두리의 명암비는 3:1 이상이다', () => {
  expect(contrast(colors.fieldBorder, colors.label)).toBeGreaterThanOrEqual(3);
  expect(contrast(colors.fieldBorder, colors.shelf)).toBeGreaterThanOrEqual(3);
});

test('서버와 앱이 같은 갈래를 같은 순서로 쓴다', () => {
  expect(Object.keys(bookClasses)).toEqual(bookClassSchema.options);
  expect(Object.values(bookClasses).map(({ code }) => code)).toEqual(bookClassSchema.options.map((_, index) => `${index}00`));
});

test('책 갈래마다 색이 다르다', () => {
  expect(new Set(Object.values(bookClasses).map(({ color }) => color)).size).toBe(10);
});
