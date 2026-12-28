import { openNewEntry } from './openNewEntry';

test('서재로 돌아간 다음 새 기록을 연다', () => {
  const calls: unknown[] = [];
  openNewEntry({ dismissTo: (href) => { calls.push(['dismissTo', href]); }, push: (href) => { calls.push(['push', href]); } }, 'entry-1');
  expect(calls).toEqual([['dismissTo', '/library'], ['push', { pathname: '/entry/[id]', params: { id: 'entry-1' } }]]);
});
