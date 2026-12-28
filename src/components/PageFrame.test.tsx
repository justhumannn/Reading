import { render, screen } from '@testing-library/react-native';

import { PageFrame } from './PageFrame';

jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));

const frame = { title: '틀', testID: 'frame', html: '', onMessage: jest.fn(), onFail: jest.fn() };
const allows = (url: string) => screen.getByTestId('frame').props.onShouldStartLoadWithRequest({ url }) as boolean;

test('링크를 눌러도 다른 페이지로 넘어가지 않는다', async () => {
  await render(<PageFrame {...frame} />);
  expect(allows('https://localhost/')).toBe(true);
  expect(allows('https://map.kakao.com/')).toBe(false);
  // 목록에 없는 주소는 WebView가 묻지도 않고 다른 앱으로 넘기므로, 모두 우리에게 묻게 한다.
  expect(screen.getByTestId('frame').props.originWhitelist).toEqual(['*']);
  for (const url of ['intent://x', 'tel:112', 'about:srcdoc']) expect(allows(url)).toBe(false);
  expect(allows('https://challenges.cloudflare.com/x')).toBe(false);
});

test('정해 준 곳의 틀만 더 연다', async () => {
  await render(<PageFrame {...frame} frameOrigin="https://challenges.cloudflare.com" />);
  expect(allows('https://challenges.cloudflare.com/x')).toBe(true);
  expect(allows('about:srcdoc')).toBe(true);
  expect(allows('https://challenges.cloudflare.com.evil.example/x')).toBe(false);
});
