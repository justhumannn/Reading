import { createHash } from 'node:crypto';

export type Row = Record<string, string | undefined>;
export type PlaceInput = { key: string; name: string; category: string | null; address: string | null; lat: number; lng: number };

/** 전국 상가 250만여 곳 가운데 앉아서 책을 읽을 만한 업종만 넣는다. 나머지는 사용자가 직접 만들 수 있다. */
const READING_SPOTS = /카페|커피|빵|아이스크림|서점|독서실|호텔|리조트|펜션|게스트하우스/;
const MAX_NAME = 100;
const MAX_ADDRESS = 300;
const KOREA = { minLat: 33, maxLat: 39, minLng: 124, maxLng: 132 };

function read(row: Row, column: string): string {
  const value = row[column];
  if (value === undefined) throw new Error(`파일에 '${column}' 칸이 없습니다. 공공데이터의 형식이 바뀌었는지 확인하세요.`);
  return value.trim();
}

function readLocation(row: Row): { lat: number; lng: number } | null {
  const lat = Number(read(row, '위도'));
  const lng = Number(read(row, '경도'));
  const isInKorea = lat >= KOREA.minLat && lat <= KOREA.maxLat && lng >= KOREA.minLng && lng <= KOREA.maxLng;
  return isInKorea ? { lat, lng } : null;
}

export function toShop(row: Row): PlaceInput | null {
  const key = read(row, '상가업소번호');
  const shop = read(row, '상호명');
  const branch = read(row, '지점명');
  const category = read(row, '상권업종소분류명');
  const location = readLocation(row);
  if (!key || !shop || !location || !READING_SPOTS.test(category)) return null;
  const name = branch && !shop.includes(branch) ? `${shop} ${branch}` : shop;
  const address = read(row, '도로명주소') || read(row, '지번주소');
  return { key, name: name.slice(0, MAX_NAME), category, address: address.slice(0, MAX_ADDRESS) || null, ...location };
}

export function toLibrary(row: Row): PlaceInput | null {
  const name = read(row, '도서관명');
  const address = read(row, '소재지도로명주소');
  const location = readLocation(row);
  if (!name || !location) return null;
  const key = createHash('sha256').update([name, read(row, '시도명'), read(row, '시군구명'), address].join('|')).digest('hex').slice(0, 40);
  return { key, name: name.slice(0, MAX_NAME), category: read(row, '도서관유형') || '도서관', address: address.slice(0, MAX_ADDRESS) || null, ...location };
}
