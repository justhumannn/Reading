import { describePlace, formatDistance, nameMyLocation } from './place';
import { makePlace } from './testPlaces';

test.each([[0, '0m'], [999, '999m'], [1000, '1.0km'], [9_940, '9.9km'], [325_400, '325km']])('%d미터는 %s로 보여준다', (meters, expected) => {
  expect(formatDistance(meters)).toBe(expected);
});

test('거리, 업종, 주소로 같은 이름의 장소를 구별한다', () => {
  expect(describePlace(makePlace({ distanceM: 120 }))).toBe('120m, 카페, 모의특별시 모의로 1');
  expect(describePlace(makePlace({ source: 'user', category: null, address: null }))).toBe('내가 만든 장소');
});

test('내 위치에는 날짜를 붙여 이름을 짓는다', () => {
  expect(nameMyLocation(new Date(2026, 0, 5))).toBe('내 위치 (1월 5일)');
});
