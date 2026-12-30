import { supabase } from '@/lib/supabase';

import type { LibraryEntry } from './entry';
import type { PlacePhoto } from './photoPicker';

/** 책을 찍은 사진. 서재에 보여준다. */
export type BookPhotoKind = 'cover' | 'spine';
export type PhotoKind = BookPhotoKind | 'place';
type PhotoOwner = Pick<LibraryEntry, 'id' | 'userId'>;

const BUCKET = 'book-photos';
const URL_LIFETIME_SECONDS = 60 * 60;
const SAVE_FAILED = '사진을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
const DELETE_FAILED = '사진을 지우지 못했어요. 잠시 후 다시 시도해 주세요.';

type PhotoFile = PhotoKind | 'place-thumb';
const FILES: Record<PhotoKind, PhotoFile[]> = { cover: ['cover'], spine: ['spine'], place: ['place', 'place-thumb'] };
const TIME_FIELDS = { cover: 'coverPhotoAt', spine: 'spinePhotoAt', place: 'placePhotoAt' } as const satisfies Record<PhotoKind, keyof LibraryEntry>;

const toPath = ({ id, userId }: PhotoOwner, file: PhotoFile) => `${userId}/${id}/${file}.jpg`;
export const photoTime = (entry: LibraryEntry, kind: PhotoKind) => entry[TIME_FIELDS[kind]];

async function setPhotoTime(entryId: string, kind: PhotoKind, time: string | null, failureMessage: string): Promise<void> {
  const { error } = await supabase.from('library_entries').update({ [`${kind}_photo_at`]: time }).eq('id', entryId);
  if (error) throw new Error(failureMessage);
}

/** 책마다 자리가 정해져 있어, 새 사진을 올리면 전 사진은 남지 않는다. */
async function upload(entry: PhotoOwner, file: PhotoFile, jpegBase64: string): Promise<void> {
  const bytes = Uint8Array.from(atob(jpegBase64), (char) => char.charCodeAt(0));
  const { error } = await supabase.storage.from(BUCKET).upload(toPath(entry, file), bytes, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(SAVE_FAILED);
}

export async function savePhoto(entry: PhotoOwner, kind: BookPhotoKind, jpegBase64: string): Promise<void> {
  await upload(entry, kind, jpegBase64);
  await setPhotoTime(entry.id, kind, new Date().toISOString(), SAVE_FAILED);
}

/** 책을 공개한 다음에 부른다. 공개하지 않은 책이면 서버가 사진을 붙이지 않는다. */
export async function savePlacePhoto(entry: PhotoOwner, { jpegBase64, thumbBase64 }: PlacePhoto): Promise<void> {
  await Promise.all([upload(entry, 'place', jpegBase64), upload(entry, 'place-thumb', thumbBase64)]);
  await setPhotoTime(entry.id, 'place', new Date().toISOString(), SAVE_FAILED);
}

export async function removePhotos(entry: PhotoOwner, kinds: PhotoKind[]): Promise<void> {
  if (kinds.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(kinds.flatMap((kind) => FILES[kind]).map((file) => toPath(entry, file)));
  if (error) throw new Error(DELETE_FAILED);
}

export async function deletePhoto(entry: PhotoOwner, kind: PhotoKind): Promise<void> {
  await removePhotos(entry, [kind]);
  await setPhotoTime(entry.id, kind, null, DELETE_FAILED);
}

/** 비공개 사진이라 한 시간만 열리는 주소를 받는다. 결과는 기록 id로 찾는다. */
export async function fetchPhotoUrls(entries: LibraryEntry[], kind: PhotoKind): Promise<Record<string, string>> {
  const withPhoto = entries.filter((entry) => photoTime(entry, kind));
  if (withPhoto.length === 0) return {};
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(withPhoto.map((entry) => toPath(entry, kind)), URL_LIFETIME_SECONDS);
  if (error) throw error;
  const urlByPath = new Map(data.map(({ path, signedUrl }) => [path, signedUrl]));
  return Object.fromEntries(withPhoto.flatMap((entry) => {
    const url = urlByPath.get(toPath(entry, kind));
    // 같은 자리에 새 사진을 올려도 기기에 남은 옛 사진이 보이지 않게 한다.
    return url ? [[entry.id, `${url}&v=${encodeURIComponent(photoTime(entry, kind) ?? '')}`]] : [];
  }));
}
