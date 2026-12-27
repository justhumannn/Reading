import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { requestLoginCode, verifyLoginCode } from './authService';
import { SignInScreen } from './SignInScreen';

jest.mock('./authService', () => ({ LOGIN_CODE_LENGTH: 6, requestLoginCode: jest.fn(), verifyLoginCode: jest.fn() }));

const requestCode = jest.mocked(requestLoginCode);
const verifyCode = jest.mocked(verifyLoginCode);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  requestCode.mockResolvedValue({ ok: true, email: 'reader@example.com' });
  verifyCode.mockResolvedValue({ ok: true });
});
afterEach(() => jest.useRealTimers());

async function goToCodeStep() {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await render(<SignInScreen />);
  await user.type(screen.getByLabelText('이메일'), 'reader@example.com');
  await user.press(screen.getByRole('button', { name: '로그인 코드 받기' }));
  await screen.findByLabelText('로그인 코드');
  return user;
}

test('이메일을 보내면 코드 입력 단계로 넘어간다', async () => {
  await goToCodeStep();
  expect(requestCode).toHaveBeenCalledWith('reader@example.com');
  expect(screen.getByText(/reader@example\.com\s+메일로 숫자 6자리를 보냈어요\./)).toBeOnTheScreen();
});

test('코드 요청이 실패하면 이유를 보여주고 이메일 단계에 머문다', async () => {
  requestCode.mockResolvedValue({ ok: false, message: '이메일 주소를 다시 확인해 주세요.' });
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await render(<SignInScreen />);
  await user.press(screen.getByRole('button', { name: '로그인 코드 받기' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('이메일 주소를 다시 확인해 주세요.');
  expect(screen.queryByLabelText('로그인 코드')).toBeNull();
});

test('코드를 확인하고, 틀리면 이유를 보여준다', async () => {
  verifyCode.mockResolvedValue({ ok: false, message: '코드가 올바르지 않거나 만료됐어요.' });
  const user = await goToCodeStep();
  await user.type(screen.getByLabelText('로그인 코드'), '000000');
  await user.press(screen.getByRole('button', { name: '로그인' }));

  expect(verifyCode).toHaveBeenCalledWith('reader@example.com', '000000');
  expect(await screen.findByRole('alert')).toHaveTextContent(/올바르지 않거나 만료/);
});

test('이메일을 고치러 돌아갈 수 있다', async () => {
  const user = await goToCodeStep();
  await user.press(screen.getByRole('button', { name: '다른 이메일 쓰기' }));
  expect(screen.getByLabelText('이메일')).toBeOnTheScreen();
});

test('코드는 대기 시간이 지난 뒤에만 다시 받을 수 있다', async () => {
  const user = await goToCodeStep();
  expect(screen.getByRole('button', { name: /초 후 다시 받기/ })).toBeDisabled();

  await act(async () => { await jest.advanceTimersByTimeAsync(60_000); });
  await user.press(await screen.findByRole('button', { name: '코드 다시 받기' }));
  expect(requestCode).toHaveBeenCalledTimes(2);
});

test('요청 중에 키보드의 완료 키를 눌러도 한 번만 보낸다', async () => {
  let finish: (value: { ok: true; email: string }) => void = () => undefined;
  requestCode.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await render(<SignInScreen />);
  const input = screen.getByLabelText('이메일');
  await fireEvent.changeText(input, 'reader@example.com');
  // fireEvent는 요청이 끝날 때까지 기다리므로, 핸들러를 직접 두 번 부른다.
  await act(async () => {
    input.props.onSubmitEditing();
    input.props.onSubmitEditing();
  });
  expect(requestCode).toHaveBeenCalledTimes(1);

  await act(async () => finish({ ok: true, email: 'reader@example.com' }));
  expect(await screen.findByLabelText('로그인 코드')).toBeOnTheScreen();
});

test('iOS에서는 오류를 화면 읽기 프로그램에 알린다', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  requestCode.mockResolvedValue({ ok: false, message: '이메일 주소를 다시 확인해 주세요.' });
  await render(<SignInScreen />);
  await fireEvent(screen.getByLabelText('이메일'), 'submitEditing');
  expect(announce).toHaveBeenCalledWith('이메일 주소를 다시 확인해 주세요.');
});
