/** 기기 보안 저장소(Keychain/Keystore)는 긴 값을 거부할 수 있어 세션을 나눠 저장한다. */
export const MAX_CHUNK_LENGTH = 2000;

export type KeyValueStore = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

type Generation = 0 | 1;
type Manifest = { generation: Generation; chunkCount: number };

const MANIFEST_PATTERN = /^([01]):(\d+)$/;

function parseManifest(value: string | null): Manifest | null {
  const match = value === null ? null : MANIFEST_PATTERN.exec(value);
  return match ? { generation: match[1] === '0' ? 0 : 1, chunkCount: Number(match[2]) } : null;
}

function splitIntoChunks(value: string): string[] {
  // ASCII로 바꿔 두면 글자 수와 바이트 수가 같아진다.
  const encoded = encodeURIComponent(value);
  const count = Math.max(1, Math.ceil(encoded.length / MAX_CHUNK_LENGTH));
  return Array.from({ length: count }, (_, index) =>
    encoded.slice(index * MAX_CHUNK_LENGTH, (index + 1) * MAX_CHUNK_LENGTH),
  );
}

function decodeSession(encoded: string): string | null {
  try {
    return decodeURIComponent(encoded);
  } catch {
    // 손상된 세션은 복구할 수 없으므로 다시 로그인하게 한다.
    return null;
  }
}

/** 토큰 갱신과 조회가 겹쳐도 반쯤 바뀐 세션을 읽지 않도록 작업을 한 줄로 세운다. */
function createQueue() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const result = last.then(task, task);
    last = result.catch(() => undefined);
    return result;
  };
}

export function createSecureSessionStorage(store: KeyValueStore) {
  const enqueue = createQueue();
  const chunkKey = (key: string, generation: Generation, index: number) => `${key}.${generation}.${index}`;

  /** 조각은 앞에서부터 쓰고 뒤에서부터 지우므로, 중간에 앱이 꺼져도 남은 조각은 항상 0번부터 이어진다. */
  const removeChunksFrom = async (key: string, generation: Generation, firstIndex: number) => {
    let end = firstIndex;
    while ((await store.getItemAsync(chunkKey(key, generation, end))) !== null) end += 1;
    for (let index = end - 1; index >= firstIndex; index -= 1) {
      await store.deleteItemAsync(chunkKey(key, generation, index));
    }
  };

  return {
    getItem: (key: string): Promise<string | null> =>
      enqueue(async () => {
        const manifest = parseManifest(await store.getItemAsync(key));
        if (!manifest) return null;
        const chunks = await Promise.all(
          Array.from({ length: manifest.chunkCount }, (_, index) =>
            store.getItemAsync(chunkKey(key, manifest.generation, index)),
          ),
        );
        return chunks.some((chunk) => chunk === null) ? null : decodeSession(chunks.join(''));
      }),

    /** 새 조각을 모두 쓴 다음에 목록을 바꾸므로, 중간에 실패해도 이전 세션이 남는다. */
    setItem: (key: string, value: string): Promise<void> =>
      enqueue(async () => {
        const previous = parseManifest(await store.getItemAsync(key));
        const generation: Generation = previous?.generation === 0 ? 1 : 0;
        const chunks = splitIntoChunks(value);
        for (const [index, chunk] of chunks.entries()) {
          await store.setItemAsync(chunkKey(key, generation, index), chunk);
        }
        await store.setItemAsync(key, `${generation}:${chunks.length}`);
        await removeChunksFrom(key, generation, chunks.length);
        await removeChunksFrom(key, generation === 0 ? 1 : 0, 0);
      }),

    removeItem: (key: string): Promise<void> =>
      enqueue(async () => {
        await store.deleteItemAsync(key);
        await removeChunksFrom(key, 0, 0);
        await removeChunksFrom(key, 1, 0);
      }),
  };
}
