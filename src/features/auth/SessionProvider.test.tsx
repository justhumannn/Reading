import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { act, render, screen, userEvent } from '@testing-library/react-native';
import { AppState, Text } from 'react-native';

import { supabase } from '@/lib/supabase';

import { OfflineScreen } from './OfflineScreen';
import { SessionProvider, useSession } from './SessionProvider';

jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { onAuthStateChange: jest.fn(), getSession: jest.fn(), startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() } },
}));

const auth = jest.mocked(supabase.auth);
const unsubscribe = jest.fn();
const onSignedOut = jest.fn();
let emit: (event: string, session: unknown) => void;

function Status() {
  const { state, retry } = useSession();
  return state.status === 'offline' ? <OfflineScreen onRetry={retry} /> : <Text>{state.status}</Text>;
}

beforeEach(() => {
  jest.clearAllMocks();
  auth.onAuthStateChange.mockImplementation(((callback: typeof emit) => {
    emit = callback;
    return { data: { subscription: { unsubscribe } } };
  }) as never);
});

test('저장된 세션을 확인하기 전에는 loading이고, 이후 로그인 상태를 따라간다', async () => {
  await render(<SessionProvider onSignedOut={onSignedOut}><Status /></SessionProvider>);
  expect(screen.getByText('loading')).toBeOnTheScreen();

  await act(async () => emit('INITIAL_SESSION', { user: { id: '1' } }));
  expect(screen.getByText('signedIn')).toBeOnTheScreen();
  expect(onSignedOut).not.toHaveBeenCalled();

  await act(async () => emit('SIGNED_OUT', null));
  expect(screen.getByText('signedOut')).toBeOnTheScreen();
  expect(onSignedOut).toHaveBeenCalledTimes(1);
});

test('앱이 앞에 있을 때만 토큰을 자동 갱신하고, 사라지면 구독을 정리한다', async () => {
  const removeListener = jest.fn();
  const listen = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: removeListener } as never);
  const view = await render(<SessionProvider onSignedOut={onSignedOut}><Status /></SessionProvider>);
  const onChange = listen.mock.calls[0]![1] as (state: string) => void;

  onChange('active');
  expect(auth.startAutoRefresh).toHaveBeenCalled();
  onChange('background');
  expect(auth.stopAutoRefresh).toHaveBeenCalled();

  await view.unmount();
  expect(unsubscribe).toHaveBeenCalled();
  expect(removeListener).toHaveBeenCalled();
});

test('저장된 세션이 없으면 로그아웃 상태다', async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  await render(<SessionProvider onSignedOut={onSignedOut}><Status /></SessionProvider>);
  await act(async () => emit('INITIAL_SESSION', null));
  expect(await screen.findByText('signedOut')).toBeOnTheScreen();
});

test('오프라인으로 앱을 열면 로그아웃시키지 않고, 연결되면 이어서 쓴다', async () => {
  auth.getSession
    .mockResolvedValueOnce({ data: { session: null }, error: new AuthRetryableFetchError('offline', 0) })
    .mockResolvedValueOnce({ data: { session: { user: { id: '1' } } }, error: null } as never);
  await render(<SessionProvider onSignedOut={onSignedOut}><Status /></SessionProvider>);
  await act(async () => emit('INITIAL_SESSION', null));

  expect(await screen.findByText('인터넷에 연결되지 않았어요')).toBeOnTheScreen();
  expect(onSignedOut).not.toHaveBeenCalled();
  await userEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('signedIn')).toBeOnTheScreen();
});

test('확인하는 사이 로그인되면 늦게 온 결과로 덮어쓰지 않는다', async () => {
  let finishCheck: (value: unknown) => void = () => undefined;
  auth.getSession.mockReturnValue(new Promise((resolve) => { finishCheck = resolve; }) as never);
  await render(<SessionProvider onSignedOut={onSignedOut}><Status /></SessionProvider>);
  await act(async () => {
    emit('INITIAL_SESSION', null);
    await new Promise((resolve) => setTimeout(resolve, 5));
  });
  await act(async () => emit('SIGNED_IN', { user: { id: '1' } }));
  await act(async () => finishCheck({ data: { session: null }, error: null }));
  expect(screen.getByText('signedIn')).toBeOnTheScreen();
});
