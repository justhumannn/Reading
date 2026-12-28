import { toLibrary, toShop } from './toPlace.ts';

const shopRow = {
  상가업소번호: 'MA0101', 상호명: '모의커피', 지점명: '강남점', 상권업종소분류명: '카페', 지번주소: '서울특별시 강남구 역삼동 1', 도로명주소: '서울특별시 강남구 모의로 1', 경도: '127.0276', 위도: '37.4979',
};
const libraryRow = { 도서관명: '모의도서관', 시도명: '경기도', 시군구명: '과천시', 도서관유형: '공공도서관', 소재지도로명주소: '경기도 과천시 모의로 2', 위도: '37.43', 경도: '126.99' };

test('상가 한 줄을 장소로 바꾼다', () => {
  expect(toShop(shopRow)).toEqual({ key: 'MA0101', name: '모의커피 강남점', category: '카페', address: '서울특별시 강남구 모의로 1', lat: 37.4979, lng: 127.0276 });
});

test.each([
  ['지점명이 이미 상호에 있으면 되풀이하지 않는다', { 상호명: '모의커피강남점' }, { name: '모의커피강남점' }],
  ['지점명이 없으면 상호만 쓴다', { 지점명: '' }, { name: '모의커피' }],
  ['도로명주소가 없으면 지번주소를 쓴다', { 도로명주소: ' ' }, { address: '서울특별시 강남구 역삼동 1' }],
])('%s', (_, changes, expected) => {
  expect(toShop({ ...shopRow, ...changes })).toMatchObject(expected);
});

test.each(['카페', '빵/도넛', '서점', '독서실/스터디 카페', '호텔/리조트'])('책을 읽을 만한 업종인 %s는 넣는다', (category) => {
  expect(toShop({ ...shopRow, 상권업종소분류명: category })).not.toBeNull();
});

test.each([
  ['책을 읽는 곳이 아닌 업종', { 상권업종소분류명: '부동산 중개/대리업' }],
  ['번호가 없는 줄', { 상가업소번호: '' }],
  ['이름이 없는 줄', { 상호명: '' }],
  ['좌표가 없는 줄', { 위도: '' }],
  ['위도와 경도가 뒤바뀐 줄', { 위도: '127.0276', 경도: '37.4979' }],
])('%s은 넣지 않는다', (_, changes) => {
  expect(toShop({ ...shopRow, ...changes })).toBeNull();
});

test('도서관은 번호가 없어 이름과 주소로 같은 곳을 알아본다', () => {
  const place = toLibrary(libraryRow);
  expect(place).toMatchObject({ name: '모의도서관', category: '공공도서관', address: '경기도 과천시 모의로 2', lat: 37.43, lng: 126.99 });
  expect(toLibrary({ ...libraryRow, 위도: '37.44' })?.key).toBe(place?.key);
  expect(toLibrary({ ...libraryRow, 소재지도로명주소: '경기도 과천시 다른로 3' })?.key).not.toBe(place?.key);
  expect(toLibrary({ ...libraryRow, 위도: '' })).toBeNull();
});

test('파일의 칸 이름이 바뀌었으면 조용히 건너뛰지 않고 알린다', () => {
  const { 상호명: _, ...renamed } = shopRow;
  expect(() => toShop(renamed)).toThrow('상호명');
});
