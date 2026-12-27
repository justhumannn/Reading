import { createSecureSessionStorage, MAX_CHUNK_LENGTH, type KeyValueStore } from './secureSessionStorage';

function createFakeStore() {
  const values = new Map<string, string>();
  const store: KeyValueStore = {
    getItemAsync: async (key) => values.get(key) ?? null,
    setItemAsync: async (key, value) => void values.set(key, value),
    deleteItemAsync: async (key) => void values.delete(key),
  };
  return { values, store };
}

test('저장한 적 없는 키는 null이다', async () => {
  const { store } = createFakeStore();
  expect(await createSecureSessionStorage(store).getItem('session')).toBeNull();
});

test('한글이 섞인 긴 세션도 제한 길이 이하로 나눠 저장하고 그대로 복원한다', async () => {
  const { store, values } = createFakeStore();
  const storage = createSecureSessionStorage(store);
  const session = JSON.stringify({ token: 'x'.repeat(5000), name: '책벌레'.repeat(300) });

  await storage.setItem('session', session);

  expect(await storage.getItem('session')).toBe(session);
  expect(values.size).toBeGreaterThan(2);
  for (const value of values.values()) expect(value.length).toBeLessThanOrEqual(MAX_CHUNK_LENGTH);
});

test('더 짧은 세션으로 바꾸면 이전 조각이 남지 않는다', async () => {
  const { store, values } = createFakeStore();
  const storage = createSecureSessionStorage(store);
  await storage.setItem('session', 'a'.repeat(10000));
  await storage.setItem('session', 'short');

  expect(await storage.getItem('session')).toBe('short');
  expect(values.size).toBe(2);
});

test('삭제하면 모든 조각이 사라진다', async () => {
  const { store, values } = createFakeStore();
  const storage = createSecureSessionStorage(store);
  await storage.setItem('session', 'a'.repeat(10000));
  await storage.removeItem('session');

  expect(values.size).toBe(0);
});

test('저장 도중 실패해도 이전 세션을 읽을 수 있다', async () => {
  const { store } = createFakeStore();
  await createSecureSessionStorage(store).setItem('session', 'previous');
  const failing: KeyValueStore = {
    ...store,
    setItemAsync: async (key, value) => {
      if (key.endsWith('.1')) throw new Error('disk full');
      return store.setItemAsync(key, value);
    },
  };

  await expect(createSecureSessionStorage(failing).setItem('session', 'b'.repeat(10000))).rejects.toThrow('disk full');
  expect(await createSecureSessionStorage(store).getItem('session')).toBe('previous');
});

test('조각이 하나라도 없거나 손상되면 로그아웃 상태로 본다', async () => {
  const { store, values } = createFakeStore();
  const storage = createSecureSessionStorage(store);
  await storage.setItem('session', 'a'.repeat(5000));
  const chunkKey = [...values.keys()].find((key) => key.endsWith('.1'))!;
  await store.deleteItemAsync(chunkKey);
  expect(await storage.getItem('session')).toBeNull();

  values.set('session', 'broken');
  expect(await storage.getItem('session')).toBeNull();

  await storage.setItem('session', '책');
  const lastKey = [...values.keys()].find((key) => key.endsWith('.0'))!;
  values.set(lastKey, '%EC%B');
  expect(await storage.getItem('session')).toBeNull();
});

test('세션을 바꾸는 도중에 읽어도 이전 값이나 새 값 중 하나를 온전히 돌려준다', async () => {
  const { store } = createFakeStore();
  const storage = createSecureSessionStorage(store);
  await storage.setItem('session', 'a'.repeat(5000));

  const [, during, , after] = await Promise.all([
    storage.setItem('session', 'b'.repeat(7000)),
    storage.getItem('session'),
    storage.setItem('session', 'c'),
    storage.getItem('session'),
  ]);
  expect(during).toBe('b'.repeat(7000));
  expect(after).toBe('c');
});

test('저장 도중 앱이 꺼져 남은 조각도 로그아웃할 때 모두 지운다', async () => {
  const { store, values } = createFakeStore();
  await createSecureSessionStorage(store).setItem('session', 'previous');
  const crashing: KeyValueStore = {
    ...store,
    setItemAsync: async (key, value) => {
      if (key.endsWith('.3')) throw new Error('crash');
      return store.setItemAsync(key, value);
    },
  };
  await expect(createSecureSessionStorage(crashing).setItem('session', 'b'.repeat(9000))).rejects.toThrow('crash');
  expect(values.size).toBe(5);

  await createSecureSessionStorage(store).removeItem('session');
  expect(values.size).toBe(0);
});
