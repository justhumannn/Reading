import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { searchBooks } from './bookService';
import { SearchScreen } from './SearchScreen';
import { ISBN, makeBook, makeList } from './testBooks';

jest.mock('./bookService', () => ({ searchBooks: jest.fn() }));
const search = jest.mocked(searchBooks);
const props = { onSelectBook: jest.fn(), onSelectIsbn: jest.fn(), onScan: jest.fn(), onRegister: jest.fn() };

async function renderSearch(initialQuery?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><SearchScreen {...props} initialQuery={initialQuery} /></QueryClientProvider>);
}
async function submit(text: string) {
  const input = screen.getByLabelText('제목, 저자 또는 ISBN');
  await fireEvent.changeText(input, text);
  await fireEvent(input, 'submitEditing');
}

beforeEach(() => { jest.clearAllMocks(); search.mockResolvedValue(makeList([makeBook()])); });

test('제목으로 찾고, 고른 책을 넘긴다', async () => {
  await renderSearch();
  await submit(' 밤의 서재 ');
  await userEvent.press(await screen.findByRole('button', { name: /밤의 서재, 모의 저자/ }));
  expect(search).toHaveBeenCalledWith({ query: '밤의 서재', category: 'BOOK', page: 1 });
  expect(props.onSelectBook).toHaveBeenCalledWith(makeBook());
});

test('출처인 예스24와 상품 링크를 표기한다', async () => {
  await renderSearch('밤의 서재');
  expect(await screen.findByRole('link', { name: '책 정보 제공: 예스24' })).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: '밤의 서재, 예스24에서 보기' })).toBeOnTheScreen();
});

test('ISBN을 입력하면 검색하지 않고 바로 판본 화면으로 간다', async () => {
  await renderSearch();
  await submit('979-11-00000-01-4');
  expect(props.onSelectIsbn).toHaveBeenCalledWith(ISBN);
  expect(search).not.toHaveBeenCalled();
});

test('찾는 책이 없으면 검색어를 제목으로 직접 등록할 수 있다', async () => {
  search.mockResolvedValue(makeList([]));
  await renderSearch('독립출판 책');
  await userEvent.press(await screen.findByRole('button', { name: /직접 등록하기/ }));
  expect(props.onRegister).toHaveBeenCalledWith('독립출판 책');
});

test('빈 검색어는 보내지 않는다', async () => {
  await renderSearch();
  await submit('   ');
  expect(search).not.toHaveBeenCalled();
});

test('종류를 바꾸면 다시 찾는다', async () => {
  await renderSearch('밤');
  await screen.findByText('밤의 서재');
  await userEvent.press(screen.getByRole('radio', { name: '외국도서' }));
  expect(search).toHaveBeenLastCalledWith({ query: '밤', category: 'FOREIGN', page: 1 });
});

test('끝까지 내리면 다음 쪽을 이어 붙인다', async () => {
  search.mockResolvedValueOnce(makeList([makeBook()], { hasMore: true }))
    .mockResolvedValueOnce(makeList([makeBook(), makeBook({ sourceItemId: '9', title: '둘째 쪽 책' })]));
  await renderSearch('밤');
  await screen.findByText('밤의 서재');
  await fireEvent(screen.getByTestId('search-results'), 'endReached');
  expect(await screen.findByText('둘째 쪽 책')).toBeOnTheScreen();
  expect(screen.getAllByText('밤의 서재')).toHaveLength(1);
});

test('결과가 없으면 다음에 할 일을 알려준다', async () => {
  search.mockResolvedValue(makeList([]));
  await renderSearch('없는책');
  expect(await screen.findByText(/‘없는책’에 맞는 책이 없어요/)).toBeOnTheScreen();
});

test('실패하면 이유를 보여주고 다시 시도할 수 있다', async () => {
  search.mockRejectedValueOnce(new Error('서점에 연결하지 못했어요.'));
  await renderSearch('밤');
  expect(await screen.findByRole('alert')).toHaveTextContent('서점에 연결하지 못했어요.');
  await userEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
});

test('바코드 화면을 열 수 있다', async () => {
  await renderSearch();
  await userEvent.press(screen.getByRole('button', { name: '바코드로 찾기' }));
  expect(props.onScan).toHaveBeenCalled();
});

test('일부만 조회했다면 책이 없다고 단정하지 않는다', async () => {
  search.mockResolvedValueOnce(makeList([], { isComplete: false }));
  await renderSearch('밤');
  expect(await screen.findByText(/모두 찾아보지 못했어요/)).toBeOnTheScreen();
  await userEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('밤의 서재')).toBeOnTheScreen();
});
