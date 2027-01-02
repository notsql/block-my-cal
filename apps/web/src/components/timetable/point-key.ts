import type { Point } from "./use-drag-paint";

export const pointKey = ({ col, row }: Point): string => `${col}:${row}`;
