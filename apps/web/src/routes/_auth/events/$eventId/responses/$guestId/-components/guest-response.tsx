import { MemberRole } from "@bmc/models/event-member";

import type { EventDetail } from "../../../-components/event-detail";
import type { Team } from "../../../-components/people-types";
import { guestLabel } from "../../../-components/schedule/guest-label";
import { GuestStatusBadge } from "../../../-components/schedule/guest-status-badge";
import { ScheduleNote } from "../../../-components/schedule/schedule-note";
import type { ScheduleRow } from "../../../-components/schedule/schedule-rows";
import { useAsksQuestions } from "../../../-components/schedule/use-asks-questions";
import { AnswersList } from "./answers-list";
import { GuestResponseMenu } from "./guest-response-menu";
import { GuestTimes } from "./guest-times";
import { ResponseSection } from "./response-section";

// Everything one guest sent: their times, then their answers.
export const GuestResponse = ({
  event,
  guestId,
  rows,
  teams,
}: {
  event: EventDetail;
  guestId: string;
  rows: ScheduleRow[];
  teams: Team[];
}) => {
  const asksQuestions = useAsksQuestions(event.id);
  const row = rows.find((each) => each.guest.id === guestId);

  if (row === undefined) {
    return (
      <p className="text-muted-foreground px-5 py-6 sm:px-8">
        We couldn't find this guest. They may have been removed.
      </p>
    );
  }

  const { guest, meeting } = row;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 py-6 sm:px-8 md:pt-8">
        <div className="flex max-w-full min-w-0 flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight wrap-break-word">
            {guestLabel(guest)}
          </h2>
          {guest.name === "" ? null : (
            <p className="text-muted-foreground wrap-break-word">
              {guest.email}
            </p>
          )}
        </div>
        <span className="flex h-8 items-center gap-1">
          <GuestStatusBadge status={guest.status} />
          {event.role === MemberRole.Organiser ? (
            <span className="-mr-2 flex">
              {/* Keyed, so a dialog left open never turns to the next guest. */}
              <GuestResponseMenu
                key={guest.id}
                row={row}
                timeZone={event.timeZone}
              />
            </span>
          ) : null}
        </span>
      </div>
      <ResponseSection
        note={<ScheduleNote timeZone={event.timeZone} />}
        title="Times"
      >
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
