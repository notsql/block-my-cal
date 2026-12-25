import type { ReactNode } from "react";

// The phone's toolbars, fixed to the bottom of the screen, above the calendar's pinned
// headings. The outer box holds the bar's place in the page, so the end of the page scrolls
// clear of it. It always leaves room for two rows, so nothing moves as the second one comes
// and goes.
export const PhoneBar = ({ children }: { children: ReactNode }) => (
  <div className="h-24">
    <div className="bg-background pb-bar-bottom fixed inset-x-0 bottom-0 z-25 flex flex-col gap-2 border-t px-5 pt-3 sm:px-8">
      {children}
    </div>
  </div>
);
