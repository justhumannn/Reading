import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { Image, useWindowDimensions } from 'react-native';

import { fetchBookDetails } from '@/features/search/bookService';
import { makeBook } from '@/features/search/testBooks';

import type { LibraryEntry } from './entry';
import { HomeScreen } from './HomeScreen';
import { fetchEntries } from './libraryService';
import { fetchPhotoUrls } from './photoService';
import { customEdition, makeEntry } from './testEntries';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@/features/search/bookService', () => ({ fetchBookDetails: jest.fn() }));
jest.mock('./libraryService', () => ({ fetchEntries: jest.fn() }));
jest.mock('./photoService', () => ({ ...jest.requireActual('./photoService'), fetchPhotoUrls: jest.fn() }));

const entries = jest.mocked(fetchEntries);
const toPage = (items: LibraryEntry[], hasMore = false, total = items.length) => ({ entries: items, hasMore, total });
const FINISHED = { status: 'finished', genre: null, from: null, to: null };
const mockFontScale = (fontScale: number) => jest.mocked(useWindowDimensions).mockReturnValue({ width: 375, height: 812, scale: 2, fontScale });
const props = { onFindBook: jest.fn(), onScan: jest.fn(), onOpenEntry: jest.fn() };

async function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><HomeScreen {...props} /></QueryClientProvider>);
}

beforeEach(() => {
  jest.restoreAllMocks();
  jest.resetAllMocks();
  mockFontScale(1);
  entries.mockResolvedValue(toPage([]));
  jest.mocked(fetchBookDetails).mockResolvedValue([makeBook()]);
});

test('검색창과 바코드 단추로 책을 찾는다', async () => {
  await renderHome();
  await userEvent.press(screen.getByRole('button', { name: '책 찾기' }));
  expect(props.onFindBook).toHaveBeenCalled();
  await userEvent.press(screen.getByRole('button', { name: '바코드로 찾기' }));
  expect(props.onScan).toHaveBeenCalled();
});

test('기간을 고르면 그때 다 읽은 책과 권수를 보여준다', async () => {
  entries.mockResolvedValue(toPage([makeEntry({ status: 'finished' })], false, 47));
  await renderHome();
  await userEvent.press(await screen.findByRole('button', { name: '다 읽은 때 고르기, 전체, 47권' }));
  entries.mockResolvedValue(toPage([]));
  await userEvent.press(screen.getByRole('radio', { name: '올해' }));
  const year = new Date().getFullYear();
  expect(entries).toHaveBeenLastCalledWith(0, { ...FINISHED, from: `${year}-01-01`, to: `${year}-12-31` });
  expect(await screen.findByRole('button', { name: '다 읽은 때 고르기, 올해, 0권' })).toBeExpanded();
  expect(screen.getByText('조건에 맞는 책이 없어요')).toBeOnTheScreen();
  expect(screen.queryByText('아직 쌓은 책이 없어요')).toBeNull();
});

test('기간을 잘못 적으면 접어 두어도 알려준다', async () => {
  await renderHome();
  await userEvent.press(await screen.findByRole('button', { name: /^다 읽은 때 고르기/ }));
  await userEvent.press(screen.getByRole('radio', { name: '직접 정하기' }));
  await fireEvent.changeText(screen.getByLabelText('언제부터'), '20260231');
  expect(await screen.findByRole('alert')).toHaveTextContent(/날짜를/);
  await userEvent.press(screen.getByRole('button', { name: /^다 읽은 때 고르기/ }));
  expect(screen.getByRole('alert')).toHaveTextContent(/날짜를/);
});

test('불러오지 못하면 다시 시도할 수 있다', async () => {
  entries.mockRejectedValueOnce(new Error('offline'));
  await renderHome();
  expect(await screen.findByRole('alert')).toHaveTextContent('서재를 불러오지 못했어요.');
  await userEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('아직 쌓은 책이 없어요')).toBeOnTheScreen();
});

describe('표지', () => {
  const books = [1, 2, 3, 4].map((n) => makeEntry({ id: `entry-${n}`, status: 'finished', rating: n === 4 ? 4.5 : null, edition: customEdition({ id: `edition-${n}`, title: `책 ${n}` }) }));
  const showCovers = async () => userEvent.press(await screen.findByRole('radio', { name: '표지' }));

  test('줄을 넘겨도 책마다 제 정보를 보여주고, 누르면 그 책을 연다', async () => {
    entries.mockResolvedValue(toPage(books));
    await renderHome();
    await showCovers();
    expect(await screen.findAllByRole('button', { name: /^책 \d, .*완독/ })).toHaveLength(4);
    expect(screen.getByText('★ 4.5')).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button', { name: '책 4, 모의 저자, 완독, 별점 4.5' }));
    expect(props.onOpenEntry).toHaveBeenCalledWith('entry-4');
  });

  test('서점의 책에는 상품 링크와 출처를 함께 둔다', async () => {
    entries.mockResolvedValue(toPage([makeEntry({ status: 'finished' })]));
    await renderHome();
    await showCovers();
    expect(await screen.findByRole('link', { name: '밤의 서재, 예스24에서 보기' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: '책 정보 제공: 예스24' })).toBeOnTheScreen();
  });

  test('내가 찍은 표지를 먼저 보여준다', async () => {
    entries.mockResolvedValue(toPage([{ ...books[0]!, coverPhotoAt: '2026-12-28T00:00:00Z' }]));
    jest.mocked(fetchPhotoUrls).mockResolvedValue({ 'entry-1': 'https://photo' });
    await renderHome();
    await showCovers();
    expect(await screen.findByTestId('cover')).toHaveProp('source', { uri: 'https://photo' });
  });

  test('끝까지 내리면 이어서 불러온다', async () => {
    entries.mockResolvedValueOnce(toPage(books.slice(0, 2), true)).mockResolvedValueOnce(toPage(books.slice(1)));
    await renderHome();
    await showCovers();
    await screen.findByRole('button', { name: /^책 1/ });
    await fireEvent(screen.getByTestId('home-entries'), 'endReached');
    expect(await screen.findByRole('button', { name: /^책 4/ })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^책 2/ })).toHaveLength(1);
  });
});

describe('책 탑', () => {
  const finished = makeEntry({ status: 'finished', rating: 4.5, genre: '문학' });
  const mockImageSize = (width: number, height: number) => jest.spyOn(Image, 'getSize').mockImplementation(((_: string, done: (width: number, height: number) => void) => done(width, height)) as never);

  beforeEach(() => {
    entries.mockResolvedValue(toPage([finished]));
    jest.mocked(fetchBookDetails).mockResolvedValue([makeBook({ spineUrl: 'https://image.yes24.com/goods/1/SIDE/L' })]);
  });

  test('다 읽은 책만 쌓고, 누르면 그 책을 연다', async () => {
    mockImageSize(40, 400);
    await renderHome();
    expect(entries).toHaveBeenLastCalledWith(0, FINISHED);
    await userEvent.press(await screen.findByRole('button', { name: '밤의 서재, 모의 저자, 문학, 완독, 별점 4.5' }));
    expect(props.onOpenEntry).toHaveBeenCalledWith('entry-1');
    expect(await screen.findByTestId('spine-photo')).toHaveProp('source', { uri: 'https://image.yes24.com/goods/1/SIDE/L' });
    expect(screen.getByRole('link', { name: '책 정보 제공: 예스24' })).toBeOnTheScreen();
  });

  test('서점에 책등 사진이 없으면 갈래와 제목을 적은 책등을 그린다', async () => {
    mockImageSize(280, 400);
    await renderHome();
    expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
    expect(screen.getByText('문학')).toBeOnTheScreen();
    expect(screen.queryByTestId('spine-photo')).toBeNull();
  });

  test('글자를 크게 쓰면 갈래 이름을 빼서 제목 자리를 남긴다', async () => {
    mockImageSize(280, 400);
    mockFontScale(2);
    await renderHome();
    expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
    expect(screen.queryByText('문학')).toBeNull();
  });

  test('사진을 불러오지 못해도 제목은 보인다', async () => {
    mockImageSize(40, 400);
    await renderHome();
    await fireEvent(await screen.findByTestId('spine-photo'), 'error');
    expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
  });

  test('한 화면에 들어갈 책은 처음부터 모두 쌓여 있다', async () => {
    const many = Array.from({ length: 14 }, (_, n) => makeEntry({ id: `entry-${n}`, status: 'finished' }));
    entries.mockResolvedValue(toPage(many));
    await renderHome();
    expect(await screen.findAllByRole('button', { name: /완독/ })).toHaveLength(14);
  });

  test('다 읽은 책이 없으면 책이 놓일 자리를 보여준다', async () => {
    entries.mockResolvedValue(toPage([]));
    await renderHome();
    expect(await screen.findByText('아직 쌓은 책이 없어요')).toBeOnTheScreen();
  });
});
