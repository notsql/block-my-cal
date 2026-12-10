import { describe, expect, it } from "vitest";

import { teamHueClass } from "@/components/event/team-hue";

describe("teamHueClass", () => {
  it("gives the first four teams their own hue, in order", () => {
    expect([0, 1, 2, 3].map(teamHueClass)).toEqual([
      "bg-team-1",
      "bg-team-2",
      "bg-team-3",
      "bg-team-4",
    ]);
  });

  it("never reuses a hue for a fifth team", () => {
    expect(teamHueClass(4)).toBe("border border-foreground/40");
    expect(teamHueClass(9)).toBe("border border-foreground/40");
  });
});
