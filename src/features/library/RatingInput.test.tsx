import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { RatingInput } from './RatingInput';

const onChange = jest.fn();
beforeEach(() => jest.clearAllMocks());

test('별의 왼쪽은 반 개, 오른쪽은 한 개로 매긴다', async () => {
  await render(<RatingInput value={null} onChange={onChange} />);
  await userEvent.press(screen.getByTestId('rating-3.5', { includeHiddenElements: true }));
  await userEvent.press(screen.getByTestId('rating-5', { includeHiddenElements: true }));
  expect(onChange.mock.calls).toEqual([[3.5], [5]]);
});

test('화면 읽기 프로그램으로도 반 개씩 올리고 내릴 수 있다', async () => {
  await render(<RatingInput value={4.5} onChange={onChange} />);
  const rating = screen.getByLabelText('별점');
  expect(rating).toHaveAccessibilityValue({ text: '5점 만점에 4.5점' });
  await fireEvent(rating, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  await fireEvent(rating, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  expect(onChange.mock.calls).toEqual([[5], [4]]);
});

test('가장 낮은 별점 아래로는 내려가지 않는다', async () => {
  await render(<RatingInput value={0.5} onChange={onChange} />);
  await fireEvent(screen.getByLabelText('별점'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  expect(onChange).toHaveBeenCalledWith(0.5);
});

test('매긴 별점을 지울 수 있다', async () => {
  await render(<RatingInput value={3} onChange={onChange} />);
  await userEvent.press(screen.getByRole('button', { name: '별점 지우기' }));
  expect(onChange).toHaveBeenCalledWith(null);
});
