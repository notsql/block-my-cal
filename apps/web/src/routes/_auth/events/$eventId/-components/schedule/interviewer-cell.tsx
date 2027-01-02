import { MeetingStatus } from "@bmc/models/meeting";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { cn } from "@bmc/ui/lib/utils";
import { useState } from "react";

import { teamTintClass } from "@/components/event/team-hue";
import { TeamSwatch } from "@/components/event/team-swatch";
import { WithTooltip } from "@/components/with-tooltip";

import type { Member, Team } from "../people-types";
import { ClearHostDialog } from "./clear-host-dialog";
import { CURRENT_ITEM, CurrentChoice } from "./current-choice";
import { HostGroupItems, HostSwatches } from "./host-group-items";
import { hostGroups, nameOf, swatchIndexes } from "./host-groups";
import { HostName } from "./host-name";
import { EMPTY_TAG, TAG_TRIGGER, TAG_VALUE } from "./inline-trigger";
import type { Meeting } from "./meeting-types";
import { eligibleHosts, otherTeamHosts } from "./schedule-rows";
import { SeatDot } from "./seat-dot";
import { SeatText } from "./seat-text";
import { ShowAllItem } from "./show-all-item";
import { SwapHostDialog } from "./swap-host-dialog";
import { useClearHost } from "./use-clear-host";
import { useSwapHost } from "./use-swap-host";

type Host = Meeting["hosts"][number];

interface SeatProps {
  // The seat's own host is taken at the meeting's time.
  busy: boolean;
  // Hosts on the meeting's teams free at its time; undefined until known.
  free: string[] | undefined;
  // Null for a seat left empty.
  host: Host | null;
  label: string;
  meeting: Meeting;
  meetingName: string;
  members: Member[];
  // The team the seat covers, as its place in the event's list, for the tag's tint.
  teamIndex: number | null;
  // That team's name, or "All teams", for the dot's tooltip.
  teamName: string | null;
  teams: Team[];
}

// A sent meeting asks before its panel changes: its guest and hosts already know it.
const SeatDialogs = ({
  clearing,
  confirming,
  current,
  onClearingChange,
  onConfirm,
  onConfirmClear,
  onConfirmingChange,
}: {
  clearing: boolean;
  confirming: Member | null;
  current: string | null;
  onClearingChange: (open: boolean) => void;
  onConfirm: () => void;
  onConfirmClear: () => void;
  onConfirmingChange: (open: boolean) => void;
}) => {
  if (current === null) {
    return null;
  }

  return (
    <>
      <SwapHostDialog
        from={current}
        onConfirm={onConfirm}
        onOpenChange={onConfirmingChange}
        open={confirming !== null}
        to={confirming === null ? "" : nameOf(confirming)}
      />
      <ClearHostDialog
        name={current}
        onConfirm={onConfirmClear}
        onOpenChange={onClearingChange}
        open={clearing}
      />
    </>
  );
};

// One seat on the panel. Organisers pick who sits in it from the hosts free at the
// meeting's time, grouped by team; busy hosts and other teams' hosts are shown on request
// and can still be picked. A seat is cleared with the × in its field or by pressing its
// host again, and an empty seat filled.
const ManagedSeat = ({
  busy,
  free,
  host,
  label,
  meeting,
  meetingName,
  members,
  teamIndex,
  teamName,
  teams,
}: SeatProps) => {
  const swap = useSwapHost(meeting);
  const clear = useClearHost(meeting);
  const [confirming, setConfirming] = useState<Member | null>(null);
  const [clearing, setClearing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const current = host === null ? null : nameOf(host);
  const seated = members.find(({ id }) => id === host?.memberId);
  const isSent = meeting.status === MeetingStatus.Sent;

  const eligible = eligibleHosts(meeting, members);
  const isFree = (member: Member): boolean =>
    free === undefined || free.includes(member.id);
  const others = otherTeamHosts(meeting, members);
  const hidden = [...eligible.filter((member) => !isFree(member)), ...others];
  const options = [...eligible.filter(isFree), ...(showAll ? hidden : [])];
  const groups = hostGroups(meeting, teams, options, others);
  // Other teams' hosts are not checked for freeness, so they are never marked busy.
  const isBusy = (member: Member): boolean =>
    !(isFree(member) || others.includes(member));
  const items = [...(host === null ? [] : [host]), ...options].map(
    (person) => ({
      value: "memberId" in person ? person.memberId : person.id,
      label: nameOf(person),
    })
  );

  const askToClear = () => {
    if (isSent) {
      setClearing(true);
      return;
    }

    clear.run(host?.memberId);
  };
  const choose = (value: string | null) => {
    const member = options.find(({ id }) => id === value);

    if (!member) {
      return;
    }

    if (isSent && host !== null) {
      setConfirming(member);
      return;
    }

    swap.run(host?.memberId, member.id);
  };
  const confirm = () => {
    if (confirming === null) {
      return;
    }

    swap.run(host?.memberId, confirming.id);
    setConfirming(null);
  };
  const confirmClear = () => {
    clear.run(host?.memberId);
    setClearing(false);
  };
  const changeOpen = (open: boolean) => {
    if (!open) {
      setShowAll(false);
    }
  };
  const show = () => {
    setShowAll(true);
  };
  const closeConfirm = (open: boolean) => {
    if (!open) {
      setConfirming(null);
    }
  };

  return (
    <>
      <span className="group/cell relative inline-flex max-w-full items-center gap-0.5">
        <Select
          disabled={swap.pending || clear.pending}
          items={items}
          onOpenChange={changeOpen}
          onValueChange={choose}
          value={host?.memberId ?? null}
        >
          <SelectTrigger
            aria-label={`${label}, ${meetingName}`}
            className={TAG_TRIGGER}
            size="sm"
          >
            <SelectValue
              className={cn(
                host === null
                  ? EMPTY_TAG
                  : cn(TAG_VALUE, teamTintClass(teamIndex)),
                busy ? "text-destructive" : undefined
              )}
              placeholder={<span className="sr-only">No interviewer</span>}
            >
              {current === null ? null : (
                <span className="truncate" title={current}>
                  {current}
                </span>
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent
            align="start"
            alignItemWithTrigger={false}
            className="w-auto"
          >
            {host === null || current === null ? null : (
              // Pressing the seat's own host again clears the seat.
              <SelectItem
                className={CURRENT_ITEM}
                onClick={askToClear}
                value={host.memberId}
              >
                <CurrentChoice>
                  <span className="flex flex-1 items-center gap-2">
                    <HostSwatches
                      indexes={
                        seated === undefined
                          ? [teamIndex ?? -1]
                          : swatchIndexes(teamIndex, seated, teams)
                      }
                      teams={teams}
                    />
                    <HostName host={host} />
                  </span>
                </CurrentChoice>
              </SelectItem>
            )}
            <HostGroupItems groups={groups} isBusy={isBusy} teams={teams} />
            {showAll ? null : (
              <ShowAllItem count={hidden.length} onShow={show} />
            )}
          </SelectContent>
        </Select>
        {host === null ? null : (
          <span className="absolute top-1/2 left-1 flex -translate-y-1/2">
            <SeatDot
              busy={
                busy && current !== null
                  ? `${current} is busy at this time`
                  : null
              }
              disabled={swap.pending || clear.pending}
              label={`Clear ${label}, ${meetingName}`}
              onClear={askToClear}
              teamIndex={teamIndex}
              teamName={teamName}
            />
          </span>
        )}
      </span>
      <SeatDialogs
        clearing={clearing}
        confirming={confirming}
        current={current}
        onClearingChange={setClearing}
        onConfirm={confirm}
        onConfirmClear={confirmClear}
        onConfirmingChange={closeConfirm}
      />
    </>
  );
};

export const InterviewerCell = ({
  canManage,
  selecting = false,
  ...seat
}: SeatProps & {
  canManage: boolean;
  // Plain text while the phone's guests are being selected.
  selecting?: boolean;
}) => {
  if (selecting) {
    return (
      <SeatText
        busy={seat.busy}
        host={seat.host}
        teamIndex={seat.teamIndex}
        teamName={seat.teamName}
      />
    );
  }

  if (canManage) {
    return <ManagedSeat {...seat} />;
  }

  if (seat.host === null) {
    return (
      <span className={EMPTY_TAG}>
        <span className="sr-only">No interviewer</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full pr-2.5 pl-2",
        teamTintClass(seat.teamIndex)
      )}
    >
      <WithTooltip label={seat.teamName ?? "No one team"}>
        <span
          aria-label={seat.teamName ?? "No one team"}
          className="flex"
          role="img"
        >
          <TeamSwatch index={seat.teamIndex ?? -1} />
        </span>
      </WithTooltip>
      <span className="max-w-32 truncate" title={nameOf(seat.host)}>
        {nameOf(seat.host)}
      </span>
    </span>
  );
};
