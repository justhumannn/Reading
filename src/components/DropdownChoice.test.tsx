import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { DropdownChoice } from './DropdownChoice';

const onChange = jest.fn();
const open = async () => {
  await render(<DropdownChoice label="보기 방식" options={[['tower', '책 탑'], ['shelf', '책장']]} value="tower" onChange={onChange} />);
  await userEvent.press(screen.getByRole('button', { name: '보기 방식, 책 탑' }));
};

beforeEach(() => onChange.mockReset());

test('누르기 전에는 고른 것만 보이고, 누르면 목록이 내려온다', async () => {
  await render(<DropdownChoice label="보기 방식" options={[['tower', '책 탑'], ['shelf', '책장']]} value="tower" onChange={onChange} />);
  expect(screen.queryByRole('radio')).toBeNull();
  await userEvent.press(screen.getByRole('button', { name: '보기 방식, 책 탑' }));
  expect(screen.getByRole('radio', { name: '책 탑' })).toBeChecked();
  expect(screen.getByRole('radio', { name: '책장' })).not.toBeChecked();
});

test('하나를 고르면 알리고 목록을 닫는다', async () => {
  await open();
  await userEvent.press(screen.getByRole('radio', { name: '책장' }));
  expect(onChange).toHaveBeenCalledWith('shelf');
  expect(screen.queryByRole('radio')).toBeNull();
});

test('바깥을 누르면 바꾸지 않고 닫는다', async () => {
  await open();
  await userEvent.press(screen.getByRole('button', { name: '보기 방식 닫기' }));
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.queryByRole('radio')).toBeNull();
});

test('목록이 넓어도 화면 왼쪽 끝을 넘지 않는다', async () => {
  await open();
  const { width } = Dimensions.get('window');
  await fireEvent(screen.getByLabelText('보기 방식'), 'layout', { nativeEvent: { layout: { width: width + 100 } } });
  expect(screen.getByLabelText('보기 방식')).toHaveStyle({ left: 8 });
});
