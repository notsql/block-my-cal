import neutralStyle from "@dicebear/styles/notionists-neutral.json";
import { describe, expect, it } from "vitest";

import { avatarFor } from "@/lib/avatar";

const artwork = JSON.stringify(neutralStyle);

// The lines a face is drawn with, without the ids and colours around them.
const linesOf = (uri: string) => {
  const svg = decodeURIComponent(uri.slice(uri.indexOf(",") + 1));
  const image = new DOMParser().parseFromString(svg, "image/svg+xml");

  return [...image.querySelectorAll("path")].map(
    (path) => path.getAttribute("d") ?? ""
  );
};

describe("avatarFor", () => {
  it("draws a notionists-neutral face as an SVG data URI", () => {
    const uri = avatarFor("user-ada");

    expect(uri.startsWith("data:image/svg+xml")).toBe(true);

    const lines = linesOf(uri);

    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((line) => !artwork.includes(line))).toEqual([]);
  });

  it("gives the same ID the same face, whoever was drawn in between", () => {
    const first = avatarFor("user-ada");
    avatarFor("user-grace");

    expect(avatarFor("user-ada")).toBe(first);
  });

  it("gives different IDs different faces", () => {
    const faces = Array.from({ length: 20 }, (_, index) =>
      linesOf(avatarFor(`user-${index}`)).join("|")
    );

    expect(new Set(faces).size).toBe(20);
  });
});
