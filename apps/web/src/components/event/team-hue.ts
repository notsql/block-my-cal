// DESIGN.md's four team hues, in the order teams were created. Written out in full so Tailwind sees them.
const HUES = ["bg-team-1", "bg-team-2", "bg-team-3", "bg-team-4"] as const;

// Past four teams there is no hue left; a hollow ink ring keeps colour meaning one team only.
const NO_HUE = "border border-foreground/40";

export const teamHueClass = (index: number): string => HUES[index] ?? NO_HUE;

const TINTS = [
  "bg-team-1-tint",
  "bg-team-2-tint",
  "bg-team-3-tint",
  "bg-team-4-tint",
] as const;

// Free time in a timetable: one team's tint, or the shared tint where teams overlap.
export const freeTintClass = (teamIndexes: number[]): string => {
  const [only] = teamIndexes;

  if (teamIndexes.length !== 1 || only === undefined) {
    return "bg-overlap-tint";
  }

  return TINTS[only] ?? "bg-overlap-tint";
};
