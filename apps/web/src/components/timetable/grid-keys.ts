import type { Point } from "./use-drag-paint";

const MOVES: Record<string, Point> = {
  ArrowUp: { col: 0, row: -1 },
  ArrowDown: { col: 0, row: 1 },
  ArrowLeft: { col: -1, row: 0 },
  ArrowRight: { col: 1, row: 0 },
};

const clamp = (value: number, max: number): number =>
  Math.min(Math.max(value, 0), max);

// The cell an arrow key moves to, kept inside the grid; undefined for any other key.
export const movedPoint = (
  key: string,
  from: Point,
  size: { cols: number; rows: number }
): Point | undefined => {
  const move = MOVES[key];

  if (move === undefined) {
    return;
  }

  return {
    col: clamp(from.col + move.col, size.cols - 1),
    row: clamp(from.row + move.row, size.rows - 1),
  };
};
