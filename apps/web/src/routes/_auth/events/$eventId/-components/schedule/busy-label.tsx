import type { ReactNode } from "react";

// A choice that is taken at the meeting's time: greyed out, but still pickable.
export const BusyLabel = ({ children }: { children: ReactNode }) => (
  <span className="text-muted-foreground flex flex-1 items-center gap-2">
    <span>{children}</span>
    <span className="ml-auto text-xs">Busy</span>
  </span>
);
