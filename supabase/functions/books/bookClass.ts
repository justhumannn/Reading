import { type BookClass, bookClassSchema } from './contract.ts';

/** 인문학에 든 '문학', 학습법에 든 '법'처럼 다른 말의 일부는 걸리지 않게 한다. '인문계열' 같은 대학 계열은 갈래가 아니다. */
const RULES: readonly (readonly [RegExp, BookClass])[] = [
  [/인문(?!계열)|철학|심리|자기계발|자기관리|성공학/, '철학'],
  [/종교|불교|기독교|천주교/, '종교'],
  [/사회(?!계열)|경제|경영|정치|재테크|교육/, '사회과학'],
  [/자연과학|수학/, '자연과학'],
  [/건강|가정|요리|의학|공학/, '기술과학'],
  [/예술|미술|음악|엔터테인먼트/, '예술'],
  [/외국어|언어|영어|일본어|중국어/, '언어'],
  [/(?<!인)문학|소설|에세이|라이트노벨|로맨스|무협|판타지/, '문학'],
  [/역사(?!소설)|세계사|한국사|여행(?!영어|일본어|중국어)/, '역사'],
];

function classify(name: string): BookClass[] {
  // 다른 갈래의 말이 섞여도 뜻이 분명한 분류: 만화/라이트노벨, 프로그래밍 언어, 컴퓨터 공학.
  if (name.includes('만화')) return ['예술'];
  if (/^IT|컴퓨터|프로그래밍/.test(name)) return ['총류'];
  return RULES.filter(([pattern]) => pattern.test(name)).map(([, bookClass]) => bookClass);
}

/** 예스24 분류('국내도서-소설/시/희곡')를 열 갈래로 옮긴다. 가장 좁은 분류부터 보고, 두 갈래에 걸치면 정하지 않는다. */
export function fromStoreCategory(category: string | null | undefined): BookClass | null {
  const names = (category ?? '').split('-').slice(1).reverse();
  const matched = names.map((name) => classify(name.trim())).find((classes) => classes.length > 0);
  return matched?.length === 1 ? matched[0]! : null;
}

/** 한국십진분류 기호의 첫 자리, 또는 ISBN 부가기호 다섯 자리 중 내용 분류의 첫 자리. */
export function fromKdc(kdc: string | null | undefined, addCode: string | null | undefined): BookClass | null {
  const digit = /^\d/.exec(kdc?.trim() ?? '')?.[0] ?? /^\d{2}(\d)\d{2}$/.exec(addCode?.trim() ?? '')?.[1];
  return digit === undefined ? null : bookClassSchema.options[Number(digit)] ?? null;
}
