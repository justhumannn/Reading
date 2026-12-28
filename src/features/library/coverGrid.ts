const GAP = 16;
/** 제목 두 줄을 읽을 수 있는 가장 좁은 칸. 글자를 크게 쓰면 그만큼 넓힌다. */
const MIN_CELL_WIDTH = 88;
const MIN_COLUMNS = 2;

/** 폭에 맞춰 표지를 몇 칸으로 늘어놓을지 정한다. 흔한 휴대폰에서는 세 칸이다. */
export function layOutGrid(width: number, fontScale: number): { columns: number; cellWidth: number; gap: number } {
  const minWidth = MIN_CELL_WIDTH * Math.max(1, fontScale);
  const columns = Math.max(MIN_COLUMNS, Math.floor((width + GAP) / (minWidth + GAP)));
  return { columns, cellWidth: (width - GAP * (columns - 1)) / columns, gap: GAP };
}

export const toRows = <T>(items: readonly T[], columns: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / columns) }, (_, row) => items.slice(row * columns, (row + 1) * columns));
