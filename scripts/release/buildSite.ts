/**
 * 약관, 처리방침, 계정 삭제 안내를 웹 페이지로 만든다. dist/site 폴더를 아무 정적 호스팅에나 올리면 된다.
 *   npm run site:build
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { missingOperatorFields, OPERATOR } from '../../src/features/legal/operator.ts';
import { buildSite } from './sitePages.ts';

const OUTPUT = join(import.meta.dirname, '../../dist/site');

const missing = missingOperatorFields(OPERATOR);
if (missing.length > 0) {
  process.stderr.write(`src/features/legal/operator.ts를 먼저 채워 주세요: ${missing.join(', ')}\n`);
  process.exitCode = 1;
} else {
  await mkdir(OUTPUT, { recursive: true });
  await Promise.all(Object.entries(buildSite(OPERATOR)).map(([name, html]) => writeFile(join(OUTPUT, name), html)));
  process.stdout.write(`${OUTPUT}에 만들었습니다.\n`);
}
