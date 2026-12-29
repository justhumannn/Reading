import { Fragment, type Key, type ReactNode } from 'react';
import { View } from 'react-native';

import { ShelfRow } from './ShelfRow';

type Props<T> = { shelves: T[][]; keyOf: (book: T) => Key; renderBook: (book: T) => ReactNode };

/** 책장 하나. 칸을 위에서부터 이어 붙인다. */
export function Bookcase<T>({ shelves, keyOf, renderBook }: Props<T>) {
  return (
    <View>
      {shelves.map((books, index) => (
        <ShelfRow key={index} isTop={index === 0} isBottom={index === shelves.length - 1}>
          {books.map((book) => <Fragment key={keyOf(book)}>{renderBook(book)}</Fragment>)}
        </ShelfRow>
      ))}
    </View>
  );
}
