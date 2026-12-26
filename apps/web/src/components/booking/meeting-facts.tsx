import { UserRoundIcon } from "lucide-react";
import { Fragment } from "react";

import { zoneName } from "@/lib/zone-name";

import type { PublicEvent } from "./booking-types";
import { EventFact, eventFacts } from "./event-fact";
import { factIcon } from "./fact-icon";
import { FactLine } from "./fact-line";
import { IconLine } from "./icon-line";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

const ITEM_CLASS = "min-w-0 wrap-break-word";

// The meeting a guest is picking times for, with who they chose and the zone they see.
export const MeetingFacts = ({
  event,
  teamNames,
  timeZone,
}: {
  event: PublicEvent;
  // The teams chosen.
  teamNames: string[];
  // The one the times are shown in.
  timeZone: string;
}) => {
  const namesTeams = event.teams.length > 1 && teamNames.length > 0;
  // Only when choices close depends on the zone. The dates are plain days.
  const eventInZone = { ...event, timeZone };

  return (
    <ul aria-label="Your meeting" className="flex flex-wrap gap-x-5 gap-y-2">
      {eventFacts(event).map((fact) =>
        fact === EventFact.TimeZone ? (
          <Fragment key={fact}>
            {namesTeams ? (
              <li className={ITEM_CLASS}>
                <IconLine icon={UserRoundIcon}>
                  {`With ${list.format(teamNames)}`}
                </IconLine>
              </li>
            ) : null}
            <li className={ITEM_CLASS}>
              <IconLine icon={factIcon(fact, event.format)}>
                {`Times in ${zoneName(timeZone)}`}
              </IconLine>
            </li>
          </Fragment>
        ) : (
          <li className={ITEM_CLASS} key={fact}>
            <FactLine event={eventInZone} fact={fact} />
          </li>
        )
      )}
    </ul>
  );
};
