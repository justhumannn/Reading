import { createNationalLibrarySource } from './nationalLibrary.ts';
import { ISBN } from './testFixtures.ts';

const fetchMock = jest.fn<Promise<Response>, [URL, RequestInit]>();
const library = createNationalLibrarySource({ apiKey: 'nl_test', baseUrl: 'https://www.nl.go.kr/seoji', fetch: fetchMock as unknown as typeof fetch });

const doc = (overrides: Record<string, unknown> = {}) => ({
  TITLE: '클린 코드', AUTHOR: '로버트 C. 마틴 지음', PUBLISHER: '인사이트', EA_ISBN: ISBN, PAGE: 'xxxii, 584 p.',
  PUBLISH_PREDATE: '20131224', EBOOK_YN: 'N', KDC: '005.1', EA_ADD_CODE: '93000', TITLE_URL: 'http://www.nl.go.kr/cover.jpg', ...overrides,
});
const respond = (docs: unknown[]) => fetchMock.mockImplementation(async () => Response.json({ TOTAL_COUNT: String(docs.length), docs }));

beforeEach(() => fetchMock.mockReset());

test('제목으로 찾고 ISBN을 식별자로 쓴다', async () => {
  respond([doc(), doc({ EA_ISBN: '' })]);
  expect(await library.searchTitle('클린 코드', false)).toEqual([{
    source: 'nl', sourceItemId: ISBN, isbn13: ISBN, title: '클린 코드', author: '로버트 C. 마틴 지음', publisher: '인사이트',
    publishedOn: '2013-12-24', pages: 584, format: '종이책', bookClass: '총류', lengthMm: null, thicknessMm: null, coverUrl: null, spineUrl: null, productUrl: null,
  }]);
  expect(Object.fromEntries(fetchMock.mock.calls[0]![0].searchParams)).toMatchObject({ title: '클린 코드', ebook_yn: 'N', result_style: 'json' });
});

test('ISBN은 앞부분만 같은 책을 빼고 찾는다', async () => {
  respond([doc({ EA_ISBN: '9780439420891' }), doc({ PAGE: '', PUBLISH_PREDATE: '', EBOOK_YN: 'Y' })]);
  expect(await library.findByIsbn(ISBN)).toMatchObject({ isbn13: ISBN, pages: null, publishedOn: null, format: '전자책' });
  respond([]);
  expect(await library.findByIsbn(ISBN)).toBeNull();
});

test('200으로 온 오류 응답도 오류로 다룬다', async () => {
  fetchMock.mockImplementation(async () => Response.json({ RESULT: 'ERROR', ERR_CODE: '011', ERR_MESSAGE: 'INVALID KEY' }));
  await expect(library.findByIsbn(ISBN)).rejects.toMatchObject({ code: 'unavailable' });
});
