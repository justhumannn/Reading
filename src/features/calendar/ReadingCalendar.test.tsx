import { screen, userEvent, waitFor } from '@testing-library/react-native';

import { customEdition, makeEntry } from '@/features/library/testEntries';
import { fetchBookDetails } from '@/features/search/bookService';
import { makeBook } from '@/features/search/testBooks';
import { renderWithQuery } from '@/lib/testQueryClient';

import { ReadingCalendar } from './ReadingCalendar';
import { fetchReadingDays } from './readingDays';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/search/bookService', () => ({ fetchBookDetails: jest.fn() }));
jest.mock('./readingDays', () => ({ fetchReadingDays: jest.fn() }));

const fetchDays = jest.mocked(fetchReadingDays);
const onOpenEntry = jest.fn();
const open = () => renderWithQuery(<ReadingCalendar onOpenEntry={onOpenEntry} />);
const press = async (name: string | RegExp) => userEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => {
  jest.resetAllMocks();
  jest.useFakeTimers({ now: new Date(2026, 11, 30, 12) });
  jest.mocked(fetchBookDetails).mockResolvedValue([makeBook({ title: '밤의 서재' })]);
  fetchDays.mockResolvedValue([]);
});
afterEach(() => jest.useRealTimers());

test('읽은 날에 그 책의 표지를 띄우고, 누르면 기록을 연다', async () => {
  fetchDays.mockResolvedValue([{ readOn: '2026-12-29', entry: makeEntry() }]);
  await open();
  await press('2026년 12월 29일, 밤의 서재');
  expect(fetchDays).toHaveBeenCalledWith('2026-12');
  expect(screen.getAllByTestId('cover')).toHaveLength(1);
  expect(onOpenEntry).toHaveBeenCalledWith('entry-1');
  expect(screen.queryByRole('button', { name: /12월 28일/ })).toBeNull();
});

test('같은 책을 여러 날 읽으면 날마다 표지를 띄운다', async () => {
  const entry = makeEntry();
  fetchDays.mockResolvedValue([{ readOn: '2026-12-29', entry }, { readOn: '2026-12-30', entry }]);
  await open();
  expect(await screen.findByRole('button', { name: '2026년 12월 30일, 오늘, 밤의 서재' })).toBeOnTheScreen();
  expect(screen.getAllByTestId('cover')).toHaveLength(2);
  expect(fetchBookDetails).toHaveBeenCalledTimes(1);
});

test('표지가 없는 책을 읽은 날에도 자리를 그린다', async () => {
  fetchDays.mockResolvedValue([{ readOn: '2026-12-29', entry: makeEntry({ edition: customEdition() }) }]);
  await open();
  expect(await screen.findByRole('button', { name: '2026년 12월 29일, 독립출판 책' })).toBeOnTheScreen();
  expect(screen.getByText('표지 없음')).toBeOnTheScreen();
});

test('읽은 날이 없으면 설명 없이 빈 달력만 보여준다', async () => {
  await open();
  await waitFor(() => expect(screen.queryByLabelText('읽은 날을 불러오는 중')).toBeNull());
  expect(screen.getByLabelText('2026년 12월 30일, 오늘')).toBeOnTheScreen();
  expect(screen.queryByText(/읽은/)).toBeNull();
});

test('지난달로 넘겨 그 달을 불러오고, 다음 달로는 가지 못한다', async () => {
  await open();
  expect(screen.getByRole('button', { name: '다음 달' })).toBeDisabled();
  await press('이전 달');
  expect(fetchDays).toHaveBeenLastCalledWith('2026-11');
  expect(screen.getByLabelText('2026년 11월 30일')).toBeOnTheScreen();
});

test('읽은 날을 불러오지 못하면 다시 시도할 수 있다', async () => {
  fetchDays.mockRejectedValueOnce(new Error('offline'));
  await open();
  expect(await screen.findByRole('alert')).toHaveTextContent('읽은 날을 불러오지 못했어요.');
  fetchDays.mockResolvedValue([{ readOn: '2026-12-29', entry: makeEntry() }]);
  await press('다시 시도');
  expect(await screen.findByRole('button', { name: '2026년 12월 29일, 밤의 서재' })).toBeOnTheScreen();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('책 정보를 불러오지 못하면 책 정보만 다시 불러온다', async () => {
  jest.mocked(fetchBookDetails).mockRejectedValueOnce(new Error('offline'));
  fetchDays.mockResolvedValue([{ readOn: '2026-12-29', entry: makeEntry() }]);
  await open();
  await press('책 정보 다시 불러오기');
  expect(await screen.findByRole('button', { name: '2026년 12월 29일, 밤의 서재' })).toBeOnTheScreen();
  expect(fetchDays).toHaveBeenCalledTimes(1);
});
