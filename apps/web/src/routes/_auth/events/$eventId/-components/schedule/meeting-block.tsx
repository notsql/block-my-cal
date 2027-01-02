import { MeetingStatus } from "@bmc/models/meeting";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import { cn } from "@bmc/ui/lib/utils";
import { CircleAlertIcon } from "lucide-react";

import { TeamSwatch } from "@/components/event/team-swatch";

import type { Team } from "../people-types";
import { TeamNames } from "../team-names";
import { needsAttention } from "./filter-meetings";
import { MeetingActionsMenu } from "./meeting-actions-menu";
import { MeetingGuests } from "./meeting-guests";
import { MeetingHosts } from "./meeting-hosts";
import { MeetingPlace } from "./meeting-place";
import { MeetingStatusBadge } from "./meeting-status-badge";
import type { Meeting } from "./meeting-types";

// Sent is solid ink, a draft a dashed ink outline, a cancelled meeting mist.
const LOOK: Record<MeetingStatus, string> = {
  [MeetingStatus.Sent]:
    "bg-primary text-primary-foreground hover:bg-primary/80",
  [MeetingStatus.Draft]:
    "border-foreground/50 bg-background hover:bg-muted border border-dashed",
  [MeetingStatus.Cancelled]:
    "bg-muted text-muted-foreground hover:bg-muted/70 line-through",
};

// One meeting on the calendar, filling the place its time gives it; its details and actions open beside it.
export const MeetingBlock = ({
  canManage,
  meeting,
  name,
  teams,
}: {
  canManage: boolean;
  meeting: Meeting;
  name: string;
  teams: Team[];
}) => {
  const [first] = meeting.guests;
  const others = meeting.guests.length - 1;
  const guestNames = meeting.guests.map((guest) => guest.name).join(", ");
  const teamIndexes = teams
    .map((team, index) => ({ id: team.id, index }))
    .filter(({ id }) => meeting.teamIds.includes(id));
  const isCancelled = meeting.status === MeetingStatus.Cancelled;

  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${guestNames || "No guests"}, ${name}`}
        className={cn(
          // The margin keeps a focused meeting clear of the headings a phone pins.
          "focus-visible:ring-ring/50 flex size-full min-w-0 items-start gap-1 overflow-hidden rounded-sm px-1.5 pt-px text-left text-xs transition-colors outline-none focus-visible:ring-3 max-sm:scroll-mt-48",
          LOOK[meeting.status]
        )}
      >
        <span className="flex min-w-0 items-center gap-1">
          {needsAttention(meeting) ? (
            <CircleAlertIcon
              aria-hidden="true"
              className="text-destructive size-3 shrink-0"
            />
          ) : null}
          <span className="truncate font-medium">
            {first?.name ?? "No guests"}
          </span>
          {others > 0 ? (
            <span className="shrink-0 tabular-nums opacity-70">+{others}</span>
          ) : null}
        </span>
        {teamIndexes.length > 0 ? (
          <span className="ml-auto flex h-4 shrink-0 items-center gap-0.5">
            {teamIndexes.map(({ id, index }) => (
              <TeamSwatch index={index} key={id} />
            ))}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 gap-3">
        <div className="flex items-start justify-between gap-2">
          <PopoverHeader>
            <PopoverTitle className="text-sm font-semibold tabular-nums">
              {name}
            </PopoverTitle>
            <div className="flex flex-wrap gap-1">
              <MeetingStatusBadge status={meeting.status} />
              {needsAttention(meeting) ? (
                <span className="text-destructive flex items-center gap-1 text-xs font-medium">
                  <CircleAlertIcon aria-hidden="true" className="size-3" />
                  Needs attention
                </span>
              ) : null}
            </div>
          </PopoverHeader>
          {canManage && !isCancelled ? (
            <MeetingActionsMenu meeting={meeting} name={name} />
          ) : null}
        </div>
        <MeetingGuests guests={meeting.guests} />
        <div className="text-muted-foreground flex flex-col gap-1.5 text-sm">
          {teams.length === 0 ? null : (
            <TeamNames teamIds={meeting.teamIds} teams={teams} />
          )}
          <MeetingHosts hosts={meeting.hosts} />
          <MeetingPlace format={meeting.format} room={meeting.room} />
        </div>
      </PopoverContent>
    </Popover>
  );
};
