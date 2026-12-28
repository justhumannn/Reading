/**
 * 공공데이터 CSV를 장소 표에 넣는다. 쓰는 법은 README의 '장소 데이터 넣기'에 있다.
 *   npm run places:import -- shop 상가정보_서울.csv 상가정보_부산.csv
 *   npm run places:import -- library 전국도서관표준데이터.csv --all
 */
import { parseArgs } from 'node:util';

import { createClient } from '@supabase/supabase-js';

import { importFiles, type PlaceSource, type PlaceStore } from './importFiles.ts';
import { readCsv } from './readCsv.ts';

function connect(): PlaceStore {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  if (!url || !key) throw new Error('.env.import에 SUPABASE_URL과 SUPABASE_SECRET_KEY를 넣어 주세요.');
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    async save(source, places, importedAt) {
      const { error } = await client.rpc('import_places', { p_source: source, p_imported_at: importedAt, p_places: places });
      if (error) throw new Error(`장소를 넣지 못했습니다: ${error.message}`);
      process.stdout.write('.');
    },
    async removeMissing(source, importedAt) {
      const { data, error } = await client.rpc('remove_missing_places', { p_source: source, p_imported_at: importedAt });
      if (error) throw new Error(`사라진 장소를 정리하지 못했습니다: ${error.message}`);
      return data as number;
    },
  };
}

async function main() {
  const { positionals: [source, ...paths], values } = parseArgs({ allowPositionals: true, options: { all: { type: 'boolean', default: false } } });
  if ((source !== 'shop' && source !== 'library') || paths.length === 0) {
    throw new Error('사용법: npm run places:import -- <shop|library> <CSV 파일...> [--all]');
  }
  const result = await importFiles({ source: source satisfies PlaceSource, paths, isComplete: values.all, store: connect(), read: readCsv });
  const categories = Object.entries(result.categories).sort(([, a], [, b]) => b - a).map(([name, count]) => `  ${name}: ${count}`);
  process.stdout.write(`\n넣은 곳 ${result.saved}, 건너뛴 줄 ${result.skipped}, 정리한 곳 ${result.removed ?? '없음(--all이 아님)'}\n${categories.join('\n')}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`\n${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
