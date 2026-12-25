import type { ReactNode } from "react";

// The phone's toolbar, fixed to the bottom of the screen, above the calendar's pinned
// headings. The outer box holds its place in the page, so the end of the page scrolls clear
// of it. globals.css lifts toasts above anything marked data-phone-bar.
export const PhoneBar = ({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) => (
  <div className="h-16">
    <div
      aria-label={label}
      className="bg-background pb-bar-bottom fixed inset-x-0 bottom-0 z-25 flex items-center justify-end gap-2 border-t px-5 pt-3 sm:px-8"
      data-phone-bar
      role="toolbar"
    >
      {children}
    </div>
  </div>
);
