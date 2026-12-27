const BATCH_WAIT_MS = 10;

type Waiting<Key, Value> = { key: Key; resolve: (value: Value) => void; reject: (error: unknown) => void };

/**
 * 거의 동시에 들어온 요청을 묶어 한 번에 보낸다. 책마다 따로 캐시하면서도 서버는 적게 부르기 위해서다.
 * loadMany는 받은 순서대로 값을 돌려주고, 실패한 자리에는 Error를 넣는다.
 */
export function createBatchLoader<Key, Value>(loadMany: (keys: Key[]) => Promise<(Value | Error)[]>, maxSize: number) {
  let queue: Waiting<Key, Value>[] = [];

  const send = async (batch: Waiting<Key, Value>[]) => {
    try {
      const results = await loadMany(batch.map(({ key }) => key));
      batch.forEach(({ resolve, reject }, index) => {
        const result = results[index];
        if (result instanceof Error) reject(result);
        else resolve(result as Value);
      });
    } catch (error) {
      batch.forEach(({ reject }) => reject(error));
    }
  };

  const flush = () => {
    const waiting = queue;
    queue = [];
    for (let start = 0; start < waiting.length; start += maxSize) send(waiting.slice(start, start + maxSize));
  };

  return (key: Key): Promise<Value> => new Promise((resolve, reject) => {
    if (queue.length === 0) setTimeout(flush, BATCH_WAIT_MS);
    queue = [...queue, { key, resolve, reject }];
  });
}
