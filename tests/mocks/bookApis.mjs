// 예스24와 국립중앙도서관 API를 공개 명세대로 흉내 내는 개발용 서버. 책 정보는 모두 지어낸 것이다.
import { createServer } from 'node:http';

const PORT = 8787;

const yes24Book = (itemId, isbn13, title, overrides = {}) => ({
  itemId, isbn13, title, author: '모의 저자', publisher: '모의 출판사', goodsType: '도서', adultYn: 'N',
  publishDate: '20240315', pages: 320, goodsSortNm: '국내도서-소설/시/희곡', width: 128, length: 188, height: 21, cover: `https://image.yes24.com/goods/${itemId}/L`,
  sideCover: `https://image.yes24.com/goods/${itemId}/SIDE/L`, link: `https://www.yes24.com/product/goods/${itemId}`, ...overrides,
});

const YES24_BOOKS = [
  yes24Book(900000001, '9791100000014', '밤의 서재'),
  yes24Book(900000002, '9791100000014', '밤의 서재 (10주년 리커버)', { publishDate: '20260501' }),
  yes24Book(900000003, '9791100000021', '밤의 서재 (큰글자도서)', { pages: 512 }),
  ...Array.from({ length: 25 }, (_, index) => yes24Book(900000100 + index, '', `모의 전집 ${index + 1}권`, { pages: 180 + index * 7 })),
];
const LIBRARY_BOOKS = [
  { TITLE: '도서관에만 있는 책', AUTHOR: '모의 저자', PUBLISHER: '모의 향토출판', EA_ISBN: '9791100000038', PAGE: '212 p.', PUBLISH_PREDATE: '20190402', EBOOK_YN: 'N', KDC: '911.8', EA_ADD_CODE: '03910' },
];

const failure = (status, errorCode) => ({ status, body: { success: false, message: '모의 오류', data: null, errorCode } });
const success = (items, totalCount = items.length) => ({ status: 200, body: { success: true, message: '성공', errorCode: null, data: { items, totalCount } } });

function yes24List(params) {
  const query = params.get('query') ?? '';
  if (query === '점검중') return failure(502, 'UPSTREAM_UNAVAILABLE');
  const matched = YES24_BOOKS.filter(({ title, isbn13, goodsType }) =>
    (title.includes(query) || isbn13 === query) && (params.get('category') === 'ALL' || goodsType === '도서' && params.get('category') === 'BOOK'));
  const start = (Number(params.get('page')) - 1) * Number(params.get('pageSize'));
  const items = matched.slice(start, start + Number(params.get('pageSize')));
  return items.length > 0 ? success(items, matched.length) : failure(404, 'SEARCH_001');
}

function yes24Detail(params) {
  const key = params.get('searchType') === 'ItemId' ? 'itemId' : 'isbn13';
  const found = YES24_BOOKS.find((book) => String(book[key]) === params.get('query'));
  return found ? success([found]) : failure(404, 'GOODS_001');
}

function library(params) {
  const docs = LIBRARY_BOOKS.filter(({ TITLE, EA_ISBN }) =>
    params.has('isbn') ? EA_ISBN.startsWith(params.get('isbn')) : TITLE.includes(params.get('title')));
  return { status: 200, body: { PAGE_NO: '1', TOTAL_COUNT: String(docs.length), docs } };
}

const ROUTES = { '/yes24/v1/goods/itemList': yes24List, '/yes24/v1/goods/itemDetail': yes24Detail, '/seoji/SearchApi.do': library };

createServer((request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  const { status, body } = ROUTES[url.pathname]?.(url.searchParams) ?? failure(404, 'NOT_FOUND');
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
}).listen(PORT, () => process.stdout.write(`모의 책 API: http://localhost:${PORT}\n`));
