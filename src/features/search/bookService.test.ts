import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import { addCustomEditionToLibrary, addToLibrary, fetchBookDetails, lookupEditions, searchBooks } from './bookService';
import { ISBN, makeBook, makeList, recover } from './testBooks';

jest.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: jest.fn() }, from: jest.fn() } }));

const invoke = supabase.functions.invoke as jest.Mock;
const from = supabase.from as jest.Mock;
const respond = (data: unknown) => ({ data: { success: true, data, error: null }, error: null });
const respondError = (code: string) => ({
  data: null, error: new FunctionsHttpError({ json: async () => ({ success: false, data: null, error: { code } }) } as Response),
});

beforeEach(() => jest.resetAllMocks());

test('검색 요청을 보내고 결과를 돌려준다', async () => {
  invoke.mockResolvedValue(respond(makeList([makeBook()], { hasMore: true })));
  expect(await searchBooks({ query: '밤', category: 'BOOK', page: 2 })).toEqual(makeList([makeBook()], { hasMore: true }));
  expect(invoke).toHaveBeenCalledWith('books', { body: { action: 'search', query: '밤', category: 'BOOK', page: 2 } });
});

test.each([
  ['rate_limited', /너무 많이/], ['busy', /몰리고/], ['not_configured', /준비되지/], ['unavailable', /서점에 연결/], ['뜻밖의 값', /문제가 생겼어요/],
])('서버 오류(%s)를 사람이 읽을 말로 바꾼다', async (code, message) => {
  invoke.mockResolvedValue(respondError(code));
  await expect(searchBooks({ query: '밤', category: 'BOOK', page: 1 })).rejects.toThrow(message);
});

test('오프라인과 알 수 없는 응답 형식을 구분한다', async () => {
  invoke.mockResolvedValueOnce({ data: null, error: new FunctionsFetchError({}) });
  await expect(searchBooks({ query: '밤', category: 'BOOK', page: 1 })).rejects.toThrow(/인터넷 연결/);
  invoke.mockResolvedValueOnce(respond({ hello: 1 }));
  await expect(searchBooks({ query: '밤', category: 'BOOK', page: 1 })).rejects.toThrow(/문제가 생겼어요/);
});

test('ISBN 조회 결과에 방금 고른 판본이 없으면 따로 찾아 앞에 둔다', async () => {
  invoke.mockResolvedValueOnce(respond(makeList([makeBook()], { isComplete: false }))).mockResolvedValueOnce(respond(makeList([recover])));
  const editions = await lookupEditions({ isbn13: ISBN, chosen: { source: 'yes24', sourceItemId: '2' } });
  expect(editions).toEqual(makeList([recover, makeBook()], { isComplete: false }));
});

test('바코드로 찾을 때는 ISBN으로 한 번만 조회한다', async () => {
  invoke.mockResolvedValue(respond(makeList([makeBook(), recover])));
  expect((await lookupEditions({ isbn13: ISBN })).items).toHaveLength(2);
  expect(invoke).toHaveBeenCalledTimes(1);
});

test('책 정보를 묶어서 묻고, 못 물어본 책은 없는 책과 구별한다', async () => {
  const refs = [{ isbn13: ISBN }, { source: 'yes24' as const, sourceItemId: '2' }];
  invoke.mockResolvedValueOnce(respond({ books: [makeBook(), null], isComplete: true }));
  expect(await fetchBookDetails(refs)).toEqual([makeBook(), null]);
  expect(invoke).toHaveBeenCalledWith('books', { body: { action: 'details', refs } });
  invoke.mockResolvedValueOnce(respond({ books: [makeBook(), null], isComplete: false }));
  expect(await fetchBookDetails(refs)).toEqual([makeBook(), expect.any(Error)]);
});

describe('서재에 담기', () => {
  const inserted = (result: unknown) => ({ select: () => ({ single: async () => result }) });

  test('판본을 등록한 뒤 상태와 함께 담는다', async () => {
    const insert = jest.fn(() => inserted({ data: { id: 'entry-1' }, error: null }));
    from.mockReturnValue({ insert });
    invoke.mockResolvedValue(respond({ editionId: 'e1' }));
    expect(await addToLibrary(makeBook(), 'reading')).toBe('entry-1');
    expect(invoke).toHaveBeenCalledWith('books', { body: { action: 'register', source: 'yes24', sourceItemId: '1' } });
    expect(insert).toHaveBeenCalledWith({ edition_id: 'e1', status: 'reading', genre: '문학' });
  });

  test('이미 담은 판본이면 알려준다', async () => {
    from.mockReturnValue({ insert: () => inserted({ data: null, error: { code: '23505' } }) });
    invoke.mockResolvedValue(respond({ editionId: 'e1' }));
    await expect(addToLibrary(makeBook(), 'want')).rejects.toThrow(/이미 서재에 담은/);
  });

  function mockCustomEdition(entryError: { code: string } | null) {
    const single = jest.fn().mockResolvedValue({ data: { id: 'mine' }, error: null });
    const insertEdition = jest.fn(() => ({ select: () => ({ single }) }));
    const eq = jest.fn().mockResolvedValue({ error: null });
    from.mockImplementation((table: string) => table === 'book_editions'
      ? { insert: insertEdition, delete: () => ({ eq }) }
      : { insert: () => inserted({ data: { id: 'entry-1' }, error: entryError }) });
    return { insertEdition, eq };
  }

  test('목록에 없는 표지는 내 판본으로 담는다', async () => {
    const { insertEdition } = mockCustomEdition(null);
    await addCustomEditionToLibrary({ isbn13: ISBN, edition_label: ' 교보문고 리커버 ' }, 'finished');
    expect(insertEdition).toHaveBeenCalledWith({ source: 'user', isbn13: ISBN, edition_label: '교보문고 리커버' });
  });

  test('어느 서점에도 없는 책은 제목으로 담는다', async () => {
    const { insertEdition } = mockCustomEdition(null);
    await addCustomEditionToLibrary({ isbn13: ISBN, title: '독립출판 책' }, 'want');
    expect(insertEdition).toHaveBeenCalledWith({ source: 'user', isbn13: ISBN, title: '독립출판 책', author: null, publisher: null });
  });

  test('ISBN이 없는 책은 제목, 저자, 출판사로 담는다', async () => {
    const { insertEdition } = mockCustomEdition(null);
    await addCustomEditionToLibrary({ title: ' 독립출판 책 ', author: '모의 저자', publisher: ' ' }, 'want');
    expect(insertEdition).toHaveBeenCalledWith({ source: 'user', title: '독립출판 책', author: '모의 저자', publisher: null });
    await expect(addCustomEditionToLibrary({ title: ' ' }, 'want')).rejects.toThrow(/제목을 1자 이상/);
  });

  test('판본 이름이 비었거나 너무 길면 저장하지 않는다', async () => {
    await expect(addCustomEditionToLibrary({ isbn13: ISBN, edition_label: '  ' }, 'want')).rejects.toThrow(/이름을 1자 이상/);
    await expect(addCustomEditionToLibrary({ isbn13: ISBN, edition_label: '가'.repeat(101) }, 'want')).rejects.toThrow(/이름을 1자 이상/);
    expect(from).not.toHaveBeenCalled();
  });

  test('담기에 실패하면 만들어 둔 판본을 지워 남기지 않는다', async () => {
    const { eq } = mockCustomEdition({ code: '500' });
    await expect(addCustomEditionToLibrary({ isbn13: ISBN, edition_label: '리커버' }, 'want')).rejects.toThrow(/담지 못했어요/);
    expect(eq).toHaveBeenCalledWith('id', 'mine');
  });
});
