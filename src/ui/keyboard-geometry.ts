type Bounds = {
  inputTop: number; inputHeight: number;
  viewportTop: number; viewportHeight: number;
  keyboardTop?: number; gap?: number;
};

/** Compare actual window bounds, including already-resized views and save docks. */
export function keyboardScrollDelta({ inputTop, inputHeight, viewportTop, viewportHeight, keyboardTop, gap = 16 }: Bounds): number {
  if (viewportHeight <= 0 || inputHeight <= 0) return 0;
  const top = viewportTop + gap;
  const bottom = Math.min(viewportTop + viewportHeight, keyboardTop ?? Infinity) - gap;
  if (bottom <= top) return 0;
  if (inputHeight > bottom - top) return inputTop - top;
  if (inputTop + inputHeight > bottom) return inputTop + inputHeight - bottom;
  if (inputTop < top) return inputTop - top;
  return 0;
}
