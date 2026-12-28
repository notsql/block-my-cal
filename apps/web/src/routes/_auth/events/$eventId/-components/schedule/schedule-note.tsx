import type { ReactNode } from "react";

import { isLocalTimeZone } from "@/lib/is-local-time-zone";

import { Middot } from "./middot";

// The small print under the guests: how many are showing, where they are
// counted, and the time zone of every time above, unless it is the viewer's own.
export const ScheduleNote = ({
  count,
  timeZone,
}: {
  count?: ReactNode;
  timeZone: string;
}) => {
  const namesZone = !isLocalTimeZone(timeZone);

  if (count === undefined && !namesZone) {
    return null;
  }

  return (
    <p className="text-muted-foreground min-w-0 text-sm wrap-break-word">
      {count}
      {count !== undefined && namesZone ? (
        <>
          {" "}
          <Middot />{" "}
        </>
      ) : null}
      {namesZone ? <span>Times in {timeZone}</span> : null}
    </p>
  );
};
