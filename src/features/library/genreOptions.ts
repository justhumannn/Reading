import { type BookClass, bookClasses } from '@/theme';

export const GENRE_OPTIONS = (Object.keys(bookClasses) as BookClass[]).map((name) => [name, bookClasses[name].label] as const);

/** 갈래가 아닌 선택지(전체, 없음)에는 색이 없다. */
export const genreColor = (value: string): string | undefined => (value in bookClasses ? bookClasses[value as BookClass].color : undefined);
