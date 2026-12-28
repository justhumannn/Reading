import { makePlace } from '@/features/places/testPlaces';

import { changePlace, changeStatus, formatDateInput, hasChanged, parseDraft, toDraft, toLocalDate } from './recordDraft';
import { makeEntry } from './testEntries';

const TODAY = '2026-12-28';
const draft = (overrides = {}) => ({ ...toDraft(makeEntry(), null), ...overrides });

test('저장된 기록을 입력칸 값으로 바꾸고, 전체 쪽수가 없으면 서점 정보로 채운다', () => {
  expect(toDraft(makeEntry(), 999)).toEqual({
    status: 'reading', genre: null, rating: null, review: '', currentPage: '120', totalPages: '320', startedOn: '2026-12-01', finishedOn: '', place: null, isShared: false,
  });
  expect(toDraft(makeEntry({ totalPages: null, currentPage: 0 }), 276)).toMatchObject({ currentPage: '', totalPages: '276' });
});

test('상태를 바꾸면 날짜를 오늘로 채우되, 적어 둔 날짜는 지킨다', () => {
  expect(changeStatus(draft({ startedOn: '' }), 'reading', TODAY).startedOn).toBe(TODAY);
  expect(changeStatus(draft(), 'finished', TODAY)).toMatchObject({ status: 'finished', startedOn: '2026-12-01', finishedOn: TODAY });
  expect(changeStatus(draft({ finishedOn: '2026-12-20' }), 'finished', TODAY).finishedOn).toBe('2026-12-20');
});

test('읽는 중인 책은 쪽수와 시작한 날을 저장하고, 다 읽은 날은 비운다', () => {
  expect(parseDraft(draft({ currentPage: '200' }), TODAY, true)).toEqual({
    ok: true,
    changes: { status: 'reading', genre: null, review: null, current_page: 200, total_pages: 320, started_on: '2026-12-01', finished_on: null, place_id: null, shared_place_id: null },
  });
});

test('완독한 책은 별점과 독후감을 저장하고, 읽은 쪽수를 끝까지 채운다', () => {
  const finished = draft({ status: 'finished', rating: 4.5, review: ' 좋았다 \n', finishedOn: TODAY });
  expect(parseDraft(finished, TODAY, true)).toEqual({
    ok: true,
    changes: { status: 'finished', genre: null, rating: 4.5, review: '좋았다', current_page: 320, total_pages: 320, started_on: '2026-12-01', finished_on: TODAY, place_id: null, shared_place_id: null },
  });
});

test('언제 읽었는지 몰라도 완독으로 저장할 수 있다', () => {
  expect(parseDraft(draft({ status: 'finished', startedOn: '', finishedOn: '' }), TODAY, true)).toMatchObject({ ok: true, changes: { started_on: null, finished_on: null, place_id: null, shared_place_id: null } });
});

test('읽고 싶은 책은 상태와 갈래만 바꿔, 전에 쓴 기록을 지우지 않는다', () => {
  expect(parseDraft(draft({ status: 'want', genre: '문학', currentPage: '잘못' }), TODAY, true)).toEqual({ ok: true, changes: { status: 'want', genre: '문학' } });
});

test.each([
  [{ currentPage: '400' }, /전체 쪽수보다/],
  [{ currentPage: '-3' }, /숫자로/],
  [{ totalPages: '0' }, /전체 쪽수/],
  [{ startedOn: '2026-02-30' }, /시작한 날/],
  [{ startedOn: '2027-01-01' }, /아직 오지 않은/],
  [{ status: 'finished', finishedOn: '2026-11-30' }, /시작한 날보다/],
  [{ status: 'finished', finishedOn: '2026-13-01' }, /다 읽은 날/],
  [{ review: '가'.repeat(10001) }, /10,000자/],
])('잘못 적은 값 %#은 이유를 알려준다', (overrides, message) => {
  const result = parseDraft(draft(overrides), TODAY, true);
  expect(result).toEqual({ ok: false, message: expect.stringMatching(message) });
});

test('숫자만 적어도 날짜 모양으로 맞춘다', () => {
  expect(formatDateInput('20261228')).toBe('2026-12-28');
  expect(formatDateInput('202612')).toBe('2026-12');
  expect(formatDateInput('2026-12-281')).toBe('2026-12-28');
});

test('오늘 날짜는 기기의 시간대를 따른다', () => {
  expect(toLocalDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
});

test('읽은 장소를 저장하고, 지우면 비운다', () => {
  expect(parseDraft(draft({ place: makePlace() }), TODAY, true)).toMatchObject({ changes: { place_id: 'place-1', shared_place_id: null } });
  expect(parseDraft(draft({ place: null }), TODAY, true)).toMatchObject({ changes: { place_id: null, shared_place_id: null } });
});

test('읽고 싶은 책으로 바꿔도 전에 적은 장소를 지우지 않는다', () => {
  expect(parseDraft(draft({ status: 'want', place: makePlace() }), TODAY, true)).toEqual({ ok: true, changes: { status: 'want', genre: null } });
});

test('고친 내용이 있는지 알려준다', () => {
  const saved = draft({ place: makePlace() });
  expect(hasChanged(saved, {})).toBe(false);
  expect(hasChanged(saved, { review: saved.review })).toBe(false);
  expect(hasChanged(saved, { review: '좋았다' })).toBe(true);
  expect(hasChanged(saved, { place: makePlace({ distanceM: 30 }) })).toBe(false);
  expect(hasChanged(saved, { place: makePlace({ id: 'place-2' }) })).toBe(true);
  expect(hasChanged(saved, { place: null })).toBe(true);
});

test('공개한 책은 공개한 장소를 함께 저장하고, 장소가 없으면 공개하지 않는다', () => {
  expect(parseDraft(draft({ place: makePlace(), isShared: true }), TODAY, true)).toMatchObject({ changes: { place_id: 'place-1', shared_place_id: 'place-1' } });
  expect(parseDraft(draft({ place: null, isShared: true }), TODAY, true)).toMatchObject({ changes: { shared_place_id: null } });
});

test('다른 장소로 바꾸면 공개를 풀고, 같은 장소를 다시 고르면 그대로 둔다', () => {
  const shared = draft({ place: makePlace(), isShared: true });
  expect(changePlace(shared, makePlace({ id: 'place-2' }))).toEqual({ place: makePlace({ id: 'place-2' }), isShared: false });
  expect(changePlace(shared, null)).toEqual({ place: null, isShared: false });
  expect(changePlace(shared, makePlace({ distanceM: 30 }))).toMatchObject({ isShared: true });
});

test('공개 범위를 건드리지 않았으면 저장할 내용에 넣지 않는다', () => {
  const result = parseDraft(draft({ place: makePlace(), isShared: true }), TODAY, false);
  expect(result).toMatchObject({ ok: true, changes: { place_id: 'place-1' } });
  expect(result.ok && 'shared_place_id' in result.changes).toBe(false);
});
