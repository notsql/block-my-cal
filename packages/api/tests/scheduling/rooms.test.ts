import { describe, expect, it } from "vitest";

import { choosePlace } from "../../src/scheduling/rooms";
import type { EngineEvent } from "../../src/scheduling/types";
import { baseEvent, meeting, range, snapshot } from "./helpers";

const slot = range("10:00", "10:30");
const roomA = { id: "room_a", blocks: [range("09:00", "17:00")] };
const roomB = { id: "room_b", blocks: [range("09:00", "17:00")] };

const event = (values: Partial<EngineEvent>): EngineEvent => ({
  ...baseEvent,
  ...values,
});

describe("choosePlace", () => {
  it("never takes a room for an online event", () => {
    const place = choosePlace(snapshot({ rooms: [roomA] }), slot);

    expect(place).toEqual({ format: "online", roomId: null });
  });

  it("takes the first free room for an in-person event", () => {
    const place = choosePlace(
      snapshot({
        event: event({ format: "in_person" }),
        rooms: [roomB, roomA],
        meetings: [meeting("m1", { ...slot, roomId: "room_a" })],
      }),
      slot
    );

    expect(place).toEqual({ format: "in_person", roomId: "room_b" });
  });

  it("skips a room whose blocks do not cover the slot", () => {
    const place = choosePlace(
      snapshot({
        event: event({ format: "in_person" }),
        rooms: [{ id: "room_a", blocks: [range("10:15", "12:00")] }],
      }),
      slot
    );

    expect(place).toEqual({ format: "in_person", roomId: null });
  });

  it("fails an in-person slot with no room when a room is required", () => {
    const place = choosePlace(
      snapshot({ event: event({ format: "in_person", requireRoom: true }) }),
      slot
    );

    expect(place).toBeNull();
  });

  it("makes a hybrid meeting in person when a room is free", () => {
    const place = choosePlace(
      snapshot({ event: event({ format: "hybrid" }), rooms: [roomA] }),
      slot
    );

    expect(place).toEqual({ format: "in_person", roomId: "room_a" });
  });

  it("makes a hybrid meeting online when no room is free", () => {
    const place = choosePlace(
      snapshot({ event: event({ format: "hybrid" }) }),
      slot
    );

    expect(place).toEqual({ format: "online", roomId: null });
  });

  it("fails a hybrid slot with no room when a room is required", () => {
    const place = choosePlace(
      snapshot({ event: event({ format: "hybrid", requireRoom: true }) }),
      slot
    );

    expect(place).toBeNull();
  });
});
