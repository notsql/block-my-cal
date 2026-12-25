import type { ReactNode } from "react";

import { Middot } from "./middot";

// The small print under the guests: how many are showing, where they are
// counted, and the time zone of every time above.
export const ScheduleNote = ({
  count,
  timeZone,
}: {
  count?: ReactNode;
  timeZone: string;
}) => (
  <p className="text-muted-foreground min-w-0 text-sm wrap-break-word">
    {count === undefined ? null : (
      <>
        {count} <Middot />{" "}
      </>
    )}
    <span>Times in {timeZone}</span>
  </p>
);
