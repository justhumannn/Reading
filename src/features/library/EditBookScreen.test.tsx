import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { EditBookScreen } from './EditBookScreen';
import { fetchEntry, updateCustomBook } from './libraryService';
import { customEdition, makeEntry } from './testEntries';

jest.mock('@/lib/useLeaveGuard', () => ({ useLeaveGuard: () => (navigate: () => void) => navigate() }));
jest.mock('./libraryService', () => ({ fetchEntry: jest.fn(), updateCustomBook: jest.fn() }));
const onDone = jest.fn();

async function renderEdit(entry = makeEntry({ edition: customEdition() })) {
  jest.mocked(fetchEntry).mockResolvedValue(entry);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  await render(<QueryClientProvider client={client}><EditBookScreen entryId="entry-1" onDone={onDone} /></QueryClientProvider>);
}
beforeEach(() => jest.resetAllMocks());

test('직접 등록한 책의 제목, 저자, 출판사를 고친다', async () => {
  await renderEdit();
  await fireEvent.changeText(await screen.findByLabelText('제목'), ' 고친 제목 ');
  await fireEvent.changeText(screen.getByLabelText('저자'), '');
  await userEvent.press(screen.getByRole('button', { name: '저장' }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(updateCustomBook).toHaveBeenCalledWith('edition-2', { title: '고친 제목', author: null, publisher: null });
});

test('제목을 비우면 저장할 수 없고, 실패하면 알려준다', async () => {
  jest.mocked(updateCustomBook).mockRejectedValue(new Error('저장하지 못했어요.'));
  await renderEdit();
  await fireEvent.changeText(await screen.findByLabelText('제목'), '  ');
  expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('제목'), '새 제목');
  await userEvent.press(screen.getByRole('button', { name: '저장' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('저장하지 못했어요.');
});

test('서점에서 고른 책은 고칠 수 없다', async () => {
  await renderEdit(makeEntry());
  expect(await screen.findByText(/직접 등록한 책만/)).toBeOnTheScreen();
});
