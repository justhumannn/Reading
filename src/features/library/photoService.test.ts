import { supabase } from '@/lib/supabase';

import { deletePhoto, fetchPhotoUrls, removePhotos, savePhoto, savePlacePhoto } from './photoService';
import { makeEntry } from './testEntries';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn(), storage: { from: jest.fn() } } }));
const eq = jest.fn();
const update = jest.fn(() => ({ eq }));
const bucket = { upload: jest.fn(), remove: jest.fn(), createSignedUrls: jest.fn() };
const PATH = 'user-1/entry-1/cover.jpg';

beforeEach(() => {
  jest.clearAllMocks();
  (supabase.from as jest.Mock).mockReturnValue({ update });
  (supabase.storage.from as jest.Mock).mockReturnValue(bucket);
  eq.mockResolvedValue({ error: null });
  bucket.upload.mockResolvedValue({ error: null });
  bucket.remove.mockResolvedValue({ error: null });
});

test('정해진 자리에 올리고 올린 시각을 남긴다', async () => {
  await savePhoto(makeEntry(), 'cover', btoa('jpeg'));
  const [path, body, options] = bucket.upload.mock.calls[0];
  expect(path).toBe(PATH);
  expect(new TextDecoder().decode(body)).toBe('jpeg');
  expect(options).toEqual({ contentType: 'image/jpeg', upsert: true });
  expect(update).toHaveBeenCalledWith({ cover_photo_at: expect.stringMatching(/^\d{4}-.*Z$/) });
});

test('올리지 못하면 시각을 남기지 않는다', async () => {
  bucket.upload.mockResolvedValue({ error: new Error('offline') });
  await expect(savePhoto(makeEntry(), 'spine', btoa('x'))).rejects.toThrow(/사진을 저장하지 못했어요/);
  expect(update).not.toHaveBeenCalled();
});

test('장소 사진은 핀에 넣을 작은 사진까지 모두 올린 다음에 시각을 남긴다', async () => {
  await savePlacePhoto(makeEntry(), { jpegBase64: btoa('big'), thumbBase64: btoa('small') });
  expect(bucket.upload.mock.calls.map(([path, body]) => [path, new TextDecoder().decode(body)])).toEqual([
    ['user-1/entry-1/place.jpg', 'big'], ['user-1/entry-1/place-thumb.jpg', 'small'],
  ]);
  expect(update).toHaveBeenCalledWith({ place_photo_at: expect.stringMatching(/^\d{4}-.*Z$/) });
  update.mockClear();
  bucket.upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: new Error('offline') });
  await expect(savePlacePhoto(makeEntry(), { jpegBase64: btoa('big'), thumbBase64: btoa('small') })).rejects.toThrow(/사진을 저장하지 못했어요/);
  expect(update).not.toHaveBeenCalled();
});

test('장소 사진을 지우면 작은 사진도 함께 지운다', async () => {
  await deletePhoto(makeEntry(), 'place');
  expect(bucket.remove).toHaveBeenCalledWith(['user-1/entry-1/place.jpg', 'user-1/entry-1/place-thumb.jpg']);
  expect(update).toHaveBeenCalledWith({ place_photo_at: null });
});

test('사진을 지우면 파일과 시각을 함께 비운다', async () => {
  await deletePhoto(makeEntry(), 'spine');
  expect(bucket.remove).toHaveBeenCalledWith(['user-1/entry-1/spine.jpg']);
  expect(update).toHaveBeenCalledWith({ spine_photo_at: null });
  bucket.remove.mockResolvedValue({ error: new Error('offline') });
  await expect(removePhotos(makeEntry(), ['cover'])).rejects.toThrow(/사진을 지우지 못했어요/);
});

test('지울 사진이 없으면 저장소를 부르지 않는다', async () => {
  await removePhotos(makeEntry(), []);
  expect(bucket.remove).not.toHaveBeenCalled();
});

test('사진이 있는 책만 임시 주소를 받고, 바뀐 사진은 주소도 달라진다', async () => {
  bucket.createSignedUrls.mockResolvedValue({ data: [{ path: PATH, signedUrl: 'https://s/cover?token=1', error: null }], error: null });
  const withPhoto = makeEntry({ coverPhotoAt: '2026-12-28T00:00:00Z' });
  const urls = await fetchPhotoUrls([withPhoto, makeEntry({ id: 'entry-2' })], 'cover');
  expect(bucket.createSignedUrls).toHaveBeenCalledWith([PATH], expect.any(Number));
  expect(urls).toEqual({ 'entry-1': 'https://s/cover?token=1&v=2026-12-28T00%3A00%3A00Z' });
  bucket.createSignedUrls.mockClear();
  expect(await fetchPhotoUrls([makeEntry()], 'cover')).toEqual({});
  expect(bucket.createSignedUrls).not.toHaveBeenCalled();
});
