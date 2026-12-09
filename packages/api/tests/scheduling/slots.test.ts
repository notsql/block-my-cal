import { describe, expect, it } from "vitest";

import { freeHosts, gridSlots } from "../../src/scheduling/slots";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const starts = (slots: { startsAt: number }[]): string[] =>
  slots.map(({ startsAt }) => new Date(startsAt).toISOString().slice(11, 16));

describe("gridSlots", () => {
  it("cuts a block into slots", () => {
    const slots = gridSlots(baseEvent, range("09:00", "10:30"));

    expect(starts(slots)).toEqual(["09:00", "09:30", "10:00"]);
    expect(slots[0]).toEqual(range("09:00", "09:30"));
  });

  it("keeps only whole slots on the grid", () => {
    const slots = gridSlots(baseEvent, range("09:10", "10:20"));

    expect(starts(slots)).toEqual(["09:30"]);
  });

  it("starts the grid at midnight", () => {
    const event = { ...baseEvent, slotMinutes: 45 };

    const slots = gridSlots(event, range("09:00", "10:40"));

    expect(starts(slots)).toEqual(["09:00", "09:45"]);
  });

  it("restarts the grid each day and never crosses midnight", () => {
    const event = { ...baseEvent, slotMinutes: 25 };

    const slots = gridSlots(event, {
      startsAt: at("23:00"),
      endsAt: at("01:00", "2027-01-12"),
    });

    expect(starts(slots)).toEqual(["23:20", "00:00", "00:25"]);
  });

  it("follows the event's time zone", () => {
    const event = { ...baseEvent, timeZone: "Asia/Kathmandu" };

    // 09:00 in Kathmandu is 03:15Z.
    const slots = gridSlots(event, range("03:00", "04:00"));

    expect(starts(slots)).toEqual(["03:15"]);
  });

  it("stays on the local clock when the clocks go forward", () => {
    const event = {
      ...baseEvent,
      slotMinutes: 45,
      timeZone: "America/New_York",
    };

    // 14/03/2027: 00:00, 00:45 and 01:30 are UTC-5; 02:15 does not exist; 03:00 and 03:45 are UTC-4.
    const slots = gridSlots(event, range("05:00", "08:30", "2027-03-14"));

    expect(starts(slots)).toEqual([
      "05:00",
      "05:45",
      "06:30",
      "07:00",
      "07:45",
    ]);
  });

  it("keeps both slots of the repeated hour when the clocks go back", () => {
    const event = { ...baseEvent, timeZone: "America/New_York" };

    // 07/11/2027: 01:00 and 01:30 happen twice, at UTC-4 and then UTC-5.
    const slots = gridSlots(event, range("05:00", "07:00", "2027-11-07"));

    expect(starts(slots)).toEqual(["05:00", "05:30", "06:00", "06:30"]);
  });
});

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
