import { FULL_AREA, moveEdge, toPixels, fitWithin } from './cropArea';

test('가장자리를 옮기되 사진 밖으로 나가거나 뒤집히지 않는다', () => {
  expect(moveEdge(FULL_AREA, 'left', 0.2)).toEqual({ left: 0.2, top: 0, right: 1, bottom: 1 });
  expect(moveEdge(FULL_AREA, 'left', -0.5).left).toBe(0);
  expect(moveEdge(FULL_AREA, 'right', 0.5).right).toBe(1);
  const narrow = moveEdge(FULL_AREA, 'left', 2);
  expect(narrow.right - narrow.left).toBeCloseTo(0.05);
  const short = moveEdge(FULL_AREA, 'bottom', -2);
  expect(short.bottom - short.top).toBeCloseTo(0.05);
});

test('원본 크기를 벗어나지 않는 정수 좌표로 바꾼다', () => {
  expect(toPixels({ left: 0.1, top: 0.25, right: 0.333, bottom: 1 }, { width: 1001, height: 799 })).toEqual({ originX: 100, originY: 199, width: 233, height: 600 });
});

test('큰 사진만 비율을 지켜 줄인다', () => {
  expect(fitWithin({ width: 4000, height: 3000 }, 2000)).toEqual({ width: 2000, height: 1500 });
  expect(fitWithin({ width: 300, height: 1000 }, 2000)).toEqual({ width: 300, height: 1000 });
});
