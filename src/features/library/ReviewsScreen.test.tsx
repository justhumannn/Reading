import { screen, userEvent } from '@testing-library/react-native';

import { fetchBookDetails } from '@/features/search/bookService';
import { makeBook } from '@/features/search/testBooks';
import { renderWithQuery } from '@/lib/testQueryClient';

import { fetchEntries } from './libraryService';
import { ReviewsScreen } from './ReviewsScreen';
import { makeEntry } from './testEntries';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/search/bookService', () => ({ fetchBookDetails: jest.fn() }));
jest.mock('./libraryService', () => ({ fetchEntries: jest.fn() }));
jest.mock('./photoService', () => ({ ...jest.requireActual('./photoService'), fetchPhotoUrls: jest.fn() }));

const onOpenEntry = jest.fn();
const open = () => renderWithQuery(<ReviewsScreen onOpenEntry={onOpenEntry} />);

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(fetchBookDetails).mockResolvedValue([makeBook()]);
});

test('독후감을 쓴 책만 모아 보여주고, 누르면 그 기록을 연다', async () => {
  jest.mocked(fetchEntries).mockResolvedValue({ entries: [makeEntry({ status: 'finished', review: '밤에 읽기 좋았다.' })], hasMore: false, total: 5 });
  await open();
  expect(await screen.findByText('밤에 읽기 좋았다.')).toBeOnTheScreen();
  expect(fetchEntries).toHaveBeenCalledWith(0, expect.objectContaining({ status: null, hasReview: true }));
  expect(screen.getByText('독후감 5편')).toBeOnTheScreen();
  await userEvent.press(await screen.findByRole('button', { name: /^밤의 서재.*완독, 독후감: 밤에 읽기 좋았다\.$/ }));
  expect(onOpenEntry).toHaveBeenCalledWith('entry-1');
  expect(screen.getByRole('link', { name: '밤의 서재, 예스24에서 보기' })).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: '책 정보 제공: 예스24' })).toBeOnTheScreen();
});

test('긴 독후감은 앞부분만 읽어 준다', async () => {
  jest.mocked(fetchEntries).mockResolvedValue({ entries: [makeEntry({ review: '가'.repeat(5000) })], hasMore: false, total: 1 });
  await open();
  expect(await screen.findByRole('button', { name: /독후감: 가{100}…$/ })).toBeOnTheScreen();
});

test('쓴 독후감이 없으면 어디서 쓰는지 알려준다', async () => {
  jest.mocked(fetchEntries).mockResolvedValue({ entries: [], hasMore: false, total: 0 });
  await open();
  expect(await screen.findByText('아직 쓴 독후감이 없어요')).toBeOnTheScreen();
  expect(screen.queryByText(/^독후감 0편/)).toBeNull();
});

test('불러오지 못하면 다시 시도할 수 있다', async () => {
  jest.mocked(fetchEntries).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ entries: [], hasMore: false, total: 0 });
  await open();
  await userEvent.press(await screen.findByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('아직 쓴 독후감이 없어요')).toBeOnTheScreen();
});
