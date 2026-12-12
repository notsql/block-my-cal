export const MeetingFormat = {
  Online: "online",
  InPerson: "in_person",
} as const;
export type MeetingFormat = (typeof MeetingFormat)[keyof typeof MeetingFormat];

export const MeetingStatus = {
  Draft: "draft",
  Sent: "sent",
  Cancelled: "cancelled",
} as const;
export type MeetingStatus = (typeof MeetingStatus)[keyof typeof MeetingStatus];

// A meeting as organisers and hosts see it.
export interface MeetingView {
  endsAt: Date;
  eventId: string;
  format: MeetingFormat;
  guests: {
    acceptedAt: Date | null;
    email: string;
    id: string;
    name: string;
  }[];
  // A host's name is null until they accept their invite.
  hosts: { email: string; memberId: string; name: string | null }[];
  id: string;
  needsAttention: boolean;
  room: { id: string; name: string } | null;
  sentAt: Date | null;
  startsAt: Date;
  status: MeetingStatus;
  teamIds: string[];
}

// What is wrong with a meeting as an organiser has arranged it by hand. host_busy and
// room_busy are double bookings and refuse the edit; the rest are warnings.
export const MeetingIssueKind = {
  HostBusy: "host_busy",
  RoomBusy: "room_busy",
  HostInactive: "host_inactive",
  HostUnavailable: "host_unavailable",
  HostNotInTeams: "host_not_in_teams",
  TeamShort: "team_short",
  RoomUnavailable: "room_unavailable",
  RoomMissing: "room_missing",
  OffGrid: "off_grid",
  OutsideEventDates: "outside_event_dates",
} as const;
export type MeetingIssueKind =
  (typeof MeetingIssueKind)[keyof typeof MeetingIssueKind];

export interface MeetingIssue {
  kind: MeetingIssueKind;
  memberId?: string;
  roomId?: string;
  teamId?: string;
}

// The result of an edit by hand: the meeting as saved, and what to warn the organiser about.
export interface MeetingEdit {
  meeting: MeetingView;
  warnings: MeetingIssue[];
}

// What an organiser could change a meeting to by hand: the times its guests all chose where
// it could be held instead, and the hosts on its teams and rooms free at its time.
export interface MeetingOptions {
  hostIds: string[];
  meetingId: string;
  roomIds: string[];
  startsAts: Date[];
}

// What scheduling every waiting guest at once did.
export interface ScheduleResult {
  scheduled: number;
  unplaced: number;
}
