import { createBatchLoader } from './batchLoader';

test('같은 순간의 요청을 묶되, 한 번에 보낼 수 있는 만큼씩 나눈다', async () => {
  const loadMany = jest.fn(async (keys: number[]) => keys.map((key) => key * 2));
  const load = createBatchLoader(loadMany, 2);
  expect(await Promise.all([load(1), load(2), load(3)])).toEqual([2, 4, 6]);
  expect(loadMany.mock.calls).toEqual([[[1, 2]], [[3]]]);
});

test('한 건의 실패는 그 건만, 묶음 전체의 실패는 모두에게 알린다', async () => {
  const load = createBatchLoader(async (keys: string[]) => keys.map((key) => (key === 'bad' ? new Error('이 책만') : key)), 5);
  const results = await Promise.allSettled([load('ok'), load('bad')]);
  expect(results).toEqual([{ status: 'fulfilled', value: 'ok' }, { status: 'rejected', reason: new Error('이 책만') }]);

  const broken = createBatchLoader(async () => { throw new Error('offline'); }, 5);
  expect((await Promise.allSettled([broken(1), broken(2)])).map(({ status }) => status)).toEqual(['rejected', 'rejected']);
});
