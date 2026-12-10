// DESIGN.md's four team hues, in the order teams were created. Written out in full so Tailwind sees them.
const HUES = ["bg-team-1", "bg-team-2", "bg-team-3", "bg-team-4"] as const;

// Past four teams there is no hue left; a hollow ink ring keeps colour meaning one team only.
const NO_HUE = "border border-foreground/40";

export const teamHueClass = (index: number): string => HUES[index] ?? NO_HUE;
