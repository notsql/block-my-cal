// How far a finger moves before its direction is settled, and it is no longer a tap.
export const SETTLED_PX = 8;

// Whether a finger set off sideways; undefined until it has moved far enough to tell.
export const headsSideways = (x: number, y: number): boolean | undefined => {
  if (Math.max(Math.abs(x), Math.abs(y)) < SETTLED_PX) {
    return;
  }

  return Math.abs(x) > Math.abs(y);
};
