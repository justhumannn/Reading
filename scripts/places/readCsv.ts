import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';

import { parse } from 'csv-parse';
import iconv from 'iconv-lite';

import type { Row } from './toPlace.ts';

const SAMPLE_BYTES = 64 * 1024;

/** 상가정보는 UTF-8, 도서관 표준데이터는 CP949로 내려온다. */
async function detectEncoding(path: string): Promise<'utf-8' | 'cp949'> {
  const file = await open(path);
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(SAMPLE_BYTES), 0, SAMPLE_BYTES, 0);
    // stream: true이면 끝에서 잘린 글자는 오류로 보지 않는다.
    new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, bytesRead), { stream: true });
    return 'utf-8';
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ERR_ENCODING_INVALID_ENCODED_DATA') return 'cp949';
    throw error;
  } finally {
    await file.close();
  }
}

/** 파일 하나가 수백 MB이므로 한 줄씩 흘려 읽는다. */
export async function* readCsv(path: string): AsyncGenerator<Row> {
  // Node의 TextDecoder('euc-kr')는 '똠'처럼 CP949에만 있는 글자를 깨뜨린다.
  const decode = iconv.decodeStream(await detectEncoding(path));
  const source = createReadStream(path);
  const parser = parse({ columns: true, skip_empty_lines: true });
  // 파일을 읽다가 끊기면 parser도 멈춰야 for await가 끝없이 기다리지 않는다.
  source.on('error', (error) => parser.destroy(error));
  yield* source.pipe(decode).pipe(parser) as AsyncIterable<Row>;
}
