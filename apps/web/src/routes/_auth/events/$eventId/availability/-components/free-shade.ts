// How dark a cell is, by how many of the people being compared are free for all of it: 0 for
// nobody, the last for everyone.
const SOME_FREE_SHADES = 4;
export const EVERYONE_FREE_LEVEL = SOME_FREE_SHADES + 1;

// Whole class names, so Tailwind finds them. Everyone free stands well apart from the rest.
const FREE_SHADES = [
  undefined,
  "bg-primary/10",
  "bg-primary/20",
  "bg-primary/30",
  "bg-primary/45",
  "bg-primary/75",
];

export const SHADED_LEVELS = [1, 2, 3, 4, EVERYONE_FREE_LEVEL];

export const freeShade = (level: number): string | undefined =>
  FREE_SHADES[level];

export const freeLevel = (free: number, compared: number): number => {
  if (free === 0) {
    return 0;
  }

  if (free === compared) {
    return EVERYONE_FREE_LEVEL;
  }

  return Math.ceil((free / compared) * SOME_FREE_SHADES);
};
