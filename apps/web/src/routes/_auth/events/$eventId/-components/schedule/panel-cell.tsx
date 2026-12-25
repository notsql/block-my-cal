import { isInAll } from "@bmc/models/event-member";
import type { Member, Team } from "../people-types";
import { InterviewerCell } from "./interviewer-cell";
import type { Meeting, MeetingOptions } from "./meeting-types";
import { interviewerHeading } from "./schedule-rows";

type Host = Meeting["hosts"][number];

// The team a seat covers, as its place in the event's list: the first of the meeting's
// teams the host is on, else their own team when picked from another by hand. A host in
// All, or an empty seat, covers no one team.
const seatTeam = (
  host: Host | null,
  meetingTeamIds: string[],
  members: Member[],
  teams: Team[]
): number | null => {
  const member = members.find(({ id }) => id === host?.memberId);

  if (!member) {
    return null;
  }

  const teamId =
    meetingTeamIds.find((id) => member.teamIds.includes(id)) ??
    (isInAll(member) ? undefined : member.teamIds[0]);
  const index = teams.findIndex(({ id }) => id === teamId);

  return index === -1 ? null : index;
};

// The seat's team by name for its dot's tooltip; "All" for a host in All.
const seatTeamName = (
  host: Host | null,
  meetingTeamIds: string[],
  members: Member[],
  teams: Team[]
): string | null => {
  const index = seatTeam(host, meetingTeamIds, members, teams);

  if (index !== null) {
    return teams[index]?.name ?? null;
  }

  const member = members.find(({ id }) => id === host?.memberId);

  return member !== undefined && isInAll(member) ? "All" : null;
};

// The panel as chips, one per seat, each in the tint of the team it covers: filled seats
// first, then any left empty.
export const PanelCell = ({
  canManage,
  empty,
  isHostBusy,
  meeting,
  members,
  name,
  options,
  selecting,
  teams,
}: {
  canManage: boolean;
  empty: number;
  isHostBusy: (memberId: string) => boolean;
  meeting: Meeting;
  members: Member[];
  name: string;
  options: MeetingOptions | undefined;
  // Plain text while the phone's guests are being selected.
  selecting?: boolean;
  teams: Team[];
}) => {
  const seatCount = meeting.hosts.length + empty;
  const seats = Array.from({ length: seatCount }, (_, index) => ({
    host: meeting.hosts[index] ?? null,
    seat: index + 1,
  }));

  return (
    <ul aria-label={`Panel, ${name}`} className="flex flex-wrap gap-1">
      {seats.map(({ host, seat }) => (
        <li className="flex max-w-full" key={seat}>
          <InterviewerCell
            busy={host !== null && isHostBusy(host.memberId)}
            canManage={canManage}
            free={options?.hostIds}
            host={host}
            label={interviewerHeading(seat, seatCount)}
            meeting={meeting}
            meetingName={name}
            members={members}
            selecting={selecting}
            teamIndex={seatTeam(host, meeting.teamIds, members, teams)}
            teamName={seatTeamName(host, meeting.teamIds, members, teams)}
            teams={teams}
          />
        </li>
      ))}
    </ul>
  );
};
