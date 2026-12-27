import { focusManager } from '@tanstack/react-query';
import { AppState } from 'react-native';

import { watchAppFocus } from './watchAppFocus';

test('앱을 떠났다 돌아온 것을 데이터 캐시에 알린다', () => {
  const remove = jest.fn();
  const listen = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove } as never);
  const stop = watchAppFocus();
  const notify = listen.mock.lastCall?.[1];
  notify?.('background');
  expect(focusManager.isFocused()).toBe(false);
  notify?.('active');
  expect(focusManager.isFocused()).toBe(true);
  stop();
  expect(remove).toHaveBeenCalled();
});
