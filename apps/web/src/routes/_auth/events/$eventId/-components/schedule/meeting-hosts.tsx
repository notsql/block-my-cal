import { UserRoundIcon } from "lucide-react";

import type { Meeting } from "./meeting-types";

export const MeetingHosts = ({ hosts }: Pick<Meeting, "hosts">) => (
  <span className="flex min-w-0 items-start gap-1.5">
    <UserRoundIcon aria-hidden="true" className="mt-0.75 size-3.5 shrink-0" />
    <span className="sr-only">Hosts:</span>
    <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
      {hosts.length === 0 ? <span>No hosts</span> : null}
      {hosts.map((host) => (
        <span className="truncate" key={host.memberId}>
          {host.name ?? host.email}
        </span>
      ))}
    </span>
  </span>
);
