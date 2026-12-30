import { act, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

type Actions = Record<string, (...args: never[]) => void>;
const mockScreens: Record<string, Actions> = {};

/** 화면은 이름만 그리고, 받은 동작을 꺼내 부를 수 있게 한다. 여기서는 화면 사이의 이동만 확인한다. */
function mockScreen(name: string) {
  const { Text } = jest.requireActual('react-native');
  return { [name]: (props: Actions) => { mockScreens[name] = props; return <Text>{name}</Text>; } };
}

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/tempPhotos', () => ({ clearTempPhotos: jest.fn() }));
jest.mock('@/features/account/accountService', () => ({ fetchConsents: async () => ({ terms: jest.requireActual('@/features/legal/documents').DOCUMENT_VERSIONS.terms }) }));
jest.mock('@/features/auth/SessionProvider', () => ({
  SessionProvider: ({ children }: { children: unknown }) => children,
  useSession: () => ({ state: { status: 'signedIn', session: { user: { email: 'reader@example.com' } } }, retry: jest.fn() }),
}));
jest.mock('@/features/library/HomeScreen', () => mockScreen('HomeScreen'));
jest.mock('@/features/library/LibraryScreen', () => mockScreen('LibraryScreen'));
jest.mock('@/features/library/ReviewsScreen', () => mockScreen('ReviewsScreen'));
jest.mock('@/features/library/EntryScreen', () => mockScreen('EntryScreen'));
jest.mock('@/features/library/EditBookScreen', () => mockScreen('EditBookScreen'));
jest.mock('@/features/sharing/PlacesMapScreen', () => mockScreen('PlacesMapScreen'));
jest.mock('@/features/sharing/SharedPlaceScreen', () => mockScreen('SharedPlaceScreen'));
jest.mock('@/features/account/AccountScreen', () => mockScreen('AccountScreen'));
jest.mock('@/features/search/SearchScreen', () => mockScreen('SearchScreen'));
jest.mock('@/features/search/ScanScreen', () => mockScreen('ScanScreen'));
jest.mock('@/features/search/EditionScreen', () => mockScreen('EditionScreen'));

const ID = '3f0c1a52-6c1e-4b0e-9d3a-0d7c5a1b2c3d';
const open = async (initialUrl: string) => { await renderRouter('./src/app', { initialUrl }); await screen.findAllByText(/Screen$/); };
const pressTab = async (name: string) => userEvent.press(await screen.findByRole('button', { name: `${name} 탭` }));
const run = async (name: string, action: string, ...args: unknown[]) => act(async () => { (mockScreens[name]![action] as (...values: unknown[]) => void)(...args); });

test('아래 탭으로 다섯 화면을 오간다', async () => {
  await open('/');
  expect(screen.getAllByRole('button', { name: /탭$/ })).toHaveLength(5);
  for (const [name, path] of [['서재', '/library'], ['장소', '/places'], ['기록', '/reviews'], ['마이 페이지', '/account'], ['홈', '/']] as const) {
    await pressTab(name);
    expect(screen).toHavePathname(path);
  }
});

test.each([['홈', 'HomeScreen', '/'], ['서재', 'LibraryScreen', '/library'], ['기록', 'ReviewsScreen', '/reviews']])('%s에서 연 책을 닫으면 그 탭으로 돌아온다', async (tab, name, path) => {
  await open('/');
  await pressTab(tab);
  await run(name, 'onOpenEntry', ID);
  expect(screen).toHavePathname(`/entry/${ID}`);
  await run('EntryScreen', 'onDone');
  expect(screen).toHavePathname(path);
});

test('주소로 바로 연 책을 닫으면 서재로 간다', async () => {
  await open(`/entry/${ID}`);
  await run('EntryScreen', 'onDone');
  expect(screen).toHavePathname('/library');
});

test('책을 담으면 기록을 열고, 뒤로 가면 검색이 아니라 서재가 나온다', async () => {
  await open('/');
  await run('HomeScreen', 'onFindBook');
  expect(screen).toHavePathname('/search');
  await run('SearchScreen', 'onSelectIsbn', '9791100000014');
  await run('EditionScreen', 'onAdded', ID);
  expect(screen).toHavePathname(`/entry/${ID}`);
  await act(async () => router.back());
  expect(screen).toHavePathname('/library');
  await pressTab('홈');
  expect(screen).toHavePathname('/');
});

test('홈에서 연 바코드 화면에서 직접 입력을 고르면 책 찾기로 간다', async () => {
  await open('/');
  await run('HomeScreen', 'onScan');
  await run('ScanScreen', 'onTypeInstead');
  expect(screen).toHavePathname('/search');
  await act(async () => router.back());
  expect(screen).toHavePathname('/');
});

test('책 찾기에서 연 바코드 화면에서 직접 입력을 고르면 책 찾기가 하나만 남는다', async () => {
  await open('/');
  await run('HomeScreen', 'onFindBook');
  await run('SearchScreen', 'onScan');
  await run('ScanScreen', 'onTypeInstead');
  expect(screen).toHavePathname('/search');
  await act(async () => router.back());
  expect(screen).toHavePathname('/');
});

test('장소에서 다른 곳을 둘러보면 장소 탭으로 돌아간다', async () => {
  await open('/');
  await pressTab('장소');
  await run('PlacesMapScreen', 'onOpenPlace', ID);
  expect(screen).toHavePathname(`/place/${ID}`);
  await run('SharedPlaceScreen', 'onBrowse');
  expect(screen).toHavePathname('/places');
});
