import { type LibraryEntry, UNREAD_STATUSES } from './entry';
import type { PlacePhoto } from './photoPicker';
import { deletePhoto, removePhotos, savePlacePhoto } from './photoService';
import type { RecordDraft } from './recordDraft';

/** 새로 찍은 사진, 지우려면 null, 건드리지 않았으면 undefined. 기록을 저장할 때 함께 반영한다. */
export type PlacePhotoEdit = PlacePhoto | null | undefined;

const UPLOAD_FAILED = '기록은 저장했지만 장소 사진은 올리지 못했어요. ‘저장’을 눌러 다시 올려 주세요.';

export const isPlaceShared = ({ status, isShared, place }: RecordDraft): boolean => !UNREAD_STATUSES.includes(status) && isShared && place !== null;

/** 저장해도 올려 둔 사진이 남는지. 공개를 그만두거나 장소를 바꾸면 서버가 사진을 떼어 낸다. */
export const keepsPlacePhoto = (entry: LibraryEntry, draft: RecordDraft): boolean =>
  entry.placePhotoAt !== null && isPlaceShared(draft) && draft.place?.id === entry.place?.id;

/** 기록을 저장한 다음에 부른다. 공개하기 전에 올린 사진은 서버가 붙이지 않는다. */
export async function syncPlacePhoto(entry: LibraryEntry, draft: RecordDraft, edit: PlacePhotoEdit): Promise<void> {
  if (isPlaceShared(draft) && edit) {
    try {
      await savePlacePhoto(entry, edit);
    } catch {
      throw new Error(UPLOAD_FAILED);
    }
    return;
  }
  if (entry.placePhotoAt === null) return;
  if (!keepsPlacePhoto(entry, draft)) {
    try {
      await removePhotos(entry, ['place']);
    } catch {
      // 이미 떼어 낸 사진이라 파일이 남아도 아무에게도 보이지 않고, 새로 찍거나 책을 빼거나 계정을 지울 때 사라진다.
    }
    return;
  }
  if (edit === null) await deletePhoto(entry, 'place');
}
