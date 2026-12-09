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
  hosts: { email: string; memberId: string }[];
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
