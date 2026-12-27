import { parseEditionTarget, toEditionParams } from './routeParams';
import { ISBN, makeBook } from './testBooks';

test('고른 책을 주소로 옮겼다가 그대로 되살린다', () => {
  expect(parseEditionTarget(toEditionParams(makeBook()))).toEqual({ isbn13: ISBN, chosen: { source: 'yes24', sourceItemId: '1' } });
  expect(parseEditionTarget(toEditionParams(makeBook({ isbn13: null })))).toEqual({ chosen: { source: 'yes24', sourceItemId: '1' } });
  expect(parseEditionTarget({ isbn13: ISBN })).toEqual({ isbn13: ISBN });
});

test.each([[{}], [{ isbn13: '123' }], [{ source: 'user', sourceItemId: '1' }], [{ isbn13: [ISBN, ISBN] }]])('잘못된 주소 %j는 거른다', (params) => {
  expect(parseEditionTarget(params)).toBeNull();
});
