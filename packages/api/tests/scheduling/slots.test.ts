import { describe, expect, it } from "vitest";

import { freeHosts } from "../../src/scheduling/slots";
import { meeting, member, range, snapshot } from "./helpers";

describe("freeHosts", () => {
  const slot = range("10:00", "10:30");

  it("finds active hosts whose blocks cover the slot", () => {
    const free = freeHosts(
      snapshot({
        members: [
          member("a"),
          member("b", { blocks: [range("10:15", "12:00")] }),
          member("c", { status: "invited" }),
          member("d", { userId: null }),
        ],
      }),
      slot
    );

    expect(free.map(({ id }) => id)).toEqual(["a"]);
  });

  it("skips a host busy in another event", () => {
    const free = freeHosts(
      snapshot({
        members: [member("a"), member("b")],
        busy: { usr_a: [range("10:15", "10:45")] },
      }),
      slot
    );

    expect(free.map(({ id }) => id)).toEqual(["b"]);
  });

  it("skips a host on an overlapping meeting, draft or sent", () => {
    const free = freeHosts(
      snapshot({
        members: [member("a"), member("b")],
        meetings: [
          meeting("m1", {
            ...range("09:45", "10:15"),
            hosts: [{ memberId: "a", assignedAt: 0 }],
          }),
        ],
      }),
      slot
    );

    expect(free.map(({ id }) => id)).toEqual(["b"]);
  });
});
