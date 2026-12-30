import { screen, userEvent, waitFor } from '@testing-library/react-native';

import { signOut } from '@/features/auth/authService';
import { DOCUMENT_VERSIONS } from '@/features/legal/documents';
import { confirm } from '@/lib/confirm';
import { renderWithQuery } from '@/lib/testQueryClient';

import { AccountScreen } from './AccountScreen';
import { deleteAccount, fetchConsents, giveConsent, withdrawLocationConsent } from './accountService';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/features/auth/authService', () => ({ signOut: jest.fn() }));
jest.mock('@/lib/confirm', () => ({ confirm: jest.fn() }));
jest.mock('./accountService', () => ({ giveConsent: jest.fn(), deleteAccount: jest.fn(), fetchConsents: jest.fn(), withdrawLocationConsent: jest.fn() }));

const onOpenDocument = jest.fn();
// 동의 상태를 받기 전에는 꺼져 있는 단추가 있으므로, 누를 수 있을 때까지 기다린다.
const press = async (name: string) => userEvent.press(await screen.findByRole('button', { name, disabled: false }));
const open = () => renderWithQuery(<AccountScreen email="reader@example.com" onOpenDocument={onOpenDocument} />);

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(fetchConsents).mockResolvedValue({ terms: DOCUMENT_VERSIONS.terms });
});

test('가입한 이메일을 보여주고 문서를 연다', async () => {
  await open();
  expect(screen.getByText('reader@example.com')).toBeOnTheScreen();
  await press('개인정보 처리방침');
  expect(onOpenDocument).toHaveBeenCalledWith('privacy');
});

test('계정 설정부터 보여주고, 캘린더는 두지 않는다', async () => {
  await open();
  expect(screen.getAllByRole('header').map(({ props }) => props.children)).toEqual(['마이 페이지', '계정 설정', '위치 이용', '약관과 문의', '정보 출처', '계정 지우기']);
});

test('책과 장소 정보의 출처를 한곳에 적는다', async () => {
  await open();
  expect(screen.getByRole('header', { name: '정보 출처' })).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: '책 정보 제공: 예스24' })).toBeOnTheScreen();
  expect(screen.getByText('책 정보 제공: 국립중앙도서관')).toBeOnTheScreen();
  expect(screen.getByText('장소 정보: 소상공인시장진흥공단 상가정보, 전국도서관표준데이터')).toBeOnTheScreen();
});

test('로그아웃이 실패하면 알려준다', async () => {
  jest.mocked(signOut).mockResolvedValue({ ok: false, message: '인터넷 연결을 확인해 주세요.' });
  await open();
  await press('로그아웃');
  expect(await screen.findByRole('alert')).toHaveTextContent('인터넷 연결을 확인해 주세요.');
});

test('위치 이용에 동의했다가 거둘 수 있다', async () => {
  await open();
  jest.mocked(fetchConsents).mockResolvedValue({ location: DOCUMENT_VERSIONS.location });
  await press('동의하기');
  expect(giveConsent).toHaveBeenCalledWith('location', DOCUMENT_VERSIONS.location);
  jest.mocked(withdrawLocationConsent).mockRejectedValue(new Error('동의를 거두지 못했어요.'));
  await press('동의 거두기');
  expect(await screen.findByRole('alert')).toHaveTextContent('동의를 거두지 못했어요.');
});

test('전의 판에 동의했으면 아직 동의하지 않은 것으로 본다', async () => {
  jest.mocked(fetchConsents).mockResolvedValue({ location: '2020-01-01' });
  await open();
  expect(await screen.findByRole('button', { name: '동의하기' })).toBeOnTheScreen();
});

test('계정은 한 번 더 확인한 뒤에만 지운다', async () => {
  jest.mocked(confirm).mockResolvedValueOnce(false).mockResolvedValue(true);
  jest.mocked(deleteAccount).mockRejectedValue(new Error('계정을 지우지 못했어요.'));
  await open();
  await press('계정 지우기');
  expect(deleteAccount).not.toHaveBeenCalled();
  await press('계정 지우기');
  await waitFor(() => expect(deleteAccount).toHaveBeenCalledTimes(1));
  expect(await screen.findByRole('alert')).toHaveTextContent('계정을 지우지 못했어요.');
});
