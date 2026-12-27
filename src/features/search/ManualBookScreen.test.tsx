import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { addCustomEditionToLibrary } from './bookService';
import { ManualBookScreen } from './ManualBookScreen';

jest.mock('./bookService', () => ({ addCustomEditionToLibrary: jest.fn() }));
const onAdded = jest.fn();

test('ISBN이 없는 책도 제목만 있으면 담을 수 있다', async () => {
  jest.mocked(addCustomEditionToLibrary).mockResolvedValue('entry-9');
  await render(<QueryClientProvider client={new QueryClient()}><ManualBookScreen initialTitle="독립출판" onAdded={onAdded} /></QueryClientProvider>);
  await fireEvent.changeText(screen.getByLabelText('제목'), '');
  expect(screen.getByRole('button', { name: '서재에 담기' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('제목'), '독립출판 책');
  await fireEvent.changeText(screen.getByLabelText('저자'), '모의 저자');
  await userEvent.press(screen.getByRole('button', { name: '서재에 담기' }));
  await waitFor(() => expect(onAdded).toHaveBeenCalledWith('entry-9'));
  expect(addCustomEditionToLibrary).toHaveBeenCalledWith({ title: '독립출판 책', author: '모의 저자', publisher: null }, 'finished');
});
