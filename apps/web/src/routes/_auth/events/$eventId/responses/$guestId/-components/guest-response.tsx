import { MemberRole } from "@bmc/models/event-member";

import type { EventDetail } from "../../../-components/event-detail";
import type { Team } from "../../../-components/people-types";
import { guestLabel } from "../../../-components/schedule/guest-label";
import { GuestStatusBadge } from "../../../-components/schedule/guest-status-badge";
import type { Guest } from "../../../-components/schedule/guest-types";
import type { Meeting } from "../../../-components/schedule/meeting-types";
import { scheduleRows } from "../../../-components/schedule/schedule-rows";
import { useAsksQuestions } from "../../../-components/schedule/use-asks-questions";
import { AnswersList } from "./answers-list";
import { GuestTimes } from "./guest-times";
import { ResponseSection } from "./response-section";

// Everything one guest sent: their times, then their answers.
export const GuestResponse = ({
  event,
  guestId,
  guests,
  meetings,
  teams,
}: {
  event: EventDetail;
  guestId: string;
  guests: Guest[];
  meetings: Meeting[];
  teams: Team[];
}) => {
  const asksQuestions = useAsksQuestions(event.id);
  // Only those on the Responses page, which for a host are the guests they meet.
  const row = scheduleRows(
    guests,
    meetings,
    event.role === MemberRole.Organiser
  ).find((each) => each.guest.id === guestId);

  if (row === undefined) {
    return (
      <p className="text-muted-foreground text-sm">
        We couldn't find this guest. They may have been removed.
      </p>
    );
  }

  const { guest, meeting } = row;

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <h2 className="max-w-full text-2xl font-semibold tracking-tight wrap-break-word">
          {guestLabel(guest)}
        </h2>
        {guest.name === "" ? null : (
          <p className="text-muted-foreground max-w-full text-sm wrap-break-word">
            {guest.email}
          </p>
        )}
        <GuestStatusBadge status={guest.status} />
      </div>
      <ResponseSection title="Times">
        <GuestTimes
          event={event}
          guest={guest}
          meeting={meeting}
          teams={teams}
        />
      </ResponseSection>
      {asksQuestions ? (
        <ResponseSection title="Answers">
          <AnswersList eventId={event.id} guestId={guest.id} />
        </ResponseSection>
      ) : null}
    </>
  );
};
