import type { PublicEvent } from "@/components/booking/booking-types";
import { groupSlotsByDay } from "@/components/booking/slot-days";
import { TeamSwatch } from "@/components/event/team-swatch";
import { useFormat } from "@/components/use-format";

import { AnswersSummary } from "./answers-summary";
import type { GuestBooking } from "./guest-booking-types";

export const BookingSummary = ({
  booking,
  event,
  timeZone,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  timeZone: string;
}) => {
  const format = useFormat();
  // Colours follow the team's place in the event's list.
  const teams = event.teams
    .map((team, index) => ({ index, team }))
    .filter(({ team }) => booking.teamIds.includes(team.id));
  const days = groupSlotsByDay(booking.slotStarts, timeZone, format);

  return (
    <div className="flex flex-col gap-4 rounded-xl border px-4 py-4">
      {/* An event with no teams has nobody to name. */}
      {teams.length === 0 ? null : (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-muted-foreground text-sm font-medium">Meeting</h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {teams.map(({ index, team }) => (
              <li className="flex items-center gap-1.5" key={team.id}>
                <TeamSwatch index={index} />
                {team.name}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <h3 className="text-muted-foreground text-sm font-medium">
          Your times ({timeZone})
        </h3>
        <dl className="grid grid-cols-12 gap-x-3 gap-y-1 text-sm">
          {days.map((day) => (
            <div className="col-span-12 grid grid-cols-subgrid" key={day.day}>
              <dt className="col-span-4 font-medium sm:col-span-2">
                {day.label}
              </dt>
              <dd className="col-span-8 tabular-nums sm:col-span-10">
                {day.slots.map(({ time }) => time).join(", ")}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <AnswersSummary answers={booking.answers ?? []} form={event.form ?? []} />
    </div>
  );
};
