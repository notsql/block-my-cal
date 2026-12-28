import type { ReactNode } from "react";

// The wide schedule's one row of controls, finding guests on the left and acting on them
// on the right. It sticks under the event bar (56px and its hairline), above the
// calendar's own pinned headings.
export const ScheduleToolbar = ({ children }: { children: ReactNode }) => (
  <div
    aria-label="Schedule actions"
    className="bg-card sticky top-14.25 z-25 flex items-center gap-4 px-6 py-3"
    role="toolbar"
  >
    {children}
  </div>
);
