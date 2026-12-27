import { supabase } from '@/lib/supabase';

import type { LibraryEntry } from './entry';

export type PhotoKind = 'cover' | 'spine';
type PhotoOwner = Pick<LibraryEntry, 'id' | 'userId'>;

const BUCKET = 'book-photos';
const URL_LIFETIME_SECONDS = 60 * 60;
const SAVE_FAILED = '사진을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
const DELETE_FAILED = '사진을 지우지 못했어요. 잠시 후 다시 시도해 주세요.';

const toPath = ({ id, userId }: PhotoOwner, kind: PhotoKind) => `${userId}/${id}/${kind}.jpg`;
export const photoTime = (entry: LibraryEntry, kind: PhotoKind) => (kind === 'cover' ? entry.coverPhotoAt : entry.spinePhotoAt);

async function setPhotoTime(entryId: string, kind: PhotoKind, time: string | null, failureMessage: string): Promise<void> {
  const changes = kind === 'cover' ? { cover_photo_at: time } : { spine_photo_at: time };
  const { error } = await supabase.from('library_entries').update(changes).eq('id', entryId);
  if (error) throw new Error(failureMessage);
}

/** 책마다 자리가 정해져 있어, 새 사진을 올리면 전 사진은 남지 않는다. */
export async function savePhoto(entry: PhotoOwner, kind: PhotoKind, jpegBase64: string): Promise<void> {
  const bytes = Uint8Array.from(atob(jpegBase64), (char) => char.charCodeAt(0));
  const { error } = await supabase.storage.from(BUCKET).upload(toPath(entry, kind), bytes, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(SAVE_FAILED);
  await setPhotoTime(entry.id, kind, new Date().toISOString(), SAVE_FAILED);
}

export async function removePhotos(entry: PhotoOwner, kinds: PhotoKind[]): Promise<void> {
  if (kinds.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(kinds.map((kind) => toPath(entry, kind)));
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
