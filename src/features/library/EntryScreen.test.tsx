import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { shouldLocateOnOpen } from '@/features/places/currentLocation';
import { fetchRecentPlaces } from '@/features/places/placeService';
import { makePlace } from '@/features/places/testPlaces';
import { fetchBookDetails } from '@/features/search/bookService';
import { makeBook } from '@/features/search/testBooks';
import { confirm } from '@/lib/confirm';
import { clearTempPhotos } from '@/lib/tempPhotos';

import { EntryScreen } from './EntryScreen';
import { fetchEntry, removeEntry, updateRecord } from './libraryService';
import { cropPhoto, pickPhoto } from './photoPicker';
import { deletePhoto, fetchPhotoUrls, savePhoto } from './photoService';
import { customEdition, makeEntry } from './testEntries';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/features/search/bookService', () => ({ fetchBookDetails: jest.fn() }));
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
jest.mock('@/features/places/currentLocation', () => ({ LocationError: class extends Error {}, shouldLocateOnOpen: jest.fn(), getCurrentCoords: jest.fn() }));
jest.mock('@/features/places/placeService', () => ({ fetchRecentPlaces: jest.fn() }));
jest.mock('@/lib/confirm', () => ({ confirm: jest.fn() }));
jest.mock('@/lib/useLeaveGuard', () => ({ useLeaveGuard: () => (navigate: () => void) => navigate() }));
jest.mock('./libraryService', () => ({ fetchEntry: jest.fn(), updateRecord: jest.fn(), removeEntry: jest.fn() }));
jest.mock('@/lib/tempPhotos', () => ({ clearTempPhotos: jest.fn() }));
jest.mock('./photoPicker', () => ({ pickPhoto: jest.fn(), cropPhoto: jest.fn() }));
jest.mock('./photoService', () => ({ ...jest.requireActual('./photoService'), savePhoto: jest.fn(), deletePhoto: jest.fn(), fetchPhotoUrls: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const props = { entryId: 'entry-1', onDone: jest.fn(), onEditInfo: jest.fn() };
const PHOTO = { uri: 'file:///p.jpg', width: 100, height: 150 };
const press = async (name: string) => userEvent.press(await screen.findByRole('button', { name }));

async function renderEntry(entry = makeEntry()) {
  jest.mocked(fetchEntry).mockResolvedValue(entry);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><EntryScreen {...props} /></QueryClientProvider>);
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(fetchBookDetails).mockResolvedValue([makeBook({ pages: 276 })]);
  jest.mocked(fetchPhotoUrls).mockResolvedValue({ 'entry-1': 'https://photo' });
  jest.mocked(confirm).mockResolvedValue(true);
  jest.mocked(shouldLocateOnOpen).mockResolvedValue(false);
});

test('읽은 쪽수를 고쳐 저장한다', async () => {
  await renderEntry();
  await fireEvent.changeText(await screen.findByLabelText('읽은 쪽'), '200');
  await press('저장');
  await waitFor(() => expect(props.onDone).toHaveBeenCalled());
  expect(updateRecord).toHaveBeenCalledWith('entry-1', expect.objectContaining({ status: 'reading', current_page: 200, total_pages: 320 }));
});

test('전체 쪽수를 적은 적이 없으면 서점 정보로 채워 둔다', async () => {
  await renderEntry(makeEntry({ totalPages: null }));
  await waitFor(() => expect(screen.getByLabelText('전체 쪽')).toHaveDisplayValue('276'));
});

test('갈래를 비워 두었으면 서점 분류로 되돌리지 않는다', async () => {
  await renderEntry();
  await screen.findByText('밤의 서재');
  expect(screen.getByText('갈래 없음')).toBeOnTheScreen();
});

test('갈래를 바꿀 수 있다', async () => {
  await renderEntry(makeEntry({ genre: '문학' }));
  expect(await screen.findByText('문학')).toBeOnTheScreen();
  await press('갈래 바꾸기');
  await userEvent.press(screen.getByRole('radio', { name: '예술·만화' }));
  await press('저장');
  await waitFor(() => expect(updateRecord).toHaveBeenCalledWith('entry-1', expect.objectContaining({ genre: '예술' })));
});

test('완독으로 바꾸면 별점과 다 읽은 날을 적을 수 있다', async () => {
  await renderEntry();
  expect(await screen.findByLabelText('읽은 쪽')).toBeOnTheScreen();
  expect(screen.queryByLabelText('별점')).toBeNull();
  await userEvent.press(screen.getByRole('radio', { name: '완독' }));
  await userEvent.press(screen.getByTestId('rating-4', { includeHiddenElements: true }));
  await fireEvent.changeText(screen.getByLabelText('독후감'), '좋았다');
  await press('저장');
  await waitFor(() => expect(updateRecord).toHaveBeenCalledWith('entry-1', expect.objectContaining({
    status: 'finished', rating: 4, review: '좋았다', finished_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  })));
});

test('잘못 적은 값은 저장하지 않고 이유를 알려준다', async () => {
  await renderEntry();
  await fireEvent.changeText(await screen.findByLabelText('읽은 쪽'), '999');
  await press('저장');
  expect(await screen.findByRole('alert')).toHaveTextContent(/전체 쪽수보다/);
  expect(updateRecord).not.toHaveBeenCalled();
});

test('저장에 실패하면 적은 내용을 그대로 두고 알려준다', async () => {
  jest.mocked(updateRecord).mockRejectedValue(new Error('저장하지 못했어요.'));
  await renderEntry();
  await fireEvent.changeText(await screen.findByLabelText('독후감'), '쓰던 글');
  await press('저장');
  expect(await screen.findByRole('alert')).toHaveTextContent('저장하지 못했어요.');
  expect(screen.getByLabelText('독후감')).toHaveDisplayValue('쓰던 글');
  expect(props.onDone).not.toHaveBeenCalled();
});

test('저장하는 동안 고친 내용은 받지 않아, 저장된 것처럼 보이다 사라지지 않는다', async () => {
  let fail = (_error: Error) => {};
  jest.mocked(updateRecord).mockReturnValue(new Promise((_, reject) => { fail = reject; }));
  await renderEntry();
  await fireEvent.changeText(await screen.findByLabelText('독후감'), '쓰던 글');
  await press('저장');
  await fireEvent.changeText(screen.getByLabelText('독후감'), '저장 중에 더 쓴 글');
  expect(screen.getByLabelText('독후감')).toHaveDisplayValue('쓰던 글');
  await act(async () => fail(new Error('저장하지 못했어요.')));
  expect(await screen.findByRole('alert')).toHaveTextContent('저장하지 못했어요.');
});

test('저장하는 중에 화면을 떠났으면 서재로 끌고 가지 않는다', async () => {
  let finish = () => {};
  jest.mocked(updateRecord).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await renderEntry();
  await press('저장');
  await screen.unmount();
  await act(async () => finish());
  expect(props.onDone).not.toHaveBeenCalled();
});

test('사진 주소를 받지 못하면 계속 기다리게 하지 않고 다시 불러올 수 있다', async () => {
  jest.mocked(fetchPhotoUrls).mockRejectedValueOnce(new Error('offline'));
  await renderEntry(makeEntry({ spinePhotoAt: '2026-12-28T00:00:00Z' }));
  await press('책등 사진 다시 불러오기');
  expect(await screen.findByLabelText('내가 찍은 책등 사진')).toBeOnTheScreen();
});

test('서재에서 빼기 전에 한 번 더 묻는다', async () => {
  jest.mocked(confirm).mockResolvedValueOnce(false);
  await renderEntry();
  await press('서재에서 빼기');
  expect(removeEntry).not.toHaveBeenCalled();
  await press('서재에서 빼기');
  await waitFor(() => expect(props.onDone).toHaveBeenCalled());
  expect(removeEntry).toHaveBeenCalledWith(makeEntry());
});

test('표지를 찍어 자르고 저장한다', async () => {
  jest.mocked(pickPhoto).mockResolvedValue(PHOTO);
  jest.mocked(cropPhoto).mockResolvedValue('anBlZw==');
  await renderEntry();
  await press('표지 사진 찍기');
  await press('이대로 쓰기');
  await waitFor(() => expect(savePhoto).toHaveBeenCalledWith(makeEntry(), 'cover', 'anBlZw=='));
  await waitFor(() => expect(clearTempPhotos).toHaveBeenCalled());
  expect(pickPhoto).toHaveBeenCalledWith('camera');
  await waitFor(() => expect(screen.queryByRole('button', { name: '이대로 쓰기' })).toBeNull());
});

test('사진을 고르지 않고 닫으면 자르기 화면이 열리지 않고, 못 열면 알려준다', async () => {
  jest.mocked(pickPhoto).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('사진을 열지 못했어요.'));
  await renderEntry();
  await press('책등 사진 앨범에서 고르기');
  expect(screen.queryByRole('button', { name: '이대로 쓰기' })).toBeNull();
  await press('책등 사진 앨범에서 고르기');
  expect(await screen.findByRole('alert')).toHaveTextContent('사진을 열지 못했어요.');
});

test('찍어 둔 사진을 보여주고, 지울 수 있다', async () => {
  const entry = makeEntry({ spinePhotoAt: '2026-12-28T00:00:00Z' });
  await renderEntry(entry);
  expect(await screen.findByLabelText('내가 찍은 책등 사진')).toBeOnTheScreen();
  await press('책등 사진 지우기');
  await waitFor(() => expect(deletePhoto).toHaveBeenCalledWith(entry, 'spine'));
});

test('직접 등록한 책만 책 정보를 고칠 수 있다', async () => {
  await renderEntry(makeEntry({ edition: customEdition() }));
  await press('책 정보 고치기');
  expect(props.onEditInfo).toHaveBeenCalled();
  expect(fetchBookDetails).not.toHaveBeenCalled();
});

test('지워진 기록이면 알려주고, 못 불러오면 다시 시도할 수 있다', async () => {
  jest.mocked(fetchEntry).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(null);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><EntryScreen {...props} /></QueryClientProvider>);
  await press('다시 시도');
  expect(await screen.findByText('서재에 없는 책이에요')).toBeOnTheScreen();
});

test('읽은 장소를 골라 저장한다', async () => {
  jest.mocked(fetchRecentPlaces).mockResolvedValue([makePlace()]);
  await renderEntry();
  await press('장소 고르기');
  await press('모의커피 한바다점, 카페, 모의특별시 모의로 1');
  expect(await screen.findByText('모의커피 한바다점')).toBeOnTheScreen();
  await press('저장');
  await waitFor(() => expect(updateRecord).toHaveBeenCalledWith('entry-1', expect.objectContaining({ place_id: 'place-1' })));
});

test('적어 둔 장소를 지울 수 있고, 아직 읽지 않은 책에는 장소를 묻지 않는다', async () => {
  await renderEntry(makeEntry({ place: makePlace() }));
  expect(await screen.findByText('모의커피 한바다점')).toBeOnTheScreen();
  await press('장소 지우기');
  expect(screen.queryByText('모의커피 한바다점')).toBeNull();
  await press('저장');
  await waitFor(() => expect(updateRecord).toHaveBeenCalledWith('entry-1', expect.objectContaining({ place_id: null })));
  for (const name of ['읽고 싶음', '보유 중']) {
    await userEvent.press(screen.getByRole('radio', { name: '완독' }));
    expect(screen.getByText('읽은 장소')).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('radio', { name }));
    expect(screen.queryByText('읽은 장소')).toBeNull();
  }
});

test('장소를 적은 책만 공개할 수 있고, 처음에는 나만 본다', async () => {
  await renderEntry(makeEntry({ place: makePlace() }));
  expect(await screen.findByRole('radio', { name: '나만 보기' })).toBeChecked();
  await userEvent.press(screen.getByRole('radio', { name: '이 장소에 공개' }));
  expect(confirm).not.toHaveBeenCalled();
  expect(screen.getByText(/별점, 독후감, 읽은 날은 보이지 않아요/)).toBeOnTheScreen();
  await press('저장');
  await waitFor(() => expect(updateRecord).toHaveBeenCalledWith('entry-1', expect.objectContaining({ place_id: 'place-1', shared_place_id: 'place-1' })));
  await press('장소 지우기');
  expect(screen.queryByRole('radio', { name: '이 장소에 공개' })).toBeNull();
});

test('직접 만든 장소는 자리가 드러난다고 알리고, 그만두면 공개하지 않는다', async () => {
  jest.mocked(confirm).mockResolvedValue(false);
  await renderEntry(makeEntry({ place: makePlace({ source: 'user', name: '우리 집' }) }));
  await userEvent.press(await screen.findByRole('radio', { name: '이 장소에 공개' }));
  expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('우리 집') }));
  expect(screen.getByRole('radio', { name: '나만 보기' })).toBeChecked();
  jest.mocked(confirm).mockResolvedValue(true);
  await userEvent.press(screen.getByRole('radio', { name: '이 장소에 공개' }));
  await waitFor(() => expect(screen.getByRole('radio', { name: '이 장소에 공개' })).toBeChecked());
});

test('신고로 가려진 책이면 알려준다', async () => {
  await renderEntry(makeEntry({ place: makePlace(), isShared: true, isHidden: true }));
  expect(await screen.findByText(/신고가 여러 번 들어와/)).toBeOnTheScreen();
});
