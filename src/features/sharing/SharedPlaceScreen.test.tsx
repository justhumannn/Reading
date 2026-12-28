import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { customEdition } from '@/features/library/testEntries';
import { fetchBookDetails } from '@/features/search/bookService';
import { makeBook } from '@/features/search/testBooks';
import { confirm } from '@/lib/confirm';

import { SharedPlaceScreen } from './SharedPlaceScreen';
import { blockSharer, fetchPlaceBooks, fetchSharedCover, fetchSharedPlace, reportBook } from './sharingService';
import { makeSharedBook, makeSharedPlace } from './testSharing';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/search/bookService', () => ({ fetchBookDetails: jest.fn() }));
jest.mock('@/lib/confirm', () => ({ confirm: jest.fn() }));
jest.mock('./sharingService', () => ({
  ...jest.requireActual('./sharingService'), fetchSharedPlace: jest.fn(), fetchPlaceBooks: jest.fn(), fetchSharedCover: jest.fn(), reportBook: jest.fn(), blockSharer: jest.fn(),
}));

const onBrowse = jest.fn();
const press = async (name: string) => userEvent.press(await screen.findByRole('button', { name }));
const REPORT = '밤의 서재, 신고하거나 차단하기';
const BLOCK = '이 사람이 놓은 책 모두 보지 않기';

async function renderPlace() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><SharedPlaceScreen placeId="place-1" onBrowse={onBrowse} /></QueryClientProvider>);
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(fetchSharedPlace).mockResolvedValue(makeSharedPlace());
  jest.mocked(fetchPlaceBooks).mockResolvedValue({ books: [makeSharedBook()], hasMore: false });
  jest.mocked(fetchBookDetails).mockResolvedValue([makeBook()]);
  jest.mocked(fetchSharedCover).mockResolvedValue('data:image/jpeg;base64,AQID');
  jest.mocked(confirm).mockResolvedValue(true);
});

test('장소와 그곳에 놓인 책을 출처와 함께 보여준다', async () => {
  await renderPlace();
  expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: '모의커피 한바다점' })).toBeOnTheScreen();
  expect(screen.getByText('책 2권, 카페, 모의특별시 모의로 1')).toBeOnTheScreen();
  expect(screen.getByText('책 정보 제공: 예스24')).toBeOnTheScreen();
  expect(screen.getByText(/상가정보/)).toBeOnTheScreen();
});

test('직접 등록한 책은 찍은 표지로 보여주고, 내 책은 신고하지 않는다', async () => {
  jest.mocked(fetchPlaceBooks).mockResolvedValue({ books: [makeSharedBook({ id: 'entry-2', edition: customEdition(), hasCover: true, isMine: true })], hasMore: false });
  await renderPlace();
  expect(await screen.findByText('독립출판 책')).toBeOnTheScreen();
  expect(screen.getByText('내가 놓은 책')).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByTestId('cover').props.source).toEqual({ uri: 'data:image/jpeg;base64,AQID' }));
  expect(screen.queryByRole('button', { name: /신고하거나/ })).toBeNull();
});

test('끝까지 내리면 다음 책을 가져오고, 겹친 책은 한 번만 보여준다', async () => {
  const custom = makeSharedBook({ id: 'entry-2', edition: customEdition() });
  jest.mocked(fetchPlaceBooks).mockResolvedValueOnce({ books: [makeSharedBook()], hasMore: true }).mockResolvedValue({ books: [makeSharedBook(), custom], hasMore: false });
  await renderPlace();
  await screen.findByText('밤의 서재');
  await fireEvent(screen.getByTestId('place-books'), 'endReached');
  expect(await screen.findByText('독립출판 책')).toBeOnTheScreen();
  expect(fetchPlaceBooks).toHaveBeenLastCalledWith('place-1', 1);
  expect(screen.getAllByText('밤의 서재')).toHaveLength(1);
});

test('놓인 책이 없으면 다른 장소로 안내한다', async () => {
  jest.mocked(fetchSharedPlace).mockResolvedValue(null);
  jest.mocked(fetchPlaceBooks).mockResolvedValue({ books: [], hasMore: false });
  await renderPlace();
  await press('다른 장소 둘러보기');
  expect(onBrowse).toHaveBeenCalled();
});

test('불러오지 못하면 다시 시도할 수 있다', async () => {
  jest.mocked(fetchSharedPlace).mockRejectedValueOnce(new Error('offline'));
  jest.mocked(fetchPlaceBooks).mockRejectedValueOnce(new Error('offline'));
  await renderPlace();
  await press('다시 시도');
  expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
});

test('까닭을 골라 신고하면 책이 사라진다', async () => {
  await renderPlace();
  await press(REPORT);
  await userEvent.press(screen.getByRole('radio', { name: /집이나 개인정보/ }));
  await press('신고하기');
  expect(await screen.findByText('신고했어요')).toBeOnTheScreen();
  expect(reportBook).toHaveBeenCalledWith('entry-1', 'privacy');
  jest.mocked(fetchPlaceBooks).mockResolvedValue({ books: [], hasMore: false });
  await press('닫기');
  expect(await screen.findByText('지금은 놓인 책이 없어요')).toBeOnTheScreen();
});

test('신고한 뒤에 이어서 차단할 수 있다', async () => {
  await renderPlace();
  await press(REPORT);
  await press('신고하기');
  await screen.findByText('신고했어요');
  await press(BLOCK);
  expect(blockSharer).toHaveBeenCalledWith('entry-1');
  await waitFor(() => expect(screen.queryByText('신고했어요')).toBeNull());
});

test('신고하거나 차단하지 못하면 까닭을 알려주고 창을 닫지 않는다', async () => {
  jest.mocked(reportBook).mockRejectedValue(new Error('신고하지 못했어요.'));
  jest.mocked(blockSharer).mockRejectedValue(new Error('차단하지 못했어요.'));
  await renderPlace();
  await press(REPORT);
  await press('신고하기');
  expect(await screen.findByText('신고하지 못했어요.')).toBeOnTheScreen();
  await press(BLOCK);
  expect(await screen.findByText('차단하지 못했어요.')).toBeOnTheScreen();
  expect(screen.queryByText('신고하지 못했어요.')).toBeNull();
});

test('차단은 한 번 더 묻고, 그만두면 차단하지 않는다', async () => {
  jest.mocked(confirm).mockResolvedValue(false);
  await renderPlace();
  await press(REPORT);
  await press(BLOCK);
  expect(confirm).toHaveBeenCalled();
  expect(blockSharer).not.toHaveBeenCalled();
});

test('신고하는 사이에 사라진 책은 창을 닫으면 목록에서도 사라진다', async () => {
  jest.mocked(reportBook).mockRejectedValue(new Error('이미 사라진 책이에요.'));
  await renderPlace();
  await press(REPORT);
  await press('신고하기');
  await screen.findByText('이미 사라진 책이에요.');
  jest.mocked(fetchPlaceBooks).mockResolvedValue({ books: [], hasMore: false });
  await press('닫기');
  expect(await screen.findByText('지금은 놓인 책이 없어요')).toBeOnTheScreen();
});

test('다음 책을 가져오지 못하면 그 쪽부터 다시 가져온다', async () => {
  const custom = makeSharedBook({ id: 'entry-2', edition: customEdition() });
  jest.mocked(fetchPlaceBooks).mockResolvedValueOnce({ books: [makeSharedBook()], hasMore: true }).mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ books: [custom], hasMore: false });
  await renderPlace();
  await screen.findByText('밤의 서재');
  await fireEvent(screen.getByTestId('place-books'), 'endReached');
  await press('다시 시도');
  expect(await screen.findByText('독립출판 책')).toBeOnTheScreen();
  expect(jest.mocked(fetchPlaceBooks).mock.calls.map(([, page]) => page)).toEqual([0, 1, 1]);
});
