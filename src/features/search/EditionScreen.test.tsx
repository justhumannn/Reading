import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { addCustomEditionToLibrary, addToLibrary, type EditionTarget, lookupEditions } from './bookService';
import { EditionScreen } from './EditionScreen';
import { ISBN, makeBook, makeList, recover } from './testBooks';

jest.mock('./bookService', () => ({ lookupEditions: jest.fn(), addToLibrary: jest.fn(), addCustomEditionToLibrary: jest.fn() }));
const lookup = jest.mocked(lookupEditions);
const add = jest.mocked(addToLibrary);
const addCustom = jest.mocked(addCustomEditionToLibrary);
const props = { onAdded: jest.fn(), onSearchTitle: jest.fn() };

async function renderEditions(target: EditionTarget = { isbn13: ISBN }) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><EditionScreen target={target} {...props} /></QueryClientProvider>);
}
const edition = (name: RegExp) => screen.findByRole('radio', { name });
const addButton = () => screen.getByRole('button', { name: '서재에 담기' });

beforeEach(() => {
  jest.clearAllMocks();
  lookup.mockResolvedValue(makeList([makeBook(), recover]));
  add.mockResolvedValue('entry-1');
  addCustom.mockResolvedValue('entry-1');
});

test('판본이 여럿이면 대신 고르지 않고, 고르기 전에는 담을 수 없다', async () => {
  await renderEditions();
  expect(await edition(/리커버/)).not.toBeChecked();
  expect(await edition(/2024년 3월/)).not.toBeChecked();
  expect(addButton()).toBeDisabled();
});

test('고른 판본과 상태로 담는다', async () => {
  await renderEditions();
  await userEvent.press(await edition(/리커버.*320쪽/));
  await userEvent.press(screen.getByRole('radio', { name: '읽는 중' }));
  await userEvent.press(addButton());
  expect(add).toHaveBeenCalledWith(recover, 'reading');
  expect(props.onAdded).toHaveBeenCalledWith('entry-1');
});

test('판본이 하나뿐이면 미리 골라 둔다', async () => {
  lookup.mockResolvedValue(makeList([makeBook()]));
  await renderEditions();
  expect(await edition(/밤의 서재/)).toBeChecked();
});

test('검색에서 고른 판본을 미리 골라 둔다', async () => {
  await renderEditions({ isbn13: ISBN, chosen: { source: 'yes24', sourceItemId: '2' } });
  expect(await edition(/리커버/)).toBeChecked();
});

test('목록에 없는 표지는 이름을 붙여 담는다', async () => {
  await renderEditions();
  await userEvent.press(await edition(/내 책의 표지가 여기 없어요/));
  await fireEvent.changeText(screen.getByLabelText('판본 이름'), '교보문고 리커버');
  await userEvent.press(addButton());
  expect(addCustom).toHaveBeenCalledWith({ isbn13: ISBN, edition_label: '교보문고 리커버' }, 'finished', '문학');
});

test('ISBN이 없는 책에는 직접 추가를 보여주지 않는다', async () => {
  lookup.mockResolvedValue(makeList([makeBook({ isbn13: null })]));
  await renderEditions({ chosen: { source: 'yes24', sourceItemId: '1' } });
  await edition(/밤의 서재/);
  expect(screen.queryByRole('radio', { name: /여기 없어요/ })).toBeNull();
});

test('담지 못하면 이유를 보여주고 화면에 머문다', async () => {
  add.mockRejectedValue(new Error('이미 서재에 담은 판본이에요.'));
  await renderEditions({ isbn13: ISBN, chosen: { source: 'yes24', sourceItemId: '1' } });
  await edition(/리커버/);
  await userEvent.press(addButton());
  expect(await screen.findByRole('alert')).toHaveTextContent('이미 서재에 담은 판본이에요.');
  expect(props.onAdded).not.toHaveBeenCalled();
});

test('같은 제목의 다른 ISBN 판본도 찾아볼 수 있다', async () => {
  await renderEditions();
  await edition(/리커버/);
  await userEvent.press(screen.getByRole('button', { name: '같은 제목으로 더 찾기' }));
  expect(props.onSearchTitle).toHaveBeenCalledWith('밤의 서재');
});

test('제목이 길면 검색할 수 있는 길이로 줄인다', async () => {
  lookup.mockResolvedValue(makeList([makeBook({ title: '가'.repeat(150) })]));
  await renderEditions();
  await edition(/가가/);
  await userEvent.press(screen.getByRole('button', { name: '같은 제목으로 더 찾기' }));
  expect(props.onSearchTitle).toHaveBeenCalledWith('가'.repeat(100));
});

test('책을 찾지 못하면 제목 검색으로 안내한다', async () => {
  lookup.mockResolvedValue(makeList([]));
  await renderEditions();
  expect(await screen.findByText('이 ISBN의 책을 찾지 못했어요')).toBeOnTheScreen();
  await userEvent.press(screen.getByRole('button', { name: '제목으로 찾기' }));
  expect(props.onSearchTitle).toHaveBeenCalledWith('');
});

test('불러오지 못하면 다시 시도할 수 있다', async () => {
  lookup.mockRejectedValueOnce(new Error('서점에 연결하지 못했어요.'));
  await renderEditions();
  expect(await screen.findByRole('alert')).toHaveTextContent('서점에 연결하지 못했어요.');
  await userEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  expect(await edition(/리커버/)).toBeOnTheScreen();
});

test('일부만 조회했다면 하나뿐이어도 대신 고르지 않고, 빠진 판본이 있을 수 있다고 알린다', async () => {
  lookup.mockResolvedValue(makeList([makeBook()], { isComplete: false }));
  await renderEditions();
  expect(await edition(/밤의 서재/)).not.toBeChecked();
  expect(screen.getByText(/빠진 판본이 있을 수 있어요/)).toBeOnTheScreen();
  lookup.mockResolvedValue(makeList([makeBook(), recover]));
  await userEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  expect(await edition(/리커버/)).not.toBeChecked();
});

test('어느 서점에도 없는 책은 제목을 적어 담는다', async () => {
  lookup.mockResolvedValue(makeList([]));
  await renderEditions();
  await fireEvent.changeText(await screen.findByLabelText('책 제목'), '독립출판 책');
  await userEvent.press(addButton());
  expect(addCustom).toHaveBeenCalledWith({ isbn13: ISBN, title: '독립출판 책' }, 'finished');
  expect(props.onAdded).toHaveBeenCalled();
});

test('담는 중에 화면을 떠나면 서재로 끌고 가지 않는다', async () => {
  let finish = (_id: string) => {};
  add.mockReturnValue(new Promise<string>((resolve) => { finish = resolve; }));
  await renderEditions({ isbn13: ISBN, chosen: { source: 'yes24', sourceItemId: '1' } });
  await edition(/리커버/);
  await userEvent.press(addButton());
  expect(screen.getByRole('button', { name: '같은 제목으로 더 찾기' })).toBeDisabled();
  await screen.unmount();
  await act(async () => finish('entry-1'));
  expect(props.onAdded).not.toHaveBeenCalled();
});

test('제목으로 더 찾을 때 끝의 판본 이름을 뺀다', async () => {
  lookup.mockResolvedValue(makeList([recover]));
  await renderEditions();
  await edition(/리커버/);
  await userEvent.press(screen.getByRole('button', { name: '같은 제목으로 더 찾기' }));
  expect(props.onSearchTitle).toHaveBeenCalledWith('밤의 서재');
});
