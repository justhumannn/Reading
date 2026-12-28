import { parseSiteKey } from '@/lib/publicKeys';

import { buildCaptchaPage, readCaptchaMessage } from './captchaPage';

test('사이트 키는 정해진 글자만 받는다', () => {
  expect(parseSiteKey('0x4AAA-b_c')).toBe('0x4AAA-b_c');
  for (const value of [undefined, '', "'});alert(1)//", '<script>']) expect(parseSiteKey(value)).toBeNull();
  expect(buildCaptchaPage('0x4AAA')).toContain("sitekey: '0x4AAA'");
});

test('우리 페이지가 보낸 말만 읽는다', () => {
  expect(readCaptchaMessage('{"type":"token","token":"abc"}')).toEqual({ type: 'token', token: 'abc' });
  for (const text of ['{"type":"token"}', '{"type":"other"}', 'not json', 3]) expect(readCaptchaMessage(text)).toBeUndefined();
});
