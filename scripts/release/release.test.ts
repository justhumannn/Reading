import { OPERATOR_LABELS, type Operator } from '../../src/features/legal/operator.ts';
import { findProblems } from './findProblems.ts';
import { buildSite } from './sitePages.ts';

const operator: Operator = { name: '홍길동 <b>', email: 'help@example.com', address: '모의시 1', phone: '02-000-0000', serverRegion: '대한민국(서울)', mailProvider: '모의메일(미국)' };
const env = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://project.supabase.co', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_1',
  EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY: 'kakao1', EXPO_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAA',
};

describe('출시 확인', () => {
  test('빠진 것이 없으면 통과한다', () => {
    expect(findProblems(operator, env)).toEqual([]);
  });

  test('비어 있는 운영자 정보와 설정을 모두 알려준다', () => {
    const problems = findProblems({ ...operator, name: null, email: '' }, {});
    expect(problems).toHaveLength(5);
    expect(problems[0]).toContain(`${OPERATOR_LABELS.name}, ${OPERATOR_LABELS.email}`);
  });

  test.each(['http://project.supabase.co', 'https://localhost:54321', 'https://192.168.0.5', 'https://172.20.1.1', 'https://mac.local', '주소'])('휴대폰에서 열 수 없는 주소 %s는 막는다', (url) => {
    expect(findProblems(operator, { ...env, EXPO_PUBLIC_SUPABASE_URL: url })).toHaveLength(1);
  });

  test('앱이 받아들이지 않는 모양의 키도 알려준다', () => {
    expect(findProblems(operator, { ...env, EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY: '"kakao1"', EXPO_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAA ' })).toHaveLength(2);
  });

  test('비밀 키를 앱에 넣으려 하면 막고, 키를 화면에 적지 않는다', () => {
    const problems = findProblems(operator, { ...env, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' });
    expect(problems).toHaveLength(1);
    expect(problems.join()).not.toContain('sb_secret_abc');
  });
});

describe('웹 페이지', () => {
  const site = buildSite(operator);

  test('스토어에 적을 페이지를 만들고 서로 잇는다', () => {
    expect(Object.keys(site)).toEqual(['index.html', 'terms.html', 'privacy.html', 'location.html', 'delete-account.html']);
    for (const name of Object.keys(site).slice(1)) expect(site['index.html']).toContain(`href="${name}"`);
  });

  test('운영자 정보에 든 기호가 페이지를 깨뜨리지 않는다', () => {
    for (const html of Object.values(site)) expect(html).not.toContain('<b>');
    expect(site['privacy.html']).toContain('홍길동 &lt;b&gt;');
  });

  test('앱이 없어도 계정 삭제를 요청할 수 있다', () => {
    expect(site['delete-account.html']).toContain('mailto:help@example.com?subject=');
    expect(site['delete-account.html']).toContain('Reading');
  });
});
