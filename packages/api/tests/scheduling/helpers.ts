import { teamSetKey } from "../../src/scheduling/snapshot-index";
import type {
  EngineEvent,
  EngineMeeting,
  EngineMember,
  Range,
  Snapshot,
} from "../../src/scheduling/types";

export const DAY = "2027-01-11";

// An instant on the test day (or another day), written as UTC wall-clock time.
export const at = (time: string, day = DAY): number =>
  Date.parse(`${day}T${time}:00Z`);

export const range = (from: string, to: string, day = DAY): Range => ({
  startsAt: at(from, day),
  endsAt: at(to, day),
});

export const baseEvent: EngineEvent = {
  slotMinutes: 30,
  timeZone: "UTC",
  format: "online",
  groupCap: 1,
  hostsPerTeam: 1,
  requireRoom: false,
  autoReassign: true,
};

export const member = (
  id: string,
  values: Partial<EngineMember> = {}
): EngineMember => ({
  id,
  userId: `usr_${id}`,
  status: "active",
  teamIds: [],
  allTeams: false,
  blocks: [range("09:00", "17:00")],
  ...values,
});

export const meeting = (
  id: string,
  values: Partial<EngineMeeting> = {}
): EngineMeeting => ({
  ...range("09:00", "09:30"),
  id,
  teamIds: [],
  roomId: null,
  format: "online",
  guestCount: 1,
  hosts: [],
  teamSetKey: teamSetKey(values.teamIds ?? []),
  ...values,
});

export const snapshot = (values: Partial<Snapshot> = {}): Snapshot => ({
  event: baseEvent,
  teams: [],
  members: [],
  rooms: [],
  meetings: [],
  busy: {},
  ...values,
});
