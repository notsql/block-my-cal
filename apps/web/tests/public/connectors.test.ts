import { describe, expect, it } from "vitest";

const logos = Object.keys(import.meta.glob("../../public/connectors/*.svg"));

describe("connector logos", () => {
  it.each([
    "google-calendar",
    "outlook-calendar",
    "google-sheets",
    "microsoft-excel",
    "google-meet",
    "microsoft-teams",
  ])("serves %s.svg", (file) => {
    expect(logos).toContain(`../../public/connectors/${file}.svg`);
  });
});
