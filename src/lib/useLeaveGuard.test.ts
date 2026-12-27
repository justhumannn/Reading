import { renderHook } from '@testing-library/react-native';
import { usePreventRemove } from 'expo-router';

import { confirm } from './confirm';
import { useLeaveGuard } from './useLeaveGuard';

jest.mock('expo-router', () => ({ usePreventRemove: jest.fn() }));
jest.mock('./confirm', () => ({ confirm: jest.fn() }));
const prevent = jest.mocked(usePreventRemove);
const disablePrevention = jest.fn();
const repeat = jest.fn();
const tryToLeave = () => prevent.mock.lastCall?.[1]?.({ data: { action: { type: 'GO_BACK' } }, repeat });

beforeEach(() => { jest.clearAllMocks(); prevent.mockReturnValue(disablePrevention); });

test('나가겠다고 할 때만 화면을 떠난다', async () => {
  await renderHook(() => useLeaveGuard(true));
  expect(prevent.mock.lastCall?.[0]).toBe(true);
  jest.mocked(confirm).mockResolvedValueOnce(false);
  await tryToLeave();
  expect(repeat).not.toHaveBeenCalled();
  jest.mocked(confirm).mockResolvedValueOnce(true);
  await tryToLeave();
  expect(repeat).toHaveBeenCalled();
});

test('저장한 뒤에는 묻지 않고 이동한다', async () => {
  const { result } = await renderHook(() => useLeaveGuard(true));
  const navigate = jest.fn();
  result.current(navigate);
  expect(disablePrevention).toHaveBeenCalled();
  expect(navigate).toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
});
