import { makeBook } from '@/features/search/testBooks';

import { toDetailRef, toDisplayBook } from './displayBook';
import { customEdition, makeEntry } from './testEntries';

test('서점 판본은 상품 번호로, 이름만 붙인 판본은 ISBN으로 정보를 찾는다', () => {
  expect(toDetailRef(makeEntry().edition)).toEqual({ source: 'yes24', sourceItemId: '1' });
  expect(toDetailRef(customEdition({ title: null, isbn13: '9791100000014', label: '교보문고 리커버' }))).toEqual({ isbn13: '9791100000014' });
  expect(toDetailRef(customEdition())).toBeNull();
});

test('서점 판본은 서점 정보를 그대로 보여준다', () => {
  expect(toDisplayBook(makeEntry(), makeBook(), false, undefined)).toMatchObject({ title: '밤의 서재', coverUrl: makeBook().coverUrl, productUrl: makeBook().productUrl });
});

test('내가 찍은 표지가 서점 표지보다 먼저다', () => {
  expect(toDisplayBook(makeEntry(), makeBook(), false, 'https://photo').coverUrl).toBe('https://photo');
});

test('다른 리커버에는 서점 표지를 보여주지 않는다', () => {
  const entry = makeEntry({ edition: customEdition({ title: null, author: null, isbn13: '9791100000014', label: '교보문고 리커버' }) });
  expect(toDisplayBook(entry, makeBook(), false, undefined)).toMatchObject({ title: '밤의 서재 (교보문고 리커버)', author: '모의 저자', coverUrl: null });
});

test('정보를 못 찾으면 가진 것으로 알아볼 수 있게 한다', () => {
  expect(toDisplayBook(makeEntry(), null, false, undefined).title).toBe('ISBN 9791100000014');
  expect(toDisplayBook(makeEntry({ edition: { ...makeEntry().edition, isbn13: null } }), null, false, undefined).title).toBe('책 정보를 불러오지 못했어요');
  expect(toDisplayBook(makeEntry({ edition: customEdition() }), null, false, undefined)).toMatchObject({ title: '독립출판 책', author: '모의 저자', productUrl: null });
});

test('아직 불러오는 중이면 못 찾은 것처럼 보이지 않게 한다', () => {
  expect(toDisplayBook(makeEntry(), undefined, true, undefined).title).toBe('책 정보를 불러오는 중');
});
