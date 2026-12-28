import { z } from 'zod';

/** 공공데이터의 이용 조건에 따라 장소를 보여주는 화면에 적는다. */
export const PLACE_CREDIT = '장소 정보: 소상공인시장진흥공단 상가정보, 전국도서관표준데이터';

export type Coords = { lat: number; lng: number };

export const placeSourceSchema = z.enum(['shop', 'library', 'user']);

/** 서버의 검색 함수와 독서 기록에 딸려 오는 장소가 같은 모양을 쓴다. 거리는 내 위치를 알 때만 있다. */
export const placeSchema = z.object({
  id: z.string(),
  source: placeSourceSchema,
  name: z.string(),
  category: z.string().nullable(),
  address: z.string().nullable(),
  distance_m: z.number().nullish(),
}).transform(({ distance_m, ...place }) => ({ ...place, distanceM: distance_m ?? null }));

export type Place = z.output<typeof placeSchema>;

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${meters}m` : `${(meters / 1000).toFixed(meters < 10_000 ? 1 : 0)}km`;
}

/** 이름을 따로 짓지 않아도 나중에 구별할 수 있도록 날짜를 붙인다. */
export function nameMyLocation(now: Date): string {
  return `내 위치 (${now.getMonth() + 1}월 ${now.getDate()}일)`;
}

/** 이름이 같은 지점을 구별할 수 있도록 덧붙이는 말. */
export function describePlace({ source, category, address, distanceM }: Place): string {
  const kind = source === 'user' ? '내가 만든 장소' : category;
  return [distanceM === null ? null : formatDistance(distanceM), kind, address].filter(Boolean).join(', ');
}
