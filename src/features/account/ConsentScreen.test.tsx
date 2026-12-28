import { screen, userEvent, waitFor } from '@testing-library/react-native';

import { signOut } from '@/features/auth/authService';
import { DOCUMENT_VERSIONS } from '@/features/legal/documents';
import { renderWithQuery } from '@/lib/testQueryClient';

import { giveConsent } from './accountService';
import { ConsentScreen } from './ConsentScreen';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/features/auth/authService', () => ({ signOut: jest.fn() }));
jest.mock('./accountService', () => ({ giveConsent: jest.fn(), deleteAccount: jest.fn(), fetchConsents: jest.fn() }));

const onOpenDocument = jest.fn();
const check = (name: RegExp) => userEvent.press(screen.getByRole('checkbox', { name }));
const press = (name: string) => userEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(giveConsent).mockResolvedValue();
});

test('처음에는 아무것도 표시되어 있지 않고, 필수 항목 없이는 시작할 수 없다', async () => {
  await renderWithQuery(<ConsentScreen consents={{}} onOpenDocument={onOpenDocument} />);
  for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked();
  await check(/14세 이상/);
  await press('시작하기');
  expect(await screen.findByRole('alert')).toHaveTextContent('필수 항목 두 가지에 표시해 주세요.');
  expect(giveConsent).not.toHaveBeenCalled();
});

test('위치 동의는 고르지 않아도 시작할 수 있다', async () => {
  await renderWithQuery(<ConsentScreen consents={{}} onOpenDocument={onOpenDocument} />);
  await check(/14세 이상/);
  await check(/\(필수\) 이용약관/);
  await press('시작하기');
  await waitFor(() => expect(giveConsent).toHaveBeenCalledWith('terms', DOCUMENT_VERSIONS.terms));
  expect(giveConsent).toHaveBeenCalledTimes(1);
});

test('위치에도 동의하면 화면이 넘어가기 전에 먼저 저장한다', async () => {
  await renderWithQuery(<ConsentScreen consents={{}} onOpenDocument={onOpenDocument} />);
  await check(/14세 이상/);
  await check(/\(필수\) 이용약관/);
  await check(/위치기반서비스/);
  await press('시작하기');
  await waitFor(() => expect(jest.mocked(giveConsent).mock.calls.map(([document]) => document)).toEqual(['location', 'terms']));
});

test('저장하지 못하면 까닭을 보여준다', async () => {
  jest.mocked(giveConsent).mockRejectedValue(new Error('동의를 저장하지 못했어요.'));
  await renderWithQuery(<ConsentScreen consents={{}} onOpenDocument={onOpenDocument} />);
  await check(/14세 이상/);
  await check(/\(필수\) 이용약관/);
  await press('시작하기');
  expect(await screen.findByRole('alert')).toHaveTextContent('동의를 저장하지 못했어요.');
});

test('동의하기 전에 문서를 읽거나, 동의하지 않고 나갈 수 있다', async () => {
  jest.mocked(signOut).mockResolvedValue({ ok: false, message: '인터넷 연결을 확인해 주세요.' });
  await renderWithQuery(<ConsentScreen consents={{}} onOpenDocument={onOpenDocument} />);
  await press('개인정보 처리방침 읽기');
  await press('위치기반서비스 이용약관 읽기');
  await press('이용약관 읽기');
  expect(onOpenDocument.mock.calls).toEqual([['privacy'], ['location'], ['terms']]);
  expect(screen.getByRole('button', { name: '계정 지우기' })).toBeOnTheScreen();
  await press('동의하지 않고 로그아웃');
  expect(await screen.findByRole('alert')).toHaveTextContent('인터넷 연결을 확인해 주세요.');
});

test('전에 동의했으면 약관이 바뀌었다고 알린다', async () => {
  await renderWithQuery(<ConsentScreen consents={{ terms: '2020-01-01' }} onOpenDocument={onOpenDocument} />);
  expect(screen.getByRole('header', { name: '약관이 바뀌었어요' })).toBeOnTheScreen();
});
