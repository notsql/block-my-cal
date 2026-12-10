export const SketchKind = {
  Organiser: "organiser",
  Host: "host",
  Guest: "guest",
} as const;
export type SketchKind = (typeof SketchKind)[keyof typeof SketchKind];

export const HOUR = 60;
export const START = 10 * HOUR;
export const ROWS = [START, START + HOUR, START + 2 * HOUR];

// Rows are h-10 tall: each hour line, and each block sitting 4px inside its row.
export const ROW_LINE = ["top-0", "top-10", "top-20"];
export const ROW_BLOCK = ["top-1", "top-11", "top-21"];
