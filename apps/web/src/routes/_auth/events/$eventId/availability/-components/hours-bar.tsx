import type { ReactNode } from "react";

import { ActionBar } from "@/components/form/action-bar";

// The foot of the calendar's panel, with `leading` at the other end from any buttons. On a
// phone it is held at the bottom of the screen instead, reaching into the page's bottom
// padding to end flush.
export const HoursBar = ({
  children,
  leading,
  note,
}: {
  children?: ReactNode;
  leading: ReactNode;
  // Under `leading`, if there is anything to say.
  note: string | null;
}) => (
  <ActionBar className="sm:bg-muted/50 -mb-10 py-3 max-sm:gap-1 sm:static sm:mx-0 sm:mt-auto sm:mb-0 sm:px-6 sm:backdrop-blur-none">
    <div className="mr-auto min-w-0 sm:whitespace-nowrap">
      {leading}
      {note === null ? null : (
        <p className="text-muted-foreground text-xs whitespace-normal">
          {note}
        </p>
      )}
    </div>
    {children}
  </ActionBar>
);
