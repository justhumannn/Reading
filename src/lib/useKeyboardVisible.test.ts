import { act, renderHook } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { useKeyboardVisible } from './useKeyboardVisible';

test('자판이 열리고 닫히는 것을 따라가고, 화면을 떠나면 그만 듣는다', async () => {
  const listeners: Record<string, () => void> = {};
  const remove = jest.fn();
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: () => void) => {
    listeners[event] = listener;
    return { remove };
  }) as never);
  const { result, unmount } = await renderHook(() => useKeyboardVisible());
  expect(result.current).toBe(false);
  await act(async () => listeners.keyboardDidShow!());
  expect(result.current).toBe(true);
  await act(async () => listeners.keyboardDidHide!());
  expect(result.current).toBe(false);
  await unmount();
  expect(remove).toHaveBeenCalledTimes(2);
});
