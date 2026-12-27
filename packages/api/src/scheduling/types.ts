import type { EventFormat } from "@bmc/models/event";
import type { MemberStatus } from "@bmc/models/event-member";
import type { MeetingFormat } from "@bmc/models/meeting";

// Times inside the engine are epoch milliseconds, so comparisons stay cheap.
export interface Range {
  endsAt: number;
  startsAt: number;
}

export interface EngineEvent {
  autoReassign: boolean;
  // The event's dates and the times it opens and ends on them, in its own zone. Without a time
  // the engine leaves that side unbounded.
  endsOn?: string | null;
  endTime?: string | null;
  format: EventFormat;
  groupCap: number;
  // Hosts each chosen team needs; a host in several chosen teams counts for each.
  hostsPerTeam: number;
  requireRoom: boolean;
  slotMinutes: number;
  startsOn?: string;
  startTime?: string | null;
  timeZone: string;
}

export interface EngineTeam {
  id: string;
}

export interface EngineMember {
  allTeams: boolean;
  // Merged and sorted, as availabilityBlock stores them.
  blocks: Range[];
  id: string;
  status: MemberStatus;
  teamIds: string[];
  userId: string | null;
}

export interface EngineRoom {
  blocks: Range[];
  id: string;
}

export interface EngineMeetingHost {
  assignedAt: number;
  memberId: string;
}

// A live meeting in this event: draft or sent, never cancelled.
export interface EngineMeeting extends Range {
  format: MeetingFormat;
  guestCount: number;
  hosts: EngineMeetingHost[];
  id: string;
  roomId: string | null;
  teamIds: string[];
  // As stored on the meeting row, so the engine never rebuilds it.
  teamSetKey: string;
}

// Everything the engine needs about one event, loaded by a service in one transaction.
// Never mutated: a change makes a new snapshot.
export interface Snapshot {
  // Each host's live meetings in other events, keyed by user ID.
  busy: Record<string, Range[]>;
  event: EngineEvent;
  meetings: EngineMeeting[];
  members: EngineMember[];
  rooms: EngineRoom[];
  teams: EngineTeam[];
}

export interface DraftMeeting extends Range {
  format: MeetingFormat;
  hostIds: string[];
  // Set when the guest joins an existing group meeting.
  meetingId: string | null;
  roomId: string | null;
  teamIds: string[];
  teamSetKey: string;
}
