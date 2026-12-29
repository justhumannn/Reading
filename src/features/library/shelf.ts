import type { Spine } from './spine';

/** 칸을 낮춰도 두께의 차이가 보이고 누르기 쉽도록, 두께는 길이보다 크게 그린다. */
const LENGTH_PX_PER_MM = 0.515;
const THICKNESS_PX_PER_MM = 1.05;
/** 책장 한 칸의 높이. 흔한 휴대폰에서 네 칸이 한 화면에 들어온다. 흔한 단행본(신국판, 225mm)은 비율대로 들어간다. */
export const SHELF_HEIGHT = 116;
/** 책장 옆판의 두께. */
export const SIDE_PANEL = 12;
const SHELVES_PER_BOOKCASE = 4;
/** 누를 수 있으면서 책등 사진이 옆으로 덜 늘어나는 두께와, 전집 한 상자가 한 줄을 다 차지하지 않는 두께. */
const MIN_THICKNESS = 26;
const MAX_THICKNESS = 120;
/** 책등 라벨의 제목 한 줄 높이와 위아래 여백. 글자를 크게 쓰면 줄만 높아진다. */
const TITLE_LINE = 20;
const LABEL_MARGIN = 6;
const MAX_TITLE_SIZE = 15;
const MIN_TITLE_SIZE = 11;
/** 굵은 글자 하나의 폭을 글자 크기로 나눈 값. 제목이 잘리지 않게 조금 넉넉히 잡는다. */
const HANGUL_EM = 0.92;
const LATIN_EM = 0.62;
const SPACE_EM = 0.3;

export type ShelfBookSize = { length: number; thickness: number };

/** 세워 꽂은 책의 크기. 사진이 늦게 떠도 줄이 바뀌지 않게, 사진 비율이 아니라 책 정보로만 정한다. */
export function layOutShelfBook({ lengthMm, thicknessMm }: Pick<Spine, 'lengthMm' | 'thicknessMm'>, fontScale: number): ShelfBookSize {
  const minThickness = Math.max(MIN_THICKNESS, TITLE_LINE * fontScale + LABEL_MARGIN);
  return {
    length: Math.min(SHELF_HEIGHT, lengthMm * LENGTH_PX_PER_MM),
    thickness: Math.min(MAX_THICKNESS, Math.max(minThickness, thicknessMm * THICKNESS_PX_PER_MM)),
  };
}

/** 짧은 책에서는 제목을 자르기 전에 글자부터 줄인다. 읽을 수 있는 크기까지만 줄이고, 그래도 넘치면 끝을 자른다. */
export function fitTitleSize(title: string, room: number): number {
  const widthInEm = [...title].reduce((sum, char) => sum + (char === ' ' ? SPACE_EM : char.charCodeAt(0) < 0x250 ? LATIN_EM : HANGUL_EM), 0);
  return Math.min(MAX_TITLE_SIZE, Math.max(MIN_TITLE_SIZE, Math.floor(room / widthInEm)));
}

type Shelf<T> = { books: T[]; used: number };

/** 왼쪽부터 꽂다가 남은 길이에 들어가지 않는 책부터 아래 칸으로 보낸다. 뒤에 책이 늘어도 앞의 책은 제자리에 있다. */
export function toShelves<T extends { thickness: number }>(books: readonly T[], shelfWidth: number): T[][] {
  return books.reduce<Shelf<T>[]>((shelves, book) => {
    const last = shelves.at(-1);
    if (!last || last.used + book.thickness > shelfWidth) return [...shelves, { books: [book], used: book.thickness }];
    return [...shelves.slice(0, -1), { books: [...last.books, book], used: last.used + book.thickness }];
  }, []).map((shelf) => shelf.books);
}

/** 책장 하나는 늘 네 칸이다. 책이 모자라면 아래를 빈 칸으로 둔다. */
export const toBookcase = <T>(shelves: T[][]): T[][] => Array.from({ length: SHELVES_PER_BOOKCASE }, (_, index) => shelves[index] ?? []);

/** 네 칸이 차면 다음 칸부터 새 책장에 담는다. */
export const toBookcases = <T>(shelves: T[][]): T[][][] =>
  Array.from({ length: Math.ceil(shelves.length / SHELVES_PER_BOOKCASE) }, (_, index) => toBookcase(shelves.slice(index * SHELVES_PER_BOOKCASE, (index + 1) * SHELVES_PER_BOOKCASE)));
