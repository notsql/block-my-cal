import type { ReactNode } from "react";

// Frames a guest's calendar: a rounded box from sm up, edge to edge of the card on a phone.
// Clipping its corners would stop the headings pinning to the page, so the frame is drawn
// over the calendar instead, with a ring in the card's colour hiding the square corners.
export const CalendarBox = ({ children }: { children: ReactNode }) => (
  // Isolated, so nothing pinned inside covers the bar at the foot of the page.
  <div className="relative isolate max-sm:-mx-4 max-sm:border-t">
    {children}
    <div
      aria-hidden="true"
      className="ring-card pointer-events-none absolute inset-0 z-30 rounded-xl border ring-8 max-sm:hidden"
    />
  </div>
);
