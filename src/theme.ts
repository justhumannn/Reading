/** 색과 글꼴의 근거와 쓰는 법은 DESIGN.md에 있다. 색은 책에만 쓰고, 화면은 서가와 먹으로만 그린다. */
export const colors = {
  shelf: '#E9ECEB',
  label: '#FFFFFF',
  ink: '#16191A',
  inkPressed: '#3C4244',
  inkMuted: '#555D5F',
  fieldBorder: '#747D7F',
  emptySlot: '#9AA3A4',
  error: '#B3261E',
} as const;

/** 한국십진분류(KDC)의 열 갈래. 책등 색은 장식이 아니라 갈래를 뜻한다. */
export const bookClasses = {
  총류: { code: '000', color: '#5F6B73' },
  철학: { code: '100', color: '#5B4B8A' },
  종교: { code: '200', color: '#E3B23C' },
  사회과학: { code: '300', color: '#1F5FA8' },
  자연과학: { code: '400', color: '#1C7C54' },
  기술과학: { code: '500', color: '#E07A2B' },
  예술: { code: '600', color: '#D9517A' },
  언어: { code: '700', color: '#2A9DA5' },
  문학: { code: '800', color: '#BF2B2B' },
  역사: { code: '900', color: '#6E4A35' },
} as const;

export type BookClass = keyof typeof bookClasses;

/** 앱이 정한 제목에만 쓴다. 책 제목이나 사용자가 쓴 글은 시스템 글꼴로 보여준다. */
export const fonts = { heading: 'Pretendard-ExtraBold' } as const;

export const radius = 2;
