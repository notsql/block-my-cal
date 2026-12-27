import { GlobeIcon, UserRoundIcon } from "lucide-react";

import { zoneName } from "@/lib/zone-name";

import type { PublicEvent } from "./booking-types";
import { IconLine } from "./icon-line";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

const ITEM_CLASS = "min-w-0 wrap-break-word";

// Who a guest chose to meet, when there is a choice, and the zone their times are shown in.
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
}) => (
  <ul aria-label="Your meeting" className="flex flex-wrap gap-x-5 gap-y-2">
    {event.teams.length > 1 && teamNames.length > 0 ? (
      <li className={ITEM_CLASS}>
        <IconLine icon={UserRoundIcon}>
          {`With ${list.format(teamNames)}`}
        </IconLine>
      </li>
    ) : null}
    <li className={ITEM_CLASS}>
      <IconLine icon={GlobeIcon}>{`Times in ${zoneName(timeZone)}`}</IconLine>
    </li>
  </ul>
);
