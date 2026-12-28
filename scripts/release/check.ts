/**
 * 스토어에 올려도 되는지 확인한다. EAS가 production으로 빌드할 때도 저절로 실행된다.
 *   npm run release:check
 */
import { OPERATOR } from '../../src/features/legal/operator.ts';
import { findProblems } from './findProblems.ts';

const profile = process.env.EAS_BUILD_PROFILE;
const problems = profile && profile !== 'production' ? [] : findProblems(OPERATOR, process.env);
if (problems.length > 0) {
  process.stderr.write(`아직 출시할 수 없습니다.\n${problems.map((problem) => `- ${problem}`).join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('출시 설정에 빠진 것이 없습니다.\n');
}
