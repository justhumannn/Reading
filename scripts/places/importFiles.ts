import { type PlaceInput, type Row, toLibrary, toShop } from './toPlace.ts';

export type PlaceSource = 'shop' | 'library';

export type PlaceStore = {
  save: (source: PlaceSource, places: PlaceInput[], importedAt: string) => Promise<void>;
  removeMissing: (source: PlaceSource, importedAt: string) => Promise<number>;
};

type Options = {
  source: PlaceSource;
  paths: string[];
  /** 전국 파일을 빠짐없이 넣을 때만 true. 이번 파일에 없는 장소를 정리한다. */
  isComplete: boolean;
  store: PlaceStore;
  read: (path: string) => AsyncIterable<Row>;
  batchSize?: number;
};

export type ImportResult = { saved: number; skipped: number; removed: number | null; categories: Record<string, number> };

const BATCH_SIZE = 1000;

export async function importFiles({ source, paths, isComplete, store, read, batchSize = BATCH_SIZE }: Options): Promise<ImportResult> {
  const toPlace = source === 'shop' ? toShop : toLibrary;
  const importedAt = new Date().toISOString();
  const keys = new Set<string>();
  const categories: Record<string, number> = {};
  let skipped = 0;
  let batch: PlaceInput[] = [];

  for (const path of paths) {
    for await (const row of read(path)) {
      const place = toPlace(row);
      if (!place || keys.has(place.key)) {
        skipped += 1;
        continue;
      }
      keys.add(place.key);
      categories[place.category ?? ''] = (categories[place.category ?? ''] ?? 0) + 1;
      batch.push(place);
      if (batch.length < batchSize) continue;
      await store.save(source, batch, importedAt);
      batch = [];
    }
  }
  if (batch.length > 0) await store.save(source, batch, importedAt);
  if (keys.size === 0) throw new Error('파일에 넣을 장소가 없습니다. 파일의 종류를 확인하세요.');

  const removed = isComplete ? await store.removeMissing(source, importedAt) : null;
  return { saved: keys.size, skipped, removed, categories };
}
