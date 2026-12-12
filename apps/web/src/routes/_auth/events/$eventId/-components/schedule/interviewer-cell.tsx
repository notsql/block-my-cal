import { MeetingStatus } from "@bmc/models/meeting";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { useState } from "react";

import type { Member } from "../people-types";
import { BusyLabel } from "./busy-label";
import { INLINE_TRIGGER } from "./inline-trigger";
import type { Meeting } from "./meeting-types";
import { eligibleHosts } from "./schedule-rows";
import { SwapHostDialog } from "./swap-host-dialog";
import { useSwapHost } from "./use-swap-host";

type Host = Meeting["hosts"][number];

const nameOf = (person: { email: string; name: string | null }): string =>
  person.name ?? person.email;

// One seat on the panel. Organisers pick who sits in it: hosts free at the meeting's time
// first, then busy ones greyed out, who can still be picked by hand.
export const InterviewerCell = ({
  canManage,
  free,
  host,
  label,
  meeting,
  meetingName,
  members,
}: {
  canManage: boolean;
  // Hosts on the meeting's teams free at its time; undefined until known.
  free: string[] | undefined;
  host: Host;
  label: string;
  meeting: Meeting;
  meetingName: string;
  members: Member[];
}) => {
  const swap = useSwapHost(meeting);
  const [confirming, setConfirming] = useState<Member | null>(null);
  const current = nameOf(host);

  if (!canManage) {
    return <span className="text-muted-foreground">{current}</span>;
  }

  const eligible = eligibleHosts(meeting, members);
  const isFree = (member: Member): boolean =>
    free === undefined || free.includes(member.id);
  const options = [
    ...eligible.filter(isFree),
    ...eligible.filter((member) => !isFree(member)),
  ];
  const items = [
    { value: host.memberId, label: current },
    ...options.map((member) => ({ value: member.id, label: nameOf(member) })),
  ];

  const choose = (value: string | null) => {
    const member = options.find(({ id }) => id === value);

    if (!member) {
      return;
    }

    if (meeting.status === MeetingStatus.Sent) {
      setConfirming(member);
      return;
    }

    swap.run(host.memberId, member.id);
  };
  const confirm = () => {
    if (confirming === null) {
      return;
    }

    swap.run(host.memberId, confirming.id);
    setConfirming(null);
  };
  const closeConfirm = (open: boolean) => {
    if (!open) {
      setConfirming(null);
    }
  };

  return (
    <>
      <Select
        disabled={swap.pending}
        items={items}
        onValueChange={choose}
        value={host.memberId}
      >
        <SelectTrigger
          aria-label={`${label}, ${meetingName}`}
          className={INLINE_TRIGGER}
          size="sm"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start" alignItemWithTrigger={false}>
          <SelectItem value={host.memberId}>{current}</SelectItem>
          {options.map((member) => (
            <SelectItem key={member.id} value={member.id}>
              {isFree(member) ? (
                nameOf(member)
              ) : (
                <BusyLabel>{nameOf(member)}</BusyLabel>
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <SwapHostDialog
        from={current}
        onConfirm={confirm}
        onOpenChange={closeConfirm}
        open={confirming !== null}
        to={confirming === null ? "" : nameOf(confirming)}
      />
    </>
  );
};
