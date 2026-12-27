import { render, screen } from '@testing-library/react-native';

import { bookClasses } from '@/theme';

import { BookPile } from './BookPile';

const hidden = { includeHiddenElements: true };

test('책등의 색과 라벨이 같은 갈래를 가리킨다', async () => {
  await render(<BookPile />);
  const literature = screen.getByTestId('book-spine-문학', hidden);
  expect(literature).toHaveStyle({ backgroundColor: bookClasses.문학.color });
  expect(literature).toHaveTextContent('800문학');
});

test('빈 더미에는 책 대신 놓일 자리만 있다', async () => {
  await render(<BookPile isEmpty />);
  expect(screen.queryAllByTestId(/^book-spine/, hidden)).toHaveLength(0);
  expect(screen.getByText('첫 책이 놓일 자리', hidden)).toBeOnTheScreen();
});

test('장식이므로 화면 읽기 프로그램에는 드러나지 않는다', async () => {
  await render(<BookPile />);
  expect(screen.queryByText('문학')).toBeNull();
});
