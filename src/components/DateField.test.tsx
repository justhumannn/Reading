import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';

import { DateField } from './DateField';

const onChange = jest.fn();

function Field({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return <DateField label="시작한 날" value={value} onChange={(next) => { onChange(next); setValue(next); }} />;
}

const openCalendar = async (initial = '') => {
  await render(<Field initial={initial} />);
  await userEvent.press(screen.getByRole('button', { name: '시작한 날, 달력에서 고르기' }));
};
const press = (name: string) => userEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  onChange.mockReset();
  jest.useFakeTimers({ now: new Date(2026, 11, 29, 12) });
});
afterEach(() => jest.useRealTimers());

test('숫자만 적어도 날짜 모양으로 바꿔 알린다', async () => {
  await render(<Field initial="" />);
  await fireEvent.changeText(screen.getByLabelText('시작한 날'), '20261205');
  expect(onChange).toHaveBeenCalledWith('2026-12-05');
  expect(screen.queryByText('2026년')).toBeNull();
});

test('달력에서 날을 누르면 칸에 적고 달력을 닫는다', async () => {
  await openCalendar();
  await press('2026년 12월 5일');
  expect(onChange).toHaveBeenCalledWith('2026-12-05');
  expect(screen.getByLabelText('시작한 날')).toHaveDisplayValue('2026-12-05');
  expect(screen.queryByText('2026년')).toBeNull();
});

test('적어 둔 날짜의 달을 펼치고, 그 날을 표시한다', async () => {
  await openCalendar('2024-02-29');
  expect(screen.getByRole('button', { name: '2024년 2월 29일' })).toBeSelected();
  expect(screen.getByRole('button', { name: '2024년 2월 28일' })).not.toBeSelected();
});

test('적다 만 날짜면 이번 달을 펼친다', async () => {
  await openCalendar('2024-0');
  expect(screen.getByRole('button', { name: '2026년 12월 29일, 오늘' })).toBeOnTheScreen();
});

test('달과 해를 따로 넘긴다', async () => {
  await openCalendar('2026-01-10');
  await press('이전 달');
  expect(screen.getByRole('button', { name: '2025년 12월 1일' })).toBeOnTheScreen();
  await press('이전 해');
  await press('다음 달');
  expect(screen.getByRole('button', { name: '2025년 1월 1일' })).toBeOnTheScreen();
});

test('아직 오지 않은 날은 고를 수 없다', async () => {
  await openCalendar();
  expect(screen.getByRole('button', { name: '2026년 12월 30일' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '다음 달' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '다음 해' })).toBeDisabled();
});

test('다음 해로 넘겨도 이번 달보다 뒤로 가지 않는다', async () => {
  jest.setSystemTime(new Date(2026, 4, 10, 12));
  await openCalendar('2025-08-01');
  await press('다음 해');
  expect(screen.getByRole('button', { name: '2026년 5월 10일, 오늘' })).toBeOnTheScreen();
});

test('오늘을 바로 고르거나 적은 날짜를 지울 수 있다', async () => {
  await openCalendar();
  expect(screen.queryByRole('button', { name: '지우기' })).toBeNull();
  await press('오늘');
  expect(onChange).toHaveBeenLastCalledWith('2026-12-29');
  await press('시작한 날, 달력에서 고르기');
  await press('지우기');
  expect(onChange).toHaveBeenLastCalledWith('');
});

test('바깥을 누르면 바꾸지 않고 닫는다', async () => {
  await openCalendar('2026-12-05');
  await press('시작한 날 달력 닫기');
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.queryByText('2026년')).toBeNull();
});
