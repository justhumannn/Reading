import { Alert } from 'react-native';

import { confirm } from './confirm';

test.each([['취소', false], ['지우기', true]])('%s를 누르면 %s를 돌려준다', async (label, expected) => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const answer = confirm({ title: '지울까요?', message: '되돌릴 수 없어요.', confirmLabel: '지우기' });
  alert.mock.lastCall?.[2]?.find(({ text }) => text === label)?.onPress?.();
  expect(await answer).toBe(expected);
});

test('되돌릴 수 있는 일이면 붉은 단추로 겁주지 않는다', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  void confirm({ title: '동의할까요?', message: '', confirmLabel: '동의하기', isDestructive: false });
  expect(alert.mock.lastCall?.[2]?.[1]?.style).toBe('default');
});
