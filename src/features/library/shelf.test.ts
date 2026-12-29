import { fitTitleSize, layOutShelfBook, SHELF_HEIGHT, toBookcases, toShelves } from './shelf';

const size = { lengthMm: 200, thicknessMm: 40 };
const books = (...thicknesses: number[]) => thicknesses.map((thickness, index) => ({ id: index + 1, thickness }));
const idsOf = (shelves: { id: number }[][]) => shelves.map((shelf) => shelf.map(({ id }) => id));

test('긴 책은 높게, 두꺼운 책은 두껍게 세운다', () => {
  expect(layOutShelfBook(size, 1)).toEqual({ length: 103, thickness: 42 });
});

test('아주 얇거나 큰 책도 누를 수 있고 칸을 넘지 않는다', () => {
  expect(layOutShelfBook({ ...size, thicknessMm: 3 }, 1).thickness).toBe(26);
  expect(layOutShelfBook({ lengthMm: 500, thicknessMm: 300 }, 1)).toEqual({ length: SHELF_HEIGHT, thickness: 120 });
});

test('글자를 크게 쓰면 제목이 들어가게 얇은 책을 넓힌다', () => {
  expect(layOutShelfBook({ ...size, thicknessMm: 3 }, 2).thickness).toBeGreaterThanOrEqual(40);
});

test('한 줄을 꼭 채우면 그대로 두고, 조금이라도 넘치면 아래 칸으로 보낸다', () => {
  expect(idsOf(toShelves(books(40, 30, 30), 100))).toEqual([[1, 2, 3]]);
  expect(idsOf(toShelves(books(40, 30, 31), 100))).toEqual([[1, 2], [3]]);
});

test('책을 뒤에 더 꽂아도 앞의 책은 움직이지 않는다', () => {
  const before = idsOf(toShelves(books(60, 50, 40), 100));
  const after = idsOf(toShelves(books(60, 50, 40, 10, 70), 100));
  expect(before).toEqual([[1], [2, 3]]);
  expect(after).toEqual([[1], [2, 3, 4], [5]]);
});

test('책이 없으면 칸도 없고, 칸보다 두꺼운 책은 혼자 한 칸을 쓴다', () => {
  expect(toShelves([], 100)).toEqual([]);
  expect(idsOf(toShelves(books(120, 20), 100))).toEqual([[1], [2]]);
});

test('네 칸이 차면 새 책장을 만들고, 모자란 칸은 비워 둔다', () => {
  expect(toBookcases([])).toEqual([]);
  expect(toBookcases([[1], [2], [3], [4]])).toEqual([[[1], [2], [3], [4]]]);
  expect(toBookcases([[1], [2], [3], [4], [5]])).toEqual([[[1], [2], [3], [4]], [[5], [], [], []]]);
});

test('제목이 길면 글자를 줄이되, 읽을 수 없을 만큼은 줄이지 않는다', () => {
  expect(fitTitleSize('데미안', 80)).toBe(15);
  expect(fitTitleSize('미움받을 용기', 80)).toBe(13);
  expect(fitTitleSize('아주 긴 제목을 가진 책도 잘리지 않는지 보기', 80)).toBe(11);
});
