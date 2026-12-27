import { parseEnv } from './env';

const valid = { supabaseUrl: 'http://127.0.0.1:54321', supabasePublishableKey: 'sb_publishable_test' };

test('올바른 환경 변수를 그대로 돌려준다', () => {
  expect(parseEnv(valid)).toEqual(valid);
});

test('값이 없으면 어떤 변수를 설정해야 하는지 알려준다', () => {
  expect(() => parseEnv({})).toThrow(/EXPO_PUBLIC_SUPABASE_URL.*EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/s);
});

test.each(['sb_secret_abc', 'eyJhbGciOiJIUzI1NiJ9.service_role.signature'])('서버 전용 비밀 키(%s)가 앱에 들어가는 것을 막는다', (key) => {
  expect(() => parseEnv({ ...valid, supabasePublishableKey: key })).toThrow(/비밀 키/);
});
