import { makeBook } from '@/features/search/testBooks';

import { layOutSpine, toSpine } from './spine';
import { customEdition, makeEntry } from './testEntries';

const STORE_SPINE = 'https://image.yes24.com/goods/1/SIDE/L';
const book = makeBook({ spineUrl: STORE_SPINE, lengthMm: 200, thicknessMm: 20 });
const spine = toSpine(makeEntry({ genre: '문학' }), book, undefined);

test('서점 판본은 서점의 책등 사진과 실제 크기를 쓴다', () => {
  expect(spine).toMatchObject({ bookClass: '문학', lengthMm: 200, thicknessMm: 20, imageUrl: STORE_SPINE, isOwnPhoto: false });
});

test('내가 찍은 책등이 서점 사진보다 먼저다', () => {
  expect(toSpine(makeEntry(), book, 'https://photo')).toMatchObject({ imageUrl: 'https://photo', isOwnPhoto: true });
});

test('다른 리커버에는 서점의 책등 사진을 쓰지 않는다', () => {
  expect(toSpine(makeEntry({ edition: customEdition({ title: null, isbn13: '9791100000014', label: '리커버' }) }), book, undefined)).toMatchObject({ imageUrl: null, lengthMm: 200 });
});

test('두께를 모르면 쪽수로 어림하고, 쪽수도 모르면 보통 책으로 본다', () => {
  const unknown = { lengthMm: null, thicknessMm: null };
  expect(toSpine(makeEntry({ totalPages: 600 }), makeBook({ ...unknown, pages: 300 }), undefined).thicknessMm).toBe(39);
  expect(toSpine(makeEntry({ totalPages: null }), makeBook({ ...unknown, pages: 300 }), undefined).thicknessMm).toBeCloseTo(19.5);
  expect(toSpine(makeEntry({ totalPages: null }), null, undefined)).toMatchObject({ lengthMm: 210, thicknessMm: 20 });
});

test('긴 책은 길게, 두꺼운 책은 두껍게 쌓는다', () => {
  const small = layOutSpine(spine, 'a', 375, null);
  const large = layOutSpine({ ...spine, lengthMm: 240, thicknessMm: 40 }, 'a', 375, null);
  expect(small).toMatchObject({ width: 300, height: 32 });
  expect(large.width).toBe(360);
  expect(large.height).toBe(60);
});

test('사진이 있으면 사진 비율을 따르고, 가로로 찍은 사진은 돌리지 않는다', () => {
  expect(layOutSpine(spine, 'a', 375, { width: 50, height: 400 })).toMatchObject({ width: 300, height: 37.5, isUpright: true, hasImage: true });
  expect(layOutSpine({ ...spine, isOwnPhoto: true }, 'a', 375, { width: 400, height: 50 })).toMatchObject({ height: 37.5, isUpright: false, hasImage: true });
});

test('서점의 이미지 준비중 그림은 책등으로 쓰지 않는다', () => {
  expect(layOutSpine(spine, 'a', 375, { width: 280, height: 400 }).hasImage).toBe(false);
  expect(layOutSpine({ ...spine, isOwnPhoto: true }, 'a', 375, { width: 280, height: 400 }).hasImage).toBe(true);
});

test('아주 얇거나 두꺼운 책도 누를 수 있고 화면을 넘지 않는다', () => {
  expect(layOutSpine({ ...spine, thicknessMm: 3 }, 'a', 375, null).height).toBe(32);
  expect(layOutSpine({ ...spine, thicknessMm: 300, lengthMm: 500 }, 'a', 375, null)).toMatchObject({ width: 375, height: 120, left: 0 });
});

test('어긋난 자리는 책마다 다르되 늘 같고, 가운데에서 조금만 벗어난다', () => {
  const lefts = ['a', 'b', 'c', 'd', 'entry-1'].map((id) => layOutSpine(spine, id, 375, null).left);
  expect(new Set(lefts).size).toBeGreaterThan(2);
  expect(layOutSpine(spine, 'a', 375, null).left).toBe(lefts[0]);
  // 폭 300인 책을 375 화면 가운데에 두면 왼쪽이 37.5다.
  lefts.forEach((left) => expect(Math.abs(left - 37.5)).toBeLessThanOrEqual(12));
});

test('화면을 거의 채우는 책도 어긋나서 화면 밖으로 나가지 않는다', () => {
  ['a', 'b', 'c', 'd', 'entry-1'].forEach((id) => {
    const { left, width } = layOutSpine({ ...spine, lengthMm: 246 }, id, 375, null);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + width).toBeLessThanOrEqual(375);
  });
});
