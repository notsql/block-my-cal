import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { beforeEach, describe, expect, it } from "vitest";

import { meetingTable } from "../../src/services/meeting-rows.service";
import {
  createTestDb,
  createUser,
  insertEvent,
  insertGuest,
  insertMeeting,
  insertMember,
  insertRoom,
  insertTeam,
} from "../helpers/db";

const COLUMNS = [
  { name: "Date", type: "date" },
  { name: "Time", type: "text" },
  {
    name: "Status",
    type: "choice",
    options: ["Draft", "Sent", "Cancelled"],
  },
  { name: "Teams", type: "text" },
  { name: "Hosts", type: "text" },
  { name: "Host emails", type: "text" },
  { name: "Guests", type: "text" },
  { name: "Guest emails", type: "text" },
  { name: "Room", type: "text" },
  { name: "Format", type: "choice", options: ["Online", "In person"] },
  { name: "Join link", type: "text" },
];

// Spreadsheet serial numbers: whole days since 30/12/1899.
const JAN_11 = 46_398;
const JAN_12 = 46_399;

describe("meetingTable", () => {
  let db: Database;

  const meetingAt = async (found: Event, startsAt: string, endsAt: string) =>
    await insertMeeting(db, { eventId: found.id, startsAt, endsAt });

  const dateAndTime = async (found: Event) =>
    (await meetingTable(db, found)).rows.map((row) => row.slice(0, 2));

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("gives an event with no meetings its typed columns and no rows", async () => {
    const found = await insertEvent(db);

    expect(await meetingTable(db, found)).toEqual({
      columns: COLUMNS,
      rows: [],
    });
  });

  it("gives each meeting a row in column order, earliest first", async () => {
    const found = await insertEvent(db);
    const [tech, design, room, alice, bob] = await Promise.all([
      insertTeam(db, found.id, "Tech"),
      insertTeam(db, found.id, "Design"),
      insertRoom(db, found.id, "Room 1"),
      createUser(db, "alice"),
      createUser(db, "bob"),
    ]);
    const host = await insertMember(db, {
      eventId: found.id,
      user: alice,
      role: "organiser",
      status: "active",
    });
    const gina = await insertGuest(db, { eventId: found.id });
    const hugo = await insertGuest(db, {
      eventId: found.id,
      name: "Hugo",
      email: "hugo@example.com",
    });
    const otherHost = await insertMember(db, {
      eventId: found.id,
      user: bob,
      role: "host",
      status: "active",
    });
    await insertMeeting(db, {
      eventId: found.id,
      startsAt: "2027-01-12T06:30:00Z",
      endsAt: "2027-01-12T07:00:00Z",
      status: "cancelled",
      hosts: [otherHost],
      teamIds: [design.id],
      guestIds: [hugo.id],
    });
    await insertMeeting(db, {
      eventId: found.id,
      startsAt: "2027-01-11T01:00:00Z",
      endsAt: "2027-01-11T01:30:00Z",
      status: "sent",
      format: "in_person",
      roomId: room.id,
      hosts: [host],
      teamIds: [tech.id],
      guestIds: [gina.id],
    });

    expect((await meetingTable(db, found)).rows).toEqual([
      [
        JAN_11,
        "09:00 – 09:30",
        "Sent",
        "Tech",
        "alice",
        "alice@example.com",
        "Gina",
        "gina@example.com",
        "Room 1",
        "In person",
        "",
      ],
      [
        JAN_12,
        "14:30 – 15:00",
        "Cancelled",
        "Design",
        "bob",
        "bob@example.com",
        "Hugo",
        "hugo@example.com",
        "",
        "Online",
        "",
      ],
    ]);
  });

  it("lists the hosts' addresses in the same order as their names", async () => {
    const found = await insertEvent(db);
    const [zoe, adam] = await Promise.all([
      createUser(db, "zoe"),
      createUser(db, "adam"),
    ]);
    const hosts = await Promise.all(
      [zoe, adam].map((user) =>
        insertMember(db, {
          eventId: found.id,
          user,
          role: "host",
          status: "active",
        })
      )
    );
    await insertMeeting(db, {
      eventId: found.id,
      startsAt: "2027-01-11T01:00:00Z",
      endsAt: "2027-01-11T01:30:00Z",
      hosts,
    });

    const { columns, rows } = await meetingTable(db, found);
    const at = columns.findIndex(({ name }) => name === "Hosts");
    const names = String(rows[0]?.[at]).split(", ");

    expect(names.toSorted()).toEqual(["adam", "zoe"]);
    expect(rows[0]?.[at + 1]).toBe(
      names.map((name) => `${name}@example.com`).join(", ")
    );
  });

  it("dates a meeting by the event's day when UTC is still on the day before", async () => {
    const found = await insertEvent(db, { timeZone: "Asia/Singapore" });
    await meetingAt(found, "2027-01-10T23:00:00Z", "2027-01-10T23:30:00Z");

    expect(await dateAndTime(found)).toEqual([[JAN_11, "07:00 – 07:30"]]);
  });

  it("dates a meeting by the event's day when UTC is already on the day after", async () => {
    const found = await insertEvent(db, { timeZone: "America/New_York" });
    await meetingAt(found, "2027-01-12T01:00:00Z", "2027-01-12T01:30:00Z");

    expect(await dateAndTime(found)).toEqual([[JAN_11, "20:00 – 20:30"]]);
  });

  it("dates a meeting that runs past midnight by the day it starts", async () => {
    const found = await insertEvent(db, { timeZone: "Asia/Singapore" });
    await meetingAt(found, "2027-01-11T15:45:00Z", "2027-01-11T16:15:00Z");

    expect(await dateAndTime(found)).toEqual([[JAN_11, "23:45 – 00:15"]]);
  });
});
