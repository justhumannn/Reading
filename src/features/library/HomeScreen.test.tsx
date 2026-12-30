import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';

import { FlatList, Image, StyleSheet, useWindowDimensions } from 'react-native';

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
jest.mock('@/features/calendar/ReadingCalendar', () => {
  const { Button } = jest.requireActual('@/components/Button');
  return { ReadingCalendar: ({ onOpenEntry }: { onOpenEntry: (id: string) => void }) => <Button label="캘린더의 책" onPress={() => onOpenEntry('entry-1')} /> };
});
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

/** 이름이 label인 목록을 내려 하나를 고른다. */
async function choose(label: '읽기 상태' | '다 읽은 때' | '보기 방식', name: string) {
  await userEvent.press(await screen.findByRole('button', { name: new RegExp(`^${label}, `) }));
  await userEvent.press(screen.getByRole('radio', { name }));
}
const openTab = async (name: string | RegExp) => userEvent.press(screen.getByRole('tab', { name }));
const chooseView = (name: string) => choose('보기 방식', name);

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

test('기간을 고르면 그때 다 읽은 책을 보여준다', async () => {
  entries.mockResolvedValue(toPage([makeEntry({ status: 'finished' })]));
  await renderHome();
  expect(await screen.findByRole('button', { name: /^밤의 서재, / })).toBeOnTheScreen();
  entries.mockResolvedValue(toPage([]));
  await choose('다 읽은 때', '올해');
  const year = new Date().getFullYear();
  expect(entries).toHaveBeenLastCalledWith(0, { ...FINISHED, from: `${year}-01-01`, to: `${year}-12-31` });
  expect(await screen.findByText('조건에 맞는 책이 없어요')).toBeOnTheScreen();
  expect(screen.queryByText('아직 쌓은 책이 없어요')).toBeNull();
});

test('읽기 상태를 고르면 그 상태의 책을 보여주고, 다 읽지 않은 책에는 기간을 묻지 않는다', async () => {
  await renderHome();
  await choose('읽기 상태', '보유 중');
  expect(entries).toHaveBeenLastCalledWith(0, { ...FINISHED, status: 'owned' });
  expect(await screen.findByText('갖고만 있는 책이 없어요')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^다 읽은 때/ })).toBeNull();
  await choose('읽기 상태', '전체');
  expect(entries).toHaveBeenLastCalledWith(0, { ...FINISHED, status: null });
  expect(screen.getByRole('button', { name: '다 읽은 때, 전체 기간' })).toBeOnTheScreen();
});

test('기간을 직접 정할 때만 날짜 칸이 나오고, 잘못 적으면 알려준다', async () => {
  await renderHome();
  expect(screen.queryByLabelText('언제부터')).toBeNull();
  await choose('다 읽은 때', '직접 정하기');
  await fireEvent.changeText(screen.getByLabelText('언제부터'), '20260231');
  expect(await screen.findByRole('alert')).toHaveTextContent(/날짜를/);
});

test('불러오지 못하면 다시 시도할 수 있다', async () => {
  entries.mockRejectedValueOnce(new Error('offline'));
  await renderHome();
  expect(await screen.findByRole('alert')).toHaveTextContent('서재를 불러오지 못했어요.');
  await userEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('아직 쌓은 책이 없어요')).toBeOnTheScreen();
});

describe('캘린더', () => {
  test('위쪽 탭에서 고르면 책 목록과 고르는 버튼 대신 캘린더를 보여주고, 누르면 그 책을 연다', async () => {
    entries.mockResolvedValue(toPage([makeEntry({ status: 'finished' })]));
    await renderHome();
    await screen.findByRole('button', { name: /^밤의 서재, / });
    expect(screen.getByRole('tab', { name: '내 책' })).toBeSelected();
    expect(screen.queryByText(/\d권/)).toBeNull();
    await openTab('캘린더');
    expect(screen.getByRole('tab', { name: '캘린더' })).toBeSelected();
    expect(screen.getByRole('tab', { name: '내 책' })).not.toBeSelected();
    expect(screen.queryByRole('button', { name: /^(읽기 상태|다 읽은 때|보기 방식|밤의 서재), / })).toBeNull();
    await userEvent.press(screen.getByRole('button', { name: '캘린더의 책' }));
    expect(props.onOpenEntry).toHaveBeenCalledWith('entry-1');
  });

  test('책 탭으로 돌아가면 고르던 분류와 보기 방식이 그대로 있다', async () => {
    await renderHome();
    await choose('읽기 상태', '보유 중');
    await chooseView('표지');
    await openTab('캘린더');
    expect(screen.queryByText('갖고만 있는 책이 없어요')).toBeNull();
    await openTab('내 책');
    expect(screen.getByText('갖고만 있는 책이 없어요')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '보기 방식, 표지' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '캘린더의 책' })).toBeNull();
  });

  test('보기 방식에는 캘린더를 두지 않는다', async () => {
    await renderHome();
    await userEvent.press(await screen.findByRole('button', { name: /^보기 방식, / }));
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });
});

describe('표지', () => {
  const books = [1, 2, 3, 4].map((n) => makeEntry({ id: `entry-${n}`, status: 'finished', rating: n === 4 ? 4.5 : null, edition: customEdition({ id: `edition-${n}`, title: `책 ${n}` }) }));
  const showCovers = () => chooseView('표지');

  test('줄을 넘겨도 책마다 제 정보를 보여주고, 누르면 그 책을 연다', async () => {
    entries.mockResolvedValue(toPage(books));
    await renderHome();
    await showCovers();
    expect(await screen.findAllByRole('button', { name: /^책 \d, .*완독/ })).toHaveLength(4);
    expect(screen.getByText('★ 4.5')).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button', { name: '책 4, 모의 저자, 완독, 별점 4.5' }));
    expect(props.onOpenEntry).toHaveBeenCalledWith('entry-4');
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
    expect(await screen.findAllByRole('button', { name: /^밤의 서재.*완독/ })).toHaveLength(14);
  });

  test('다 읽은 책이 없으면 책이 놓일 자리를 보여준다', async () => {
    entries.mockResolvedValue(toPage([]));
    await renderHome();
    expect(await screen.findByText('아직 쌓은 책이 없어요')).toBeOnTheScreen();
  });
});

describe('책장', () => {
  const makeBooks = (count: number) => Array.from({ length: count }, (_, n) => makeEntry({ id: `entry-${n + 1}`, status: 'finished', totalPages: 200, edition: customEdition({ id: `edition-${n + 1}`, title: `책 ${n + 1}` }) }));
  const showShelves = () => chooseView('책장');
  const countBooks = () => screen.getAllByTestId('shelf').map((shelf) => within(shelf).queryAllByRole('button').length);

  test('먼저 읽은 책부터 꽂고, 누르면 그 책을 연다', async () => {
    entries.mockResolvedValue(toPage(makeBooks(2)));
    await renderHome();
    await showShelves();
    await userEvent.press(await screen.findByRole('button', { name: /^책 2, .*완독/ }));
    expect(entries).toHaveBeenLastCalledWith(0, { ...FINISHED, isOldestFirst: true });
    expect(props.onOpenEntry).toHaveBeenCalledWith('entry-2');
  });

  test('한 줄이 차면 다음 책을 아래 칸에 꽂는다', async () => {
    // 폭 375 화면에서 여백과 옆판을 뺀 한 줄은 303이라, 가장 얇은 26짜리 책이 열한 권 들어간다.
    entries.mockResolvedValue(toPage(makeBooks(14)));
    await renderHome();
    await showShelves();
    await screen.findByRole('button', { name: /^책 14,/ });
    expect(countBooks()).toEqual([11, 3, 0, 0]);
  });

  test('책이 적어도 네 칸을 보여준다', async () => {
    entries.mockResolvedValue(toPage(makeBooks(1)));
    await renderHome();
    await showShelves();
    await screen.findByRole('button', { name: /^책 1,/ });
    expect(countBooks()).toEqual([1, 0, 0, 0]);
  });

  test('네 칸이 차면 새 책장에 꽂고, 단추나 손으로 옆으로 넘긴다', async () => {
    const goTo = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => {});
    entries.mockResolvedValue(toPage(makeBooks(45)));
    await renderHome();
    await showShelves();
    expect(await screen.findByLabelText('책장 2개 중 1번째')).toHaveTextContent('1/2');
    expect(countBooks().slice(0, 4)).toEqual([11, 11, 11, 11]);
    expect(screen.getByRole('button', { name: '이전 책장' })).toBeDisabled();
    await userEvent.press(screen.getByRole('button', { name: '다음 책장' }));
    expect(goTo).toHaveBeenCalledWith({ index: 1 });
    const pager = screen.getByTestId('bookcases');
    await fireEvent(pager, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 375, height: 520 } } });
    await fireEvent(pager, 'contentSizeChange', 750, 520);
    await fireEvent.scroll(pager, { nativeEvent: { contentOffset: { x: 375, y: 0 }, contentSize: { width: 750, height: 520 }, layoutMeasurement: { width: 375, height: 520 } } });
    expect(screen.getByLabelText('책장 2개 중 2번째')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '다음 책장' })).toBeDisabled();
    expect(await screen.findByRole('button', { name: /^책 45,/ })).toBeOnTheScreen();
  });

  test('책장이 하나뿐이면 넘기는 단추를 두지 않는다', async () => {
    entries.mockResolvedValue(toPage(makeBooks(44)));
    await renderHome();
    await showShelves();
    await screen.findByRole('button', { name: /^책 44,/ });
    expect(screen.queryByRole('button', { name: '다음 책장' })).toBeNull();
  });

  test('다음 책장이 나올 때까지 책을 더 불러오고, 다 부르기 전에는 전체 수를 적지 않는다', async () => {
    const all = makeBooks(140);
    entries.mockImplementation(async (page) => toPage(all.slice(page * 20, page * 20 + 20), page < 6, 140));
    await renderHome();
    await showShelves();
    expect(await screen.findByLabelText('1번째 책장')).toBeOnTheScreen();
    const pages = entries.mock.calls.filter(([, query]) => query.isOldestFirst).map(([page]) => page);
    expect(pages).toEqual([0, 1, 2, 3, 4]);
  });

  test('더 불러오다 실패하면 되풀이하지 않고 다시 시도할 수 있게 한다', async () => {
    entries.mockImplementation(async (page) => {
      if (page > 0) throw new Error('끊김');
      return toPage(makeBooks(20), true, 40);
    });
    await renderHome();
    await showShelves();
    expect(await screen.findByRole('button', { name: '다시 시도' })).toBeOnTheScreen();
    expect(entries.mock.calls.filter(([page, query]) => page === 1 && query.isOldestFirst)).toHaveLength(1);
  });

  test('두께를 아직 모르는 책부터는 정보가 올 때까지 꽂지 않는다', async () => {
    let arrive = (_: ReturnType<typeof makeBook>[]) => {};
    jest.mocked(fetchBookDetails).mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
    const [first, last] = makeBooks(2);
    entries.mockResolvedValue(toPage([first!, makeEntry({ id: 'store', status: 'finished' }), last!]));
    await renderHome();
    await showShelves();
    expect(await screen.findByRole('button', { name: /^책 1,/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^책 2,/ })).toBeNull();
    expect(screen.getByLabelText('서재를 불러오는 중')).toBeOnTheScreen();
    await act(async () => arrive([makeBook()]));
    expect(await screen.findByRole('button', { name: /^책 2,/ })).toBeOnTheScreen();
    expect(countBooks()).toEqual([3, 0, 0, 0]);
  });

  test('첫 책의 정보를 기다리는 동안 책이 없다고 하지 않는다', async () => {
    jest.mocked(fetchBookDetails).mockReturnValue(new Promise(() => {}));
    entries.mockResolvedValue(toPage([makeEntry({ status: 'finished' })]));
    await renderHome();
    await showShelves();
    await waitFor(() => expect(fetchBookDetails).toHaveBeenCalled());
    expect(screen.getByLabelText('서재를 불러오는 중')).toBeOnTheScreen();
    expect(screen.queryByText('아직 꽂은 책이 없어요')).toBeNull();
  });

  test('책등 사진은 자르지 않고 책에 꼭 맞게 그린다', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation(((_: string, done: (width: number, height: number) => void) => done(40, 400)) as never);
    entries.mockResolvedValue(toPage([makeEntry({ id: 'entry-1', status: 'finished' })]));
    jest.mocked(fetchBookDetails).mockResolvedValue([makeBook({ spineUrl: 'https://image.yes24.com/goods/1/SIDE/L' })]);
    await renderHome();
    await showShelves();
    const photo = StyleSheet.flatten((await screen.findByTestId('spine-photo')).props.style);
    const book = StyleSheet.flatten(screen.getByRole('button', { name: /^밤의 서재, / }).props.style);
    expect(photo).toMatchObject({ width: book.width, height: book.height });
  });

  test('다 읽은 책이 없으면 빈 책장을 보여준다', async () => {
    await renderHome();
    await showShelves();
    expect(await screen.findByText('아직 꽂은 책이 없어요')).toBeOnTheScreen();
  });
});
