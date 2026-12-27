/** 사진에서 남길 부분. 사진 크기와 무관하게 0~1로 나타낸다. */
export type CropArea = { left: number; top: number; right: number; bottom: number };
export type Edge = keyof CropArea;
export type Size = { width: number; height: number };

export const FULL_AREA: CropArea = { left: 0, top: 0, right: 1, bottom: 1 };
const MIN_LENGTH = 0.05;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function moveEdge(area: CropArea, edge: Edge, delta: number): CropArea {
  const value = area[edge] + delta;
  switch (edge) {
    case 'left': return { ...area, left: clamp(value, 0, area.right - MIN_LENGTH) };
    case 'right': return { ...area, right: clamp(value, area.left + MIN_LENGTH, 1) };
    case 'top': return { ...area, top: clamp(value, 0, area.bottom - MIN_LENGTH) };
    case 'bottom': return { ...area, bottom: clamp(value, area.top + MIN_LENGTH, 1) };
  }
}

export function toPixels(area: CropArea, { width, height }: Size) {
  const originX = Math.floor(area.left * width);
  const originY = Math.floor(area.top * height);
  return {
    originX,
    originY,
    width: Math.max(1, Math.floor(area.right * width) - originX),
    height: Math.max(1, Math.floor(area.bottom * height) - originY),
  };
}

export function fitWithin({ width, height }: Size, maxLength: number): Size {
  const scale = Math.min(1, maxLength / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
