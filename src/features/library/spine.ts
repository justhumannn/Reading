import type { Book } from '@/features/search/contract';
import type { BookClass } from '@/theme';

import type { LibraryEntry } from './entry';

/** 책 탑에 눕히거나 책장에 세울 책 한 권. */
export type Spine = {
  bookClass: BookClass | null;
  lengthMm: number;
  thicknessMm: number;
  imageUrl: string | null;
  isOwnPhoto: boolean;
};

type Size = { width: number; height: number };

const DEFAULT_LENGTH_MM = 210;
const DEFAULT_THICKNESS_MM = 20;
/** 실제 책 300쪽이 두께 20mm쯤이다. */
const MM_PER_PAGE = 0.065;
/** 이 길이의 책이 화면을 꽉 채운다. */
const FULL_WIDTH_MM = 250;
/** 손가락으로 누를 수 있는 두께와, 전집 한 상자가 화면을 다 가리지 않는 두께. */
const MIN_HEIGHT = 32;
const MAX_HEIGHT = 120;
/** 진짜 책등은 길이의 1/4보다 얇다. 그보다 넓은 서점 그림은 '이미지 준비중' 안내다. */
const MAX_STORE_SPINE_RATIO = 0.25;
/** 가운데에서 이만큼까지만 어긋나게 놓는다. 더 벌어지면 작은 책이 아래 책 밖으로 삐져나와 떠 보인다. */
const MAX_SHIFT = 12;

/** 직접 이름 붙인 리커버는 서점 책등과 다르므로 크기만 빌린다. */
export function toSpine({ genre, totalPages, edition }: LibraryEntry, book: Book | null | undefined, photoUrl: string | undefined): Spine {
  const pages = totalPages ?? book?.pages;
  return {
    bookClass: genre,
    lengthMm: book?.lengthMm ?? DEFAULT_LENGTH_MM,
    thicknessMm: book?.thicknessMm ?? (pages ? pages * MM_PER_PAGE : DEFAULT_THICKNESS_MM),
    imageUrl: photoUrl ?? (edition.source === 'user' ? null : book?.spineUrl ?? null),
    isOwnPhoto: photoUrl !== undefined,
  };
}

/** 같은 책은 늘 같은 자리에 놓이게, id로 0과 1 사이의 값을 만든다. */
function toFraction(id: string): number {
  const hash = [...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);
  return (hash * 37 % 101) / 100;
}

/** 불러온 사진을 책등으로 쓸 수 있는지 본다. isUpright면 세워 찍은 사진이라, 책을 눕힐 때 함께 눕혀야 한다. */
export function readSpineImage({ isOwnPhoto }: Pick<Spine, 'isOwnPhoto'>, image: Size | null) {
  const isUpright = image !== null && image.height >= image.width;
  const ratio = image && Math.min(image.width, image.height) / Math.max(image.width, image.height);
  return { isUpright, ratio, hasImage: ratio !== null && (isOwnPhoto || (isUpright && ratio <= MAX_STORE_SPINE_RATIO)) };
}

/** 실제 책의 길이와 두께 비율대로 크기를 정한다. image는 불러온 사진의 크기다. */
export function layOutSpine({ lengthMm, thicknessMm, isOwnPhoto }: Spine, id: string, screenWidth: number, image: Size | null) {
  const width = Math.min(screenWidth, screenWidth * lengthMm / FULL_WIDTH_MM);
  const { isUpright, ratio, hasImage } = readSpineImage({ isOwnPhoto }, image);
  const margin = (screenWidth - width) / 2;
  const shift = (toFraction(id) * 2 - 1) * Math.min(MAX_SHIFT, margin);
  const thickness = hasImage && ratio !== null ? width * ratio : screenWidth * thicknessMm / FULL_WIDTH_MM;
  return {
    width,
    height: Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, thickness)),
    left: margin + shift,
    isUpright,
    hasImage,
  };
}
