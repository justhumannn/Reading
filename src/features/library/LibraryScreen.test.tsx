import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { signOut } from '@/features/auth/authService';
import { fetchBookDetails } from '@/features/search/bookService';
import { makeBook } from '@/features/search/testBooks';

import { fetchEntries, fetchStatusCounts } from './libraryService';
import { LibraryScreen } from './LibraryScreen';
import { fetchPhotoUrls } from './photoService';
import { customEdition, makeEntry } from './testEntries';

jest.mock('@/features/auth/authService', () => ({ signOut: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/search/bookService', () => ({ fetchBookDetails: jest.fn() }));
jest.mock('./libraryService', () => ({ fetchStatusCounts: jest.fn(), fetchEntries: jest.fn() }));
jest.mock('./photoService', () => ({ ...jest.requireActual('./photoService'), fetchPhotoUrls: jest.fn() }));

const fetchCounts = jest.mocked(fetchStatusCounts);

const entries = jest.mocked(fetchEntries);
const counts = (finished = 0, reading = 0) => ({ finished, reading, want: 0 });
const props = { onFindBook: jest.fn(), onOpenEntry: jest.fn() };

async function renderLibrary() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><LibraryScreen {...props} /></QueryClientProvider>);
}

beforeEach(() => {
  jest.resetAllMocks();
  entries.mockResolvedValue({ entries: [], hasMore: false });
  jest.mocked(fetchBookDetails).mockResolvedValue([makeBook()]);
});

test('책이 없으면 빈 서재를 안내한다', async () => {
  fetchCounts.mockResolvedValue(counts());
  await renderLibrary();
  expect(await screen.findByText('아직 쌓은 책이 없어요')).toBeOnTheScreen();
  expect(screen.queryAllByTestId(/^book-spine/, { includeHiddenElements: true })).toHaveLength(0);
});

test('상태별 권수를 보여준다', async () => {
  fetchCounts.mockResolvedValue(counts(2, 1));
  await renderLibrary();
  expect(await screen.findByLabelText('완독 2권')).toBeOnTheScreen();
  expect(screen.getByLabelText('읽는 중 1권')).toBeOnTheScreen();
  expect(screen.getByLabelText('읽고 싶음 0권')).toBeOnTheScreen();
});

test('불러오지 못하면 다시 시도할 수 있다', async () => {
  fetchCounts.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(counts(1));
  await renderLibrary();
  expect(await screen.findByRole('alert')).toHaveTextContent('서재를 불러오지 못했어요.');
  await userEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByLabelText('완독 1권')).toBeOnTheScreen();
});

test('로그아웃이 실패하면 알려준다', async () => {
  fetchCounts.mockResolvedValue(counts());
  jest.mocked(signOut).mockResolvedValue({ ok: false, message: '인터넷 연결을 확인해 주세요.' });
  await renderLibrary();
  await userEvent.press(await screen.findByRole('button', { name: '로그아웃' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('인터넷 연결을 확인해 주세요.');
});

test('책 찾기 화면을 열 수 있다', async () => {
  fetchCounts.mockResolvedValue(counts());
  await renderLibrary();
  await userEvent.press(await screen.findByRole('button', { name: '책 찾기' }));
  expect(props.onFindBook).toHaveBeenCalled();
});

describe('책 목록', () => {
  const reading = makeEntry();
  const manual = makeEntry({ id: 'entry-2', status: 'finished', rating: 4.5, edition: customEdition() });

  test('제목과 기록을 보여주고, 누르면 그 책을 연다', async () => {
    fetchCounts.mockResolvedValue(counts(1, 1));
    entries.mockResolvedValue({ entries: [reading, manual], hasMore: false });
    await renderLibrary();
    expect(await screen.findByRole('button', { name: /^독립출판 책.*완독, 별점 4.5/ })).toBeOnTheScreen();
    await userEvent.press(await screen.findByRole('button', { name: /^밤의 서재.*읽는 중, 120\/320쪽/ }));
    expect(props.onOpenEntry).toHaveBeenCalledWith('entry-1');
    expect(screen.getByRole('link', { name: '책 정보 제공: 예스24' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: '밤의 서재, 예스24에서 보기' })).toBeOnTheScreen();
  });

  test('서점에 연결하지 못해도 기록은 보이고, 책 정보만 다시 불러올 수 있다', async () => {
    fetchCounts.mockResolvedValue(counts(0, 1));
    entries.mockResolvedValue({ entries: [reading], hasMore: false });
    jest.mocked(fetchBookDetails).mockRejectedValueOnce(new Error('unavailable'));
    await renderLibrary();
    expect(await screen.findByRole('button', { name: /^ISBN 9791100000014/ })).toBeOnTheScreen();
    await userEvent.press(await screen.findByRole('button', { name: '책 정보 다시 불러오기' }));
    expect(await screen.findByRole('button', { name: /^밤의 서재/ })).toBeOnTheScreen();
  });

  test('끝까지 내리면 이어서 불러오되, 순서가 바뀌어 겹친 책은 한 번만 보여준다', async () => {
    fetchCounts.mockResolvedValue(counts(1, 1));
    entries.mockResolvedValueOnce({ entries: [reading], hasMore: true }).mockResolvedValueOnce({ entries: [reading, manual], hasMore: false });
    await renderLibrary();
    await screen.findByRole('button', { name: /^밤의 서재/ });
    await fireEvent(screen.getByTestId('library-entries'), 'endReached');
    expect(await screen.findByRole('button', { name: /^독립출판 책/ })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^밤의 서재/ })).toHaveLength(1);
    expect(entries.mock.calls).toEqual([[0], [1]]);
  });

  test('내가 찍은 표지를 먼저 보여준다', async () => {
    fetchCounts.mockResolvedValue(counts(1));
    entries.mockResolvedValue({ entries: [{ ...manual, coverPhotoAt: '2026-12-28T00:00:00Z' }], hasMore: false });
    jest.mocked(fetchPhotoUrls).mockResolvedValue({ 'entry-2': 'https://photo' });
    await renderLibrary();
    await screen.findByRole('button', { name: /^독립출판 책/ });
    await screen.findByTestId('cover');
    expect(screen.getByTestId('cover')).toHaveProp('source', { uri: 'https://photo' });
  });
});
