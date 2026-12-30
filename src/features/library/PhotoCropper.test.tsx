import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { PhotoCropper } from './PhotoCropper';

const props = { title: '표지에 맞춰 주세요', hint: '책만 남겨 주세요.', photo: { uri: 'file:///photo.jpg', width: 1000, height: 2000 }, isSaving: false, error: null, onConfirm: jest.fn(), onCancel: jest.fn() };
beforeEach(() => jest.clearAllMocks());

const confirmedArea = async () => {
  await userEvent.press(screen.getByRole('button', { name: '이대로 쓰기' }));
  return props.onConfirm.mock.calls[0][0];
};

test('가장자리를 끌어 남길 부분을 고른다', async () => {
  await render(<PhotoCropper {...props} />);
  const left = screen.getByLabelText('왼쪽 가장자리');
  await fireEvent(left, 'responderGrant', { nativeEvent: { pageX: 10, pageY: 0 } });
  await fireEvent(left, 'responderMove', { nativeEvent: { pageX: 60, pageY: 0 } });
  const area = await confirmedArea();
  expect(area.left).toBeGreaterThan(0.05);
  expect(area).toMatchObject({ top: 0, right: 1, bottom: 1 });
});

test('끌지 못해도 단계별로 옮길 수 있다', async () => {
  await render(<PhotoCropper {...props} />);
  await fireEvent(screen.getByLabelText('오른쪽 가장자리'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  await fireEvent(screen.getByLabelText('위쪽 가장자리'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  const area = await confirmedArea();
  expect(area.right).toBeCloseTo(0.98);
  expect(area.top).toBeCloseTo(0.02);
});

test('저장하는 동안에는 취소할 수 없고, 실패하면 알려준다', async () => {
  await render(<PhotoCropper {...props} isSaving />);
  await userEvent.press(screen.getByRole('button', { name: '취소' }));
  expect(props.onCancel).not.toHaveBeenCalled();
  await screen.rerender(<PhotoCropper {...props} error={new Error('사진을 저장하지 못했어요.')} />);
  expect(screen.getByRole('alert')).toHaveTextContent('사진을 저장하지 못했어요.');
});
