import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { Image, useWindowDimensions } from 'react-native';

import { signOut } from '@/features/auth/authService';
import { fetchBookDetails } from '@/features/search/bookService';
import { makeBook } from '@/features/search/testBooks';

import type { LibraryEntry } from './entry';
import { fetchEntries, fetchStatusCounts } from './libraryService';
import { LibraryScreen } from './LibraryScreen';
import { fetchPhotoUrls } from './photoService';
import { customEdition, makeEntry } from './testEntries';

jest.mock('@/features/auth/authService', () => ({ signOut: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@/features/search/bookService', () => ({ fetchBookDetails: jest.fn() }));
jest.mock('./libraryService', () => ({ fetchStatusCounts: jest.fn(), fetchEntries: jest.fn() }));
jest.mock('./photoService', () => ({ ...jest.requireActual('./photoService'), fetchPhotoUrls: jest.fn() }));

const fetchCounts = jest.mocked(fetchStatusCounts);

const entries = jest.mocked(fetchEntries);
const counts = (finished = 0, reading = 0) => ({ finished, reading, want: 0 });
const toPage = (items: LibraryEntry[], hasMore = false, total = items.length) => ({ entries: items, hasMore, total });
const EVERYTHING = { status: null, genre: null, from: null, to: null };
const mockFontScale = (fontScale: number) => jest.mocked(useWindowDimensions).mockReturnValue({ width: 375, height: 812, scale: 2, fontScale });
const props = { onFindBook: jest.fn(), onBrowsePlaces: jest.fn(), onOpenEntry: jest.fn() };

async function renderLibrary() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><LibraryScreen {...props} /></QueryClientProvider>);
}

beforeEach(() => {
  jest.restoreAllMocks();
  jest.resetAllMocks();
  mockFontScale(1);
  entries.mockResolvedValue(toPage([]));
  jest.mocked(fetchBookDetails).mockResolvedValue([makeBook()]);
});

test('책이 없으면 빈 서재를 안내한다', async () => {
  fetchCounts.mockResolvedValue(counts());
  await renderLibrary();
  expect(await screen.findByText('아직 쌓은 책이 없어요')).toBeOnTheScreen();
  expect(screen.queryAllByTestId(/^book-spine/, { includeHiddenElements: true })).toHaveLength(0);
});

test('책이 놓인 장소를 둘러보러 간다', async () => {
  fetchCounts.mockResolvedValue(counts());
  await renderLibrary();
  await userEvent.press(screen.getByRole('button', { name: '장소 둘러보기' }));
  expect(props.onBrowsePlaces).toHaveBeenCalled();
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
    entries.mockResolvedValue(toPage([reading, manual]));
    await renderLibrary();
    expect(await screen.findByRole('button', { name: /^독립출판 책.*완독, 별점 4.5/ })).toBeOnTheScreen();
    await userEvent.press(await screen.findByRole('button', { name: /^밤의 서재.*읽는 중, 120\/320쪽/ }));
    expect(props.onOpenEntry).toHaveBeenCalledWith('entry-1');
    expect(screen.getByRole('link', { name: '책 정보 제공: 예스24' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: '밤의 서재, 예스24에서 보기' })).toBeOnTheScreen();
  });

  test('서점에 연결하지 못해도 기록은 보이고, 책 정보만 다시 불러올 수 있다', async () => {
    fetchCounts.mockResolvedValue(counts(0, 1));
    entries.mockResolvedValue(toPage([reading]));
    jest.mocked(fetchBookDetails).mockRejectedValueOnce(new Error('unavailable'));
    await renderLibrary();
    expect(await screen.findByRole('button', { name: /^ISBN 9791100000014/ })).toBeOnTheScreen();
    await userEvent.press(await screen.findByRole('button', { name: '책 정보 다시 불러오기' }));
    expect(await screen.findByRole('button', { name: /^밤의 서재/ })).toBeOnTheScreen();
  });

  test('끝까지 내리면 이어서 불러오되, 순서가 바뀌어 겹친 책은 한 번만 보여준다', async () => {
    fetchCounts.mockResolvedValue(counts(1, 1));
    entries.mockResolvedValueOnce(toPage([reading], true)).mockResolvedValueOnce(toPage([reading, manual]));
    await renderLibrary();
    await screen.findByRole('button', { name: /^밤의 서재/ });
    await fireEvent(screen.getByTestId('library-entries'), 'endReached');
    expect(await screen.findByRole('button', { name: /^독립출판 책/ })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^밤의 서재/ })).toHaveLength(1);
    expect(entries.mock.calls).toEqual([[0, EVERYTHING], [1, EVERYTHING]]);
  });

  test('내가 찍은 표지를 먼저 보여준다', async () => {
    fetchCounts.mockResolvedValue(counts(1));
    entries.mockResolvedValue(toPage([{ ...manual, coverPhotoAt: '2026-12-28T00:00:00Z' }]));
    jest.mocked(fetchPhotoUrls).mockResolvedValue({ 'entry-2': 'https://photo' });
    await renderLibrary();
    await screen.findByRole('button', { name: /^독립출판 책/ });
    await screen.findByTestId('cover');
    expect(screen.getByTestId('cover')).toHaveProp('source', { uri: 'https://photo' });
  });
});

describe('거르기', () => {
  const press = async (role: 'button' | 'radio', name: string) => userEvent.press(await screen.findByRole(role, { name }));

  beforeEach(() => {
    fetchCounts.mockResolvedValue(counts(2, 1));
    entries.mockResolvedValue(toPage([makeEntry()], false, 7));
  });

  test('갈래와 기간을 고르면 걸린 조건과 권수를 보여주고, 한 번에 풀 수 있다', async () => {
    await renderLibrary();
    await press('button', '거르기');
    await press('radio', '문학');
    await press('radio', '올해');
    const year = new Date().getFullYear();
    expect(entries).toHaveBeenLastCalledWith(0, { status: 'finished', genre: '문학', from: `${year}-01-01`, to: `${year}-12-31` });
    expect(await screen.findByText('문학, 올해: 7권')).toBeOnTheScreen();
    await press('button', '모두 보기');
    expect(screen.queryByText(/^문학, 올해/)).toBeNull();
    expect(screen.getByRole('radio', { name: '문학' })).not.toBeChecked();
  });

  test('직접 정한 기간은 날짜를 다 적었을 때 거른다', async () => {
    await renderLibrary();
    await press('button', '거르기');
    await press('radio', '직접 정하기');
    await fireEvent.changeText(screen.getByLabelText('언제부터'), '20260301');
    await waitFor(() => expect(entries).toHaveBeenLastCalledWith(0, { ...EVERYTHING, status: 'finished', from: '2026-03-01' }));
    await fireEvent.changeText(screen.getByLabelText('언제까지'), '20260201');
    expect(await screen.findByRole('alert')).toHaveTextContent(/시작한 날이 더 늦어요/);
    await press('button', '거르기 닫기');
    expect(screen.getByRole('alert')).toHaveTextContent(/시작한 날이 더 늦어요/);
  });

  test('맞는 책이 없으면 빈 서재로 오해하지 않게 알려준다', async () => {
    entries.mockImplementation(async (_, { genre }) => toPage(genre ? [] : [makeEntry()]));
    await renderLibrary();
    await press('button', '거르기');
    await press('radio', '종교');
    expect(await screen.findByText('조건에 맞는 책이 없어요')).toBeOnTheScreen();
    expect(screen.queryByText('아직 쌓은 책이 없어요')).toBeNull();
  });
});

describe('책 탑', () => {
  const finished = makeEntry({ status: 'finished', rating: 4.5, genre: '문학' });
  const showTower = async () => userEvent.press(await screen.findByRole('radio', { name: '책 탑' }));
  const mockImageSize = (width: number, height: number) => jest.spyOn(Image, 'getSize').mockImplementation(((_: string, done: (width: number, height: number) => void) => done(width, height)) as never);

  beforeEach(() => {
    fetchCounts.mockResolvedValue(counts(1));
    entries.mockResolvedValue(toPage([finished]));
    jest.mocked(fetchBookDetails).mockResolvedValue([makeBook({ spineUrl: 'https://image.yes24.com/goods/1/SIDE/L' })]);
  });

  test('다 읽은 책만 쌓고, 누르면 그 책을 연다', async () => {
    mockImageSize(40, 400);
    await renderLibrary();
    await showTower();
    expect(entries).toHaveBeenLastCalledWith(0, { ...EVERYTHING, status: 'finished' });
    await userEvent.press(await screen.findByRole('button', { name: '밤의 서재, 모의 저자, 문학, 완독, 별점 4.5' }));
    expect(props.onOpenEntry).toHaveBeenCalledWith('entry-1');
    expect(await screen.findByTestId('spine-photo')).toHaveProp('source', { uri: 'https://image.yes24.com/goods/1/SIDE/L' });
    expect(screen.getByRole('link', { name: '책 정보 제공: 예스24' })).toBeOnTheScreen();
  });

  test('서점에 책등 사진이 없으면 갈래와 제목을 적은 책등을 그린다', async () => {
    mockImageSize(280, 400);
    await renderLibrary();
    await showTower();
    expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
    expect(screen.getByText('문학')).toBeOnTheScreen();
    expect(screen.queryByTestId('spine-photo')).toBeNull();
  });

  test('글자를 크게 쓰면 갈래 이름을 빼서 제목 자리를 남긴다', async () => {
    mockImageSize(280, 400);
    mockFontScale(2);
    await renderLibrary();
    await showTower();
    expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
    expect(screen.queryByText('문학')).toBeNull();
  });

  test('사진을 불러오지 못해도 제목은 보인다', async () => {
    mockImageSize(40, 400);
    await renderLibrary();
    await showTower();
    await fireEvent(await screen.findByTestId('spine-photo'), 'error');
    expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
  });

  test('다 읽은 책이 없으면 책이 놓일 자리를 보여준다', async () => {
    entries.mockImplementation(async (_, { status }) => toPage(status ? [] : [makeEntry()]));
    await renderLibrary();
    await showTower();
    expect(await screen.findByText('아직 쌓은 책이 없어요')).toBeOnTheScreen();
  });
});
