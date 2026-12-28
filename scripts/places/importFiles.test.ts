import { importFiles, type PlaceStore } from './importFiles.ts';
import type { Row } from './toPlace.ts';

const row = (key: string, changes: Row = {}): Row => ({
  상가업소번호: key, 상호명: '모의커피', 지점명: '', 상권업종소분류명: '카페', 지번주소: '', 도로명주소: '모의로 1', 경도: '127', 위도: '37', ...changes,
});
const files: Record<string, Row[]> = {
  'a.csv': [row('1'), row('2'), row('3', { 상권업종소분류명: '미용실' })],
  'b.csv': [row('2'), row('4', { 상권업종소분류명: '서점' })],
};
async function* read(path: string) { yield* files[path]!; }

const makeStore = () => ({ save: jest.fn<Promise<void>, Parameters<PlaceStore['save']>>().mockResolvedValue(), removeMissing: jest.fn().mockResolvedValue(5) });

test('여러 파일을 나눠 넣고, 두 번 나온 곳은 한 번만 넣는다', async () => {
  const store = makeStore();
  const result = await importFiles({ source: 'shop', paths: ['a.csv', 'b.csv'], isComplete: false, store, read, batchSize: 2 });
  expect(store.save.mock.calls.map(([, places]) => places.map((place) => place.key))).toEqual([['1', '2'], ['4']]);
  expect(result).toEqual({ saved: 3, skipped: 2, removed: null, categories: { 카페: 2, 서점: 1 } });
  expect(store.removeMissing).not.toHaveBeenCalled();
});

test('전국 파일을 모두 넣었다고 할 때만 사라진 곳을 정리한다', async () => {
  const store = makeStore();
  const result = await importFiles({ source: 'shop', paths: ['a.csv'], isComplete: true, store, read });
  expect(store.removeMissing).toHaveBeenCalledWith('shop', store.save.mock.calls[0]![2]);
  expect(result.removed).toBe(5);
});

test('넣을 곳이 하나도 없으면 정리하지 않고 알린다', async () => {
  const store = makeStore();
  files['empty.csv'] = [];
  await expect(importFiles({ source: 'shop', paths: ['empty.csv'], isComplete: true, store, read })).rejects.toThrow('넣을 장소가 없습니다');
  expect(store.removeMissing).not.toHaveBeenCalled();
});
