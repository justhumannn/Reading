import { buildDocuments, DOCUMENT_VERSIONS, formatVersion } from './documents';
import { missingOperatorFields, type Operator } from './operator';

const operator: Operator = { name: '홍길동', email: 'help@example.com', address: '모의시 1', phone: '02-000-0000', serverRegion: '대한민국(서울)', mailProvider: '모의메일(미국)' };
const textOf = (document: object) => JSON.stringify(document);

test('운영자 정보를 채우면 빈자리가 남지 않는다', () => {
  const documents = buildDocuments(operator);
  expect(textOf(documents)).not.toMatch(/\[(운영자|문의|서버|메일)/);
  for (const document of Object.values(documents)) {
    expect(textOf(document)).toContain('홍길동');
    expect(textOf(document)).toContain('help@example.com');
  }
  expect(textOf(documents.location)).toContain('02-000-0000');
  expect(missingOperatorFields(operator)).toEqual([]);
});

test('아직 정하지 않은 정보는 무엇이 빠졌는지 보여준다', () => {
  const incomplete = { ...operator, email: null, phone: ' ' };
  expect(textOf(buildDocuments(incomplete).terms)).toContain('[문의 메일]');
  expect(missingOperatorFields(incomplete)).toEqual(['문의 메일', '운영자 전화번호']);
});

test('지도와 나라 밖으로 전해지는 정보를 처리방침에 알린다', () => {
  const privacy = textOf(buildDocuments(operator).privacy);
  for (const receiver of ['카카오', '예스24', 'Supabase', 'Cloudflare', '모의메일(미국)', '대한민국(서울)']) expect(privacy).toContain(receiver);
});

test('판은 서버가 받는 날짜 모양이고, 사람이 읽는 날짜로 바꾼다', () => {
  for (const version of Object.values(DOCUMENT_VERSIONS)) expect(version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(formatVersion('2027-01-05')).toBe('2027년 1월 5일');
});
