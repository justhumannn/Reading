import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { readCsv } from './readCsv.ts';

async function rowsOf(content: Uint8Array | string) {
  const path = join(await mkdtemp(join(tmpdir(), 'places-')), 'data.csv');
  await writeFile(path, content);
  const rows = [];
  for await (const row of readCsv(path)) rows.push(row);
  return rows;
}

test('쉼표와 따옴표가 든 UTF-8 파일을 읽는다', async () => {
  expect(await rowsOf('\uFEFF"상호명","주소"\n"모의 ""책방""","서울, 강남"\n')).toEqual([{ 상호명: '모의 "책방"', 주소: '서울, 강남' }]);
});

test('공공데이터포털의 옛 한글 부호(CP949) 파일도 읽는다', async () => {
  // '가나' 줄바꿈 '똠'. '똠'은 EUC-KR에 없고 CP949에만 있다.
  expect(await rowsOf(new Uint8Array([0xb0, 0xa1, 0xb3, 0xaa, 0x0a, 0x8c, 0x63, 0x0a]))).toEqual([{ 가나: '똠' }]);
});

test('첫 덩어리가 한글 중간에서 끊겨도 UTF-8로 알아본다', async () => {
  const names = Array.from({ length: 30_000 }, (_, index) => `책방${index}`);
  const rows = await rowsOf(`이름\n${names.join('\n')}\n`);
  expect(rows).toHaveLength(30_000);
  expect(rows.at(-1)).toEqual({ 이름: '책방29999' });
});
