import type { ReactNode } from "react";

// The wide schedule's one row of controls, finding guests on the left and acting on them
// on the right. It sticks under the event bar (56px and its hairline), above the
// calendar's own pinned headings. The padding, taken back by the margins, covers rows
// passing behind and leaves room for focus rings.
export const ScheduleToolbar = ({ children }: { children: ReactNode }) => (
  <div
    aria-label="Schedule actions"
    className="bg-background sticky top-14.25 z-25 -mx-1 -my-2 flex items-center gap-4 px-1 py-2"
    role="toolbar"
  >
    {children}
  </div>
);
