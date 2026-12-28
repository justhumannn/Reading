import { layOutGrid, toRows } from './coverGrid';

test.each([
  [327, 1, 3],
  [312, 1, 3],
  [272, 1, 2],
  [592, 1, 5],
  [327, 1.5, 2],
  [327, 3, 2],
])('폭 %s, 글자 크기 %s배에서는 %s칸이다', (width, fontScale, columns) => {
  const grid = layOutGrid(width, fontScale);
  expect(grid.columns).toBe(columns);
  expect(grid.cellWidth * columns + grid.gap * (columns - 1)).toBeCloseTo(width);
});

test('책을 줄로 나눈다', () => {
  expect(toRows([1, 2, 3, 4], 3)).toEqual([[1, 2, 3], [4]]);
  expect(toRows([], 3)).toEqual([]);
});
