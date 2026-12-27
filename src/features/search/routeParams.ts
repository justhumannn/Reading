import type { EditionTarget } from './bookService';
import { type Book, editionRefSchema, isbn13Schema } from './contract';

type RawParams = Record<string, string | string[] | undefined>;

/** 주소로 들어온 값은 믿을 수 없으므로 검사한다. 쓸 수 있는 값이 없으면 null. */
export function parseEditionTarget({ isbn13: rawIsbn, source, sourceItemId }: RawParams): EditionTarget | null {
  const isbn13 = isbn13Schema.safeParse(rawIsbn).data;
  const chosen = editionRefSchema.safeParse({ source, sourceItemId }).data;
  if (isbn13) return chosen ? { isbn13, chosen } : { isbn13 };
  return chosen ? { chosen } : null;
}

export function toEditionParams({ isbn13, source, sourceItemId }: Book) {
  return { source, sourceItemId, ...(isbn13 ? { isbn13 } : {}) };
}
