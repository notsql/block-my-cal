import type { MeetingIssue } from "@bmc/models/meeting";
import { MeetingIssueKind } from "@bmc/models/meeting";

const MESSAGES: Record<MeetingIssueKind, string> = {
  [MeetingIssueKind.HostBusy]: "An interviewer is in another meeting then.",
  [MeetingIssueKind.RoomBusy]: "The room is in use then.",
  [MeetingIssueKind.HostInactive]: "An interviewer is no longer active.",
  [MeetingIssueKind.HostUnavailable]:
    "An interviewer hasn't marked themselves free then.",
  [MeetingIssueKind.HostNotInTeams]:
    "An interviewer isn't on this meeting's teams.",
  [MeetingIssueKind.TeamShort]: "A team is short of interviewers.",
  [MeetingIssueKind.RoomUnavailable]: "The room isn't free then.",
  [MeetingIssueKind.RoomMissing]: "The meeting has no room.",
  [MeetingIssueKind.OffGrid]: "The time is off the event's slot grid.",
  [MeetingIssueKind.OutsideEventDates]:
    "The time is outside the event's dates.",
};

// One line per kind of problem: three busy hosts read the same as one.
export const moveWarnings = (warnings: MeetingIssue[]): string =>
  [...new Set(warnings.map(({ kind }) => MESSAGES[kind]))].join(" ");
